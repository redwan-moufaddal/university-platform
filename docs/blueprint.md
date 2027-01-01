<aside>
🎓

**Architecture baseline · Web pilot first** — Django modular monolith, Django REST Framework, PostgreSQL, and a responsive Next.js frontend. Add workers, real-time infrastructure, mobile apps, and dedicated search only at the phase or operational threshold that warrants them.

</aside>

Companion backlog: Features. That page describes the product vision; the phase gates below define what ships. **P0** = foundation; **P1** = university pilot/MVP; **P2** = communication and collaboration; **P3** = mobile and advanced features; **P4** = measured scaling options, not commitments.

## 1. Product scope and pilot requirements

The product replaces the most painful parts of large WhatsApp class groups: buried deadlines, repeated questions, scattered documents, and unclear authority. A cohort of 500–600 students is a **pilot design scenario**, not a throughput guarantee. Separate official updates, discussion threads, and academic resources. Keep important material findable after term rollover. This is neither a chat-first app nor an LMS: grades, exams as assessments, and student information system replacement are out of scope.

- **Students:** verify academic membership, find class and course communities, discuss, search, and acknowledge notices.
- **Professors and lecturers:** publish course notices and resources within active teaching assignments; view permitted acknowledgement summaries.
- **Class representatives:** manage delegated class discussion and class notices; cannot assign themselves status or impersonate administration.
- **Institutional staff:** maintain academic structure and publish to authorized university, faculty, or department audiences.
- **Platform operators:** verify institutions, support the service, and handle safety incidents under audited grants.

**Pilot assumptions to validate:** one partner university and a bounded set of cohorts; no mandatory university SSO; institution-approved membership verification; French and Arabic core flows with RTL and low-bandwidth testing. Store institution-specific terms and aliases (filière, CM/TD/TP, rattrapage) rather than hard-coding a national structure. Preserve UTC timestamps; display with the appropriate institutional or user timezone, initially `Africa/Casablanca`. Add Android and iOS only after API and workflows stabilize.

## 2. Architecture and technology decisions

### 2.1 System boundary and dependency rules

Run one Django codebase, migration history, and backend release. Divide it by business capability, not by infrastructure. Same-process calls and PostgreSQL transactions keep enrollment, role changes, publishing, and auditing straightforward. Frontend deployment is separate from the backend, but both sit behind one web origin for the pilot.

1. **Ownership:** only the owning module writes its tables. Cross-module foreign keys are allowed for referential integrity; consumers do not use another module’s ORM models as a write API or depend on undocumented fields. Cross-module reads use named selectors, approved read projections, or explicit query contracts for hot paths.
2. **Calls:** DRF views authenticate, validate shape through serializers, and delegate to a service or selector. Services check action and object scope, apply rules, and own transactions. Selectors expose policy-filtered querysets or stable projections. Database constraints independently enforce invariants under concurrency.
3. **Dependencies:** higher-level capabilities depend on identity and institutional foundations; foundations do not import features. A composition layer wires post-commit consumers. If two modules need to write to each other, move orchestration to the use case that owns the invariant. Enforce documented imports in CI and review all dependency changes.
4. **Side effects:** durable notifications or externally visible delivery use transactional records plus a retryable runner where needed. `on_commit` can wake the runner, not replace durability. Use stable event IDs, versioned payloads, consumer deduplication, and no mandatory broker at pilot launch. Do not hide publication, permissions, or enrollment in Django signals; reserve signals for optional framework integration.
5. **Extraction:** keep module APIs explicit and schema ownership clear. Extract only when independent scaling, isolation, or release cadence has measured value and authorization, data ownership, migration, and rollback are planned. Do not simulate network boundaries inside the monolith.

```mermaid
flowchart LR
  U[Responsive browser] --> P[HTTPS reverse proxy]
  M[Future mobile clients] -. REST .-> P
  P --> W[Next.js web]
  P --> D[Django and DRF modular monolith]
  W -->|Server-side REST reads| D
  D --> DB[(PostgreSQL source of truth)]
  D --> O[Private object storage]
  D --> E[Verification and recovery email]
  D -. later .-> J[Worker and real-time adapters]
```

**Fallback:** Browser → proxy → Next.js or Django API; Django owns data and policy, with PostgreSQL for records and object storage for bytes. The future mobile clients use the same REST contract.

### 2.2 Stack summary

| Layer | Technology | Responsibility | Why selected | Phase | Alternatives | Operational notes |
| --- | --- | --- | --- | --- | --- | --- |
| Backend | Django + ORM | Domain services, models, transactions, authentication, migrations | Mature integrated framework; one team and deployable | P0–P1 | Other frameworks offer little here | Custom user before the first migration. Django auth supplies principals and global permissions, not academic authorization by itself. |
| API | DRF + OpenAPI | HTTP contract, validation, serialization, policies | Established Django ecosystem and mobile-friendly contract | P0–P1 | GraphQL for demonstrated query composition needs | Generate and diff the schema in CI. |
| Database | PostgreSQL | Durable relational state and basic search | Strong constraints, transactions, joins, proven recovery tooling | P0–P1 | Managed or self-operated PostgreSQL | No second source of truth; never put large media blobs in it. |
| Web | Next.js, React, TypeScript | Accessible responsive UI, routing, SSR where useful | Clear app routing, reusable components and typed API contracts | P0–P1 | React SPA could suit authenticated screens if SSR and route conventions add no value | Never cache private responses across users. |
| Mobile | React Native or Flutter | Android/iOS on the same API | Decision after validating web usage and team capacity | P3 | Responsive web remains supported | React Native reuses TS skills and generated types but not whole web screens; Flutter offers consistent UI and its own tooling but adds Dart expertise. Prototype RTL, upload, deep links, accessibility, and push before deciding. |
| Real-time | ASGI + Django Channels | Authenticated WebSockets for live delivery | Same domain and policy as HTTP | P2 | Polling; SSE for one-way updates | Start with HTTP; choose a supported shared channel layer before multiple socket instances. |
| Cache | Valkey when needed | TTL-bound acceleration and supported transport roles | Optional and replaceable | P2/P4 | In-process cache for safe non-sensitive lookups | Verify compatibility with Celery/Channels adapters; isolate queue/channel traffic from evictable cache. |
| Jobs | Celery when needed | Retries, concurrency, scheduled delivery, media jobs | Worker ecosystem without a new backend service boundary | P2 or earlier if job requirements demand it | Pilot DB outbox + supervised Django command; suitable supported broker | Deploy when sustained backlog, parallelism, or retry complexity warrants it. |
| Search | PostgreSQL FTS + trigram where measured | Discovery and filtering | Keeps permissions close to the source and avoids index-sync operations | P1; optional P4 engine | Meilisearch for simpler relevance/typo-tolerance ops; OpenSearch for richer analyzer and indexing control at greater cost | Language benchmark before any switch. |
| Storage | Local development; managed S3-compatible production | Private media bytes and lifecycle | Storage API abstraction, durable object operations | P1 | SeaweedFS or Garage if self-hosting requirements justify their operational burden | Verify S3 features, replication, restore, maintenance and licensing before choosing; MinIO CE is not a default. |
| Containers | Docker + Compose | Repeatable builds and simple deployments | Enough for the pilot; low orchestration cost | P0–P1 | PaaS/container service for less host maintenance | Separate processes, not separate business services. |
| Proxy | Caddy or Nginx | HTTPS, routing, request limits | Standard, well-understood operations | P1 | Managed ingress | Prefer Caddy for simple TLS automation, Nginx where already operated. |
| Observability | Structured logs, uptime checks, error tracking | Detection and investigation | Useful with minimal operational overhead | P1; expand later | Sentry-compatible tracking, Prometheus, Grafana, OTel, Loki | Redact sensitive payloads before shipping. |
| Version control | Git + CI | Review, tests, releases, traceability | Reproducible team workflow | P0 | Hosted provider choice is open | Review migrations and permission changes explicitly. |

### 2.3 Django runtime and layer responsibilities

| Facility | Responsibility and boundary |
| --- | --- |
| Django + ORM | Models describe state and constraints; ORM parameterizes queries and enables transactions and relation loading. Do not put multi-module workflows in model `save()` hooks. |
| DRF API layer | HTTP routing, shape validation, serialization, error/status mapping; object policy must also hold for non-HTTP callers and list selectors. |
| Auth and permissions | Sessions, account lifecycle, global staff capabilities; scoped assignments and object policies are product-owned. Do not treat `is_staff` as academic authority. |
| Django admin | Staff-only rescue/maintenance UI with constrained actions; institution staff use a separate product interface. Sensitive admin edits call services and emit audit events. |
| Migrations | Domain-local schema history with explicit dependencies and reviewed data migrations. Run once per release; avoid heavy rewrites in live request windows. |
| Management commands | Repeatable seed, import, audit export, retention and durable job runner operations; support dry runs where appropriate. No one-off side effects on startup. |
| Middleware | Request IDs, security headers, session/CSRF integration and safe telemetry; do not infer authority from headers or unverified route parameters. |
| WSGI / ASGI | WSGI is sufficient for pilot HTTP; ASGI is the asynchronous server interface for later WebSockets. Socket consumers use the same policies and services as HTTP. |
| Tasks / delivery | Isolated process only when work needs retries or would slow requests. Task payloads reference IDs; revalidate state before processing. |

```mermaid
flowchart TD
  H[HTTP API] --> V[Serializers and views]
  V --> S[Services and policy checks]
  V --> Q[Permission-filtered selectors]
  S --> ORM[Owned models and transactions]
  Q --> ORM
  ORM --> PG[(PostgreSQL)]
  S --> X[Durable notification or job row]
  X --> R[Runner after commit]
  WS[Future WebSocket consumers] -.-> S
```

**Read path:** authenticate → scope → filter → serialize. **Write path:** authenticate → validate → authorize → transact → deliver after commit.

## 3. Backend project structure

```
backend/
├── manage.py
├── config/
│   ├── settings/{base,development,test,staging,production}.py
│   ├── urls.py
│   ├── wsgi.py
│   ├── asgi.py
│   └── celery.py                         [P2 or triggered]
├── apps/
│   ├── accounts/          profiles/          institutions/
│   ├── academic_structure/ courses/          enrollments/
│   ├── groups/            posts/             comments/       reactions/
│   ├── announcements/     notifications/     resources/      media/
│   ├── search/            moderation/        administration/ analytics/
│   └── messaging/ [P2]    events/ [P3]
├── common/
│   ├── permissions/      pagination/        exceptions/
│   └── validators/       base_models/       utilities/
├── tests/{integration,contracts,permissions}/
└── requirements/{base,development,production}.txt
```

| Path | Contents, consumers, and exclusions |
| --- | --- |
| `manage.py` · `config/settings/` | `manage.py` invokes Django management. Shared safe defaults in `base`; dev convenience only in `development`; deterministic test settings; staging/production validate required runtime config and disable debug. Never commit secrets or domain decisions here. |
| `config/urls.py`, `wsgi.py`, `asgi.py`, `celery.py` | Root routing and server/worker bootstraps. WSGI serves pilot HTTP; ASGI adds socket routing when needed; Celery config only when adopted. Composition, not business workflows. |
| `apps/` | Domain ownership; use the per-module layout below. Keep permissions, rules, tests, migrations and API near the models they protect. Do not create empty P2/P3 apps for placeholders. |
| `common/permissions`, `pagination`, `exceptions` | Reusable policy primitives (actor/scope context), cursor helpers, typed domain errors/HTTP mapping. Actual policy decisions stay with the owning domain. |
| `common/validators`, `base_models`, `utilities` | Domain-neutral validators, timestamp mixins, and genuinely shared stateless helpers. Avoid a catch-all for app-specific rules or cross-app ORM access. Add folders only with multiple meaningful users. |
| `tests/` and `requirements/` | Cross-module integration, OpenAPI/contract and permission matrix tests; module-local tests remain in apps. Pin dependencies reproducibly across envs. No copied credentials or production data. |

```
app_name/
├── apps.py                    module registration
├── models.py                  owned tables and constraints
├── migrations/                checked-in schema and controlled data changes
├── services.py                authorized writes and use-case transactions
├── selectors.py               scoped reads and query planning
├── permissions.py             named action policies
├── api/{urls.py,views.py,serializers.py}
├── tests/                     local rules, data, permissions and endpoints
├── admin.py                   limited internal operations, only where needed
└── tasks.py                   optional retries and asynchronous adapters
```

Use a single file per concern until volume justifies a package. Accounts, Groups, Announcements, Media and later Messaging are candidates for split service/selector or model packages by workflow. Profiles, Institutions, Courses, Comments, Reactions, and Events can use flat files. Academic Structure and Enrollments split imports/rollover only when complexity grows. Posts owns feed selectors; keep Comments and Reactions separate domain policies but start flat. Notifications separates inbox reads from delivery adapters; Resources starts flat with Media delegation. Search starts with selectors plus a provider interface, not a giant search domain model. Moderation and Administration split casework and audited grants if needed; Analytics starts with read selectors, not a warehouse. `api/` never becomes the workflow layer, and `tasks.py` delegates to existing services rather than duplicating them.

## 4. Module specifications

### 4.1 Accounts and Identity · P0/P1

Owns `User`, verification and recovery lifecycle, authentication, and platform account status. Define Django’s custom user and `AUTH_USER_MODEL` before the first migration so foreign keys and later institutional identity mapping do not require replacing the auth table. Use a documented email canonicalization policy and unique lookup key; do not infer institutional roles from email domains. Routes: `/auth/register`, `/auth/verify-email`, `/auth/login`, `/auth/logout`, `/auth/password-reset`, `/users/me`. Keep responses enumeration-resistant, rate-limit, invalidate recovery state and sessions on sensitive changes, and audit suspension. Email delivery is retried without granting membership early. P1: Django sessions and provider email. Later: OIDC federation where institutions require it; consider Keycloak only if shared identity brokering and its operational burden are justified.

### 4.2 Profiles · P1

Owns optional presentation fields in `UserProfile` and visibility settings, not authoritative enrollment or staff badges. `GET /profiles/{id}` returns only allowed fields; `PATCH /profiles/me` applies owner-field allowlists. Display affiliations from approved institutional membership via selectors; profile updates cannot grant status. Depends on Accounts, institutional selectors, and Media for avatars. Use processed thumbnails, no phone or email in discovery, no guessing blocked/private results. P1: display name, bio, avatar, affiliation and visibility. Later: covers, interests, follows, richer personalization. Media processing, not profile saves, generates derivatives.

### 4.3 Institutions · P1

Owns `University`, `Faculty`, `Department`, `Campus` and verified institutional affiliation. Schools are a configurable organizational type for the pilot, not a second parallel hierarchy. Public directory routes `/universities`, `/faculties`, `/departments`; scoped write and verification operations live under `/admin`. Platform operators establish trusted institutions and seed the first admin; institutional admins manage descendants they control. Enforce parent consistency and stable institution-local identifiers. P1: one institution in operations, many in schema; campuses if needed by the pilot. Later: broader imports, directory sync and verified branding; dry-run large imports before async execution.

### 4.4 Academic Structure · P1

Owns `AcademicYear`, `Semester`, `Program` (filière), `AcademicLevel`, and `Class` (cohort/section instance). Program belongs to department; class references program, level and academic year, optionally semester and a parent cohort for TD/TP. Class is an academic record; Group is its discussion space. `/academic-years`, `/programs`, `/classes` expose scoped catalogs. Changes validate same-institution ancestry and term consistency. Institution-authorized staff create and archive; historical memberships remain date-bound. P1: class discovery and basic rollover via idempotent command. Later: richer room, timetable, and progression integration. Never repoint old classes to the new year.

### 4.5 Courses and Enrollments · P1

Courses owns the catalog subject and `CourseOffering` (term/section instance); Enrollments owns `ClassMembership`, `CourseEnrollment`, and verified `ProfessorAssignment`. `/courses/{id}/offerings`, `/classes/{id}/join-requests`, `/course-offerings/{id}/enrollments`. Administrators assign verified lecturers and approve rosters; learners request entry but cannot change their own approval state. Class membership may derive course enrollment only from an explicit class–offering mapping and approved rule; retain provenance and distinguish manual entries. Read and write access expires when assignments/memberships end; historic records remain for authorized archive use. Depends on Accounts, Institutions and Academic Structure. P1: minimal offering/assignment to enable staff publishing and files; P2+: bulk imports or SSO, with transactions and per-row results.

### 4.6 Groups and Communities · P1

Owns `Group`, `GroupMembership`, and later `GroupInvitation`. Classes and offerings may get one canonical official discussion group each; universities and faculties can also sponsor official communities. Informal groups have no institutional authority. Distinguish discoverable, private and restricted groups; discovery is not access. `/groups`, `/groups/{id}/members`, `/groups/{id}/join-requests`. Official-group access derives from Enrollments/scoped authorization, not a moderator invitation; do not create parallel academic rosters. Informal-group admins handle approvals and moderation. Scope membership changes, enforce one active row per user/group and archive without rewriting the academic record. P1: core join/leave/approval and cohort sections. Later: invitation expiry and single-use tokens, QR flows, ownership transfer and mute controls. Large roster changes go through audited import commands or tasks.

### 4.7 Posts and Social Feed · P1

Owns `Post`, `PostMedia` and feed selectors. `GET /feed` reads posts in allowed communities; `/groups/{id}/posts` and `/posts/{id}` support author writes and moderator actions. Author and group policies constrain visibility, edits and deletions; a shared link never broadens access to its source. Use query-time feed assembly and cursor order by creation time plus ID. Sanitize supported content and avoid duplicating official announcements as social posts. Depends on Groups, Accounts and Media; downstream Notifications and Search consume committed actions. P1 text and permitted attachments; later follows, ranking, mentions, reshares and video processing.

### 4.8 Comments and Reactions · P1

Comments owns `Comment`, parent link and edit/delete state; Reactions owns `Reaction` on a post or comment. `/posts/{id}/comments`, `/comments/{id}`, and an idempotent `/posts/{id}/my-reaction` or equivalent comment route. Require parent visibility and posting rights; enforce the same thread for replies, bounded depth, and a tombstone when retaining replies to removed content. Use real foreign keys and uniqueness per actor/target; support like first. Batch counts for a page; later materialize if measured. Reports go through Moderation, while notification recipients are rechecked at delivery. Later: richer reaction types, Q&A responses and acceptance.

### 4.9 Announcements and Official News · P1

Owns `Announcement`, `AnnouncementAudience`, `AnnouncementAcknowledgement`, and attachment links. Lifecycle: draft → published → expired/withdrawn; scheduled state is P2. `/announcements`, `/announcements/{id}/publish`, `/pin`, `/acknowledgement`. Publisher selects explicit university/faculty/department/class/offering targets within their delegated scope. Published identity records issuer, issuing scope and publication time; class notices display a class badge, not a university badge. A publish transaction freezes the audience specification and notice revision, writes audit and durable notification work. Current verified membership gates views/downloads; record eligible recipients at publish time for P1 acknowledgement denominators. A late joiner may read a still-visible notice but is not silently added to the original denominator; display the distinction. Major corrections create a new published revision and acknowledgement obligation; edits do not silently reset old receipts. Expiration removes active prominence, withdrawal stops presentation and delivery, and admins may retain restricted audit history. P1: dedicated inbox, audience targeting, priority, pins, explicit receipts, attachments and aggregate reach. Later: scheduling, reminders, revisions UI and richer acknowledgement analytics.

### 4.10 Messaging · P2

Owns `Conversation`, `ConversationMember`, `Message` and `MessageAttachment`. `/conversations`, `/conversations/{id}/messages`, `/conversations/{id}/read`; phase-2 WebSocket stream delivers committed message updates. Check membership, institutional contact policy, block state, quotas and attachment ACL on every write and history fetch. Serialize per-conversation sequencing; persist message before broadcasting. Members store a monotonic last-read sequence. Reconnect via authorized HTTP history; handle revoked permissions and blocked participants on live connections as well as HTTP. Offline notifications use the notifications module. Depend on Accounts, Moderation policy and Media. Start with direct and bounded group messaging; defer calls, voice messages and a separate messaging service.

### 4.11 Notifications · P1/P2

Owns `Notification`, `NotificationPreference`, and notification delivery deduplication. `/notifications`, `/notifications/{id}/read`, `/notification-preferences`. On committed events, generate inbox records for eligible recipients, then deliver via separate channel adapters. Use recipient+event dedupe and recheck current target access before delivery and opening. MVP: in-app important announcements and bounded activity, polling on ordinary HTTP, simple preferences/mutes; account verification email belongs to Accounts. Later: email digests, push, offline-message notifications, quiet hours and priority policy. Fan-out in batches with retries; no sensitive message body in generic push.

### 4.12 Resources and Academic Files · P1

Owns `AcademicResource` and `ResourceCategory`: title, description, course/class/group scope, academic year, uploader, and linked clean `MediaAsset`. `/resources`, `/resources/{id}/download`; filter by course, class and year. Staff and permitted members publish to scopes they can manage or contribute to. Download is reauthorized every time before issuing a URL. Preserve lineage when reusing a resource in a future term rather than rewriting the old record. P1: searchable metadata, small PDFs and vetted document types; later document previews, versions and richer categorization. Scan and derivative generation belong to Media, not this module.

### 4.13 Media · P1/P3

Owns `MediaAsset`, upload intents, validation state and storage adapter. `/media/uploads` initializes, `/media/uploads/{id}/complete` verifies, and domain endpoints authorize download. Reserve bytes roughly by user/scope, generate opaque object keys, inspect actual MIME and signatures, quarantine until scan passes, and use allowlisted derivatives. Owner alone cannot attach an object into a scope without contribution rights. Clean assets are not automatically public; downloads depend on the owning post, notice or resource. P1 images + pilot document formats and thumbnails; later video transcoding, previews and delivery optimizations. Reconcile orphaned objects and expired intents with retryable cleanup.

### 4.14 Search · P1/P4

Owns query contracts, relevance evaluation and provider abstraction. `/search?q=…&type=…&scope=…`. Start with filtered PostgreSQL queries for groups, courses, notices, posts, resource metadata and opted-in profile display names; public institution results are safe directory projections. Search events when Events ships. Do not return private titles, snippets, autocomplete suggestions or counts before authorization. With an external index, consume committed upsert and removal events and reauthorize candidates in PostgreSQL before rendering; index lag must not widen access. Later add provider benchmarks, synonym management, file text extraction with policy review, and multilingual relevance work.

### 4.15 Events · P3

Owns `Event` and `EventRegistration`; organizers manage scoped university/faculty/group events with venue, timezone, capacity and RSVP status. `/events`, `/events/{id}/registration`. Transactionally enforce capacity; dedupe registrations; expose attendee identity only to authorized organizers. Reminders flow through Notifications and are canceled on withdrawal. Depends on Institutions, Groups and Accounts. Not required for the pilot; attendance and calendar integrations follow the first event release.

### 4.16 Moderation and Safety · P1/P2

Owns `Report`, `ModerationAction`, and `UserBlock`. `/moderation/reports`, `/moderation/cases/{id}/actions`, `/users/me/blocks`. Members report visible content; case evidence is least-privilege and retention-limited. Local moderators can hide or lock discussion in their scope, not suspend a global account. Platform staff suspend via Accounts with reasons and audit. Apply user blocks to social interaction and later messaging; blocks must not suppress a required institutional notice. P1: manual review, block, hide/lock, rate controls, reversible actions and agreed escalation; later appeals UI, mutes, queues and risk-reviewed automation. Never auto-punish purely on report volume.

### 4.17 Administration · P1

Owns administration workflows, scoped grants and append-only application `AuditLog`; calls domain services for mutations rather than editing foreign tables directly. `/admin/institutions`, `/admin/role-assignments`, `/admin/audit` are product API routes, separate from Django admin. Verify institutional staff, grant and revoke with anti-escalation checks, and capture actor, delegated scope, change, reason, time and request ID without secrets. Platform ops and university admins are distinct. Pilot: basic scoped UI and audited setup commands; later delegation approvals, hardened exports and tools for additional institutions.

### 4.18 Analytics · P1 minimal / P3 advanced

Analytics reads authorized projections; does not own raw messages or private user behavior. `/admin/analytics/announcements/{id}` returns publish-time eligible count and acknowledgement totals for authorized scope; authorized admins may see institution aggregates. Suppress small cells on segmented reporting and prevent scope leaks via export. No session replay or unnecessary tracking for MVP. Later: aggregate jobs, retention-bounded metrics, definition/version tracking, and constrained exports. Depends on announcement receipts and scoped administration policy.

## 5. Roles and authorization

Use **default deny** with global platform capabilities (operations, moderation), institution affiliation, and context-bound roles. Model scope using typed foreign keys for university, faculty, department, course offering, class and group (exactly one or none for explicitly global roles). Keep optional expiry, revocation, grantor, and reason. A verified student can be a class rep in one cohort and a group moderator elsewhere. Lecturer status comes from a verified active assignment. Ancestor scope covers a descendant only if the capability explicitly permits inheritance; sibling scopes never inherit. `manage_roles` can grant only capabilities inside the grantor’s permitted delegation envelope; no self-promotion. Group admin status never conveys academic authority.

| Actor and scope | Official publish / pin | Manage members / create groups | Moderate / upload academic resources | Courses / analytics | Suspension / university settings |
| --- | --- | --- | --- | --- | --- |
| Anonymous | No | No | No | Public directory only | No |
| Verified student | No | Request join; create permitted informal group | Report; contribute files where allowed | Read own roster/course access only | No |
| Assigned professor | Own offering / own pin | View roster; manage only if delegated / official course group via assigned workflow | Within assigned space / upload there | Assigned offering content; notice aggregates | No |
| Class representative | Class-labelled / class pin | Limited class moderation or invitations, not academic verification / request subgroups | Class scope / upload there | Class notice aggregates; no course administration | No |
| Course moderator | Only with separate scoped grant | Community actions only / if delegated | Offering discussion / if delegated | No beyond delegated aggregates | No |
| Informal group admin | No institutional publish; local pins | Own group / informal groups | Own group / allowed files | No | Local membership restriction only |
| Department or faculty admin | Own scope & authorized descendants | Verified membership and official groups in scope | Local moderation / upload | Courses in scope; aggregate analytics | Scoped restrictions / no university settings |
| University admin | University / authorized descendants | Authority within their university | Institutional oversight / upload | Institutional course administration & analytics | Institutional access revocation / own settings |
| Platform moderator | No by default | No by default | Handle assigned cases, no routine resource browsing | Safety metrics only | Global suspension if granted / no |
| Super administrator | Use explicitly assigned institutional scope | Audited recovery and delegation | Break-glass only where justified | Audited operational oversight | Global account recovery/suspension; platform settings; institution takeover only via authorized recovery |

**Enforcement points:** queryset filtering before list, counts, cursors and export; explicit service checks before write; same access rules on downloads, search, notification delivery, socket subscription, and admin bulk operations. Recheck permissions when membership changes mid-workflow; sensitive writes lock relevant state or condition writes on still-active authorization. Hide inaccessible objects with a consistent 404 where existence is sensitive. Frontend capability flags only control affordances, never access.

## 6. PostgreSQL and entity relationships

### 6.1 Modeling conventions

Use stable surrogate PKs (identity bigint is sufficient; use opaque public asset IDs where appropriate). In the catalog below, `id` is the PK unless specified. Timestamps and actors are recorded where meaningful; store timestamp instants in UTC. Normalize academic labels into their owned entities; denormalize only measured display/query fields with a reconciliation rule. Use real foreign keys, same-tenant relationship validation, and DB-enforced uniqueness/checks. For cross-row tenant consistency, use compatible composite keys where practical or guarded services and tests; a row check alone cannot validate other rows. Protect reference data and academic history, restrict bulk delete, and explicitly specify cascade, retain or anonymize behavior per relationship. Archive is not deletion; access remains policy-bound.

### 6.2 Conceptual entity catalog

| Entity / phase | Purpose and core fields / foreign keys | Constraints and index guidance |
| --- | --- | --- |
| User · P0 | Email lookup key, password hash, verified time, status, created time | Unique canonical lookup key; index operational status only if selective. |
| UserProfile · P1 | `user_id`, display name, bio, avatar asset, privacy | Unique `user_id` for 1:1; safe display-name search index if opted in. |
| University · P1 | Stable slug, names/locales, verification state, settings | Unique slug; lookup by verified status and name as needed. |
| Faculty · P1 | `university_id`, local code, type, name | Unique university+code. |
| Department · P1 | `faculty_id`, code, name | Unique faculty+code; hierarchy index. |
| Campus · P1 if needed | `university_id`, code, location metadata | Unique university+code. |
| InstitutionalMembership · P1 | `user_id`, `university_id`, status, verification provenance | One active affiliation per pair; index university+status; evidence retained separately with restricted access. |
| AcademicYear · P1 | `university_id`, label, starts/ends, status | Unique university+label; start before end. |
| Program / AcademicLevel · P1 | Program has `department_id`, code; Level has program and ordinal/label | Unique department+code and program+ordinal; index parents. |
| Semester · P1 | `academic_year_id`, code, date interval | Unique year+code; dates inside year checked on writes. |
| Class · P1 | Year, program, level, optional semester, optional campus and parent class, class code | Unique institution/year/program/section identity; use explicit handling of nullable keys; same ancestry checks. |
| ClassMembership · P1 | `class_id`, `user_id`, status, start/end, approval provenance | One active per class+user; indexes in both directions with status. |
| Course · P1 | `department_id`, catalog code, localized title | Unique department+code; stable across years. |
| CourseOffering · P1 | `course_id`, `semester_id`, section, status; typed class mapping join | Unique course+semester+section and class+offering pair; indexes on both mapping directions. |
| CourseEnrollment · P1 | Offering, student, status, source and dates | One active per offering+student; indexes student+status and offering+status. |
| ProfessorAssignment · P1 | Offering, verified lecturer, grants, dates | One active per offering+lecturer; index lecturer+active. |
| RoleAssignment · P1 | User, role, typed scope FKs, grantor, validity and reason | Exactly one valid scope unless global; unique active identity per typed scope; index actor+scope+state. Do not use a volatile current time predicate for partial indexes; track revocation/active markers and separately check expiry. |
| Group · P1 | University, owner, kind, visibility, optional typed institutional scope, archive status | One canonical official group per chosen class/offering; index institution+visibility. |
| GroupMembership · P1 | Group, user, status, informal role, join provenance | Unique active pair; indexes group+status+user and user+status+group. Official rosters derive from academic authorization. |
| GroupInvitation · P2 | Group, inviter, invitee or opaque token digest, expiry and usage state | Unique token reference; indexed expiry; acceptance cannot bypass academic approval. |
| Post · P1 | Group, author, body, visibility/state, created/edited time | Feed index group+state+created time+ID; prevent post visibility exceeding group scope. |
| PostMedia · P1 | Post, asset, sort position | Unique post+asset; index post+position. |
| Comment · P1 | Post, author, optional parent, body, state/time | Index post+created time+ID and parent; parent must be in same post, no cycles. |
| Reaction · P1 | Actor, exactly one of post/comment, reaction kind | Partial uniques per actor+target; indexed target to count efficiently. |
| Announcement · P1 | Issuer, typed issuing scope, revision, state, priority, pin/expiry and publication times | Audience/publication and scoped pin query indexes; validity checks on expiry and transitions. |
| AnnouncementAudience · P1 | Announcement revision and exactly one typed target | Unique target per revision; index target for inbox; dedupe audience overlap. |
| AnnouncementRecipient · P1 | Revision, eligible user, publish batch state | Unique revision+user; capture deterministic denominator at publish; never equate a recipient row with current access. |
| AnnouncementAcknowledgement · P1 | User, revision, acknowledgement time | Unique revision+user; index revision for aggregate counts. Plain view tracking is distinct and optional. |
| Conversation · P2 | Kind, optional group, creation time, next sequence | Optional unique normalized direct pair where policy allows; index group. |
| ConversationMember · P2 | Conversation, user, state/join time, last-read sequence | Unique conversation+user; index user+state; read position only moves forward. |
| Message · P2 | Conversation, sender, sequence, client idempotency ID, body/state, timestamps | Unique conversation+sequence and conversation+sender+client ID; range index for catch-up. |
| MessageAttachment · P2 | Message, media asset | Unique message+asset and indexed link. |
| Notification · P1 | Recipient, event/target references, type, created/read times | Unique recipient+event key; index recipient+created+ID and partial unread where warranted. |
| NotificationPreference · P1/P2 | User, channel, event category, optional scoped mute | One preference per user/channel/category/scope; default policy documented. |
| MediaAsset · P1 | Uploader, object key, detected MIME, bytes, scan state, derived-object references | Unique object key; index owner+state and state+age for cleanup. Use explicit links from owning domains for authorization. |
| AcademicResource · P1 | Media asset, uploader, category, year and typed course/class/group scope; title and description | Same institution/term checks; index scope+created, category and FTS where measured. |
| ResourceCategory · P1 | Institution, normalized name/slug | Unique institution+slug. |
| Event · P3 | Organizer, scope, start/end, venue, capacity/state | Index scope+start; validate date range and capacity. |
| EventRegistration · P3 | Event, user, status/time | Unique event+user; enforce capacity transactionally. |
| Report · P1 | Reporter, typed target, reason, status, assigned reviewer | Index scope+state+time; dedupe repeated open reports by policy; evidence separate from feed. |
| ModerationAction · P1 | Report/target, actor, action, reason, time and reversal reference | Append action rather than erase; index target+time and case+time. |
| UserBlock · P1 | Blocker, blocked, time | Unique pair; disallow self-block; index reverse lookup. |
| AuditLog · P1 | Actor, action, scope type/ID, target descriptor, safe before/after, reason, request ID/time | Append-only to app writers; scoped time index; restrictive retention and access. |

### 6.3 Relationship map

```
University 1 ── N Faculty 1 ── N Department 1 ── N Program/subject catalog
University 1 ── N AcademicYear 1 ── N Semester
Program + AcademicYear + AcademicLevel ──> Class ──> official Group (optional)
Course + Semester ──> CourseOffering <──> Class (mapping)
User <── ClassMembership / CourseEnrollment / ProfessorAssignment ──> Class / Offering
User <── GroupMembership ──> informal Group ──> Post ──> Comment
Announcement ──> Audience targets; published revision ──> Recipients and Acknowledgements
User <── ConversationMember ──> Conversation ──> Message ──> Attachment ──> MediaAsset
Resource/Post/Announcement attachments ──> MediaAsset; each parent controls visibility
```

```mermaid
erDiagram
  UNIVERSITY ||--o{ FACULTY : contains
  FACULTY ||--o{ DEPARTMENT : contains
  DEPARTMENT ||--o{ PROGRAM : runs
  UNIVERSITY ||--o{ ACADEMIC_YEAR : defines
  ACADEMIC_YEAR ||--o{ SEMESTER : divides
  ACADEMIC_YEAR ||--o{ CLASS : dates
  PROGRAM ||--o{ CLASS : organizes
  COURSE ||--o{ COURSE_OFFERING : recurs_as
  SEMESTER ||--o{ COURSE_OFFERING : schedules
  USER ||--o{ CLASS_MEMBERSHIP : holds
  CLASS ||--o{ CLASS_MEMBERSHIP : verifies
  USER ||--o{ COURSE_ENROLLMENT : holds
  COURSE_OFFERING ||--o{ COURSE_ENROLLMENT : enrolls
  USER ||--o{ GROUP_MEMBERSHIP : joins
  GROUP ||--o{ GROUP_MEMBERSHIP : admits
  GROUP ||--o{ POST : contains
  POST ||--o{ COMMENT : receives
  ANNOUNCEMENT ||--|{ ANNOUNCEMENT_AUDIENCE : targets
  ANNOUNCEMENT ||--o{ ACKNOWLEDGEMENT : receives
  USER ||--o{ ACKNOWLEDGEMENT : records
  CONVERSATION ||--o{ CONVERSATION_MEMBER : includes
  USER ||--o{ CONVERSATION_MEMBER : joins
  CONVERSATION ||--o{ MESSAGE : stores
  MESSAGE ||--o{ MESSAGE_ATTACHMENT : links
  MEDIA_ASSET ||--o{ MESSAGE_ATTACHMENT : supplies
```

| Relationship | Why a separate relation matters |
| --- | --- |
| User ↔ institution/class/offering/group | Different lifecycle and authority at each scope; one enrolment cannot grant other affiliations. Join tables carry status, dates, provenance and role where appropriate. |
| Course 1:N offering; offering ↔ class | Separate stable catalog identity from time-bound teaching instance; one offering can teach multiple classes. |
| Announcement ↔ approved targets/users | Typed target rows prevent broad arbitrary audiences; recipient snapshots support reproducible metrics; current membership still gates access. |
| Conversation ↔ participants; conversation 1:N messages | Membership stores permissions and read position; message history is durable and independently paginated. |
| Content ↔ media | Byte ownership, contribution rights and current parent visibility are separate; deleting one link must not remove an asset still referenced elsewhere. |

### 6.4 Queries, migrations and recovery

Use keyset pagination for mutable high-volume feeds, member lists, inboxes and messages; use offset only for small catalogs where appropriate. Sort deterministically with a unique tiebreaker. Page authorized rows before related aggregates; use `select_related` for single-valued relations and bounded `prefetch_related` for collections to avoid N+1. Inspect plans with representative data and measure write cost before adding indexes. Version migrations in Git, use expand → migrate/backfill → contract for incompatible changes, and rehearse with staging datasets. Back up PostgreSQL and object metadata/bytes with compatible recovery windows; conduct restore drills that verify cross-store links, not just successful database startup.

## 7. REST API contract

Use `/api/v1/` and plural resources with a consistent trailing-slash policy. GET is read-only; POST creates or invokes explicit workflow actions; PATCH updates allowed fields; PUT can represent replaceable singleton state (e.g. my reaction or acknowledgement); DELETE is idempotent and may hide/archive per policy. Return `201` for creates, `204` for empty success, `400` for field errors, `401/403` for auth/policy as defined, `404` for hidden objects, `409` for state/version conflicts and `429` with retry guidance. Standardize errors as machine code, safe message, field errors, and request ID; never expose tracebacks. Use allowlisted filters/orders and bounded page sizes. For retries, bind idempotency keys to actor + action + payload; on reuse with a different payload return conflict. Expose generated OpenAPI to the team, review breaking changes, and generate TypeScript/mobile API types. Example paths below omit the common prefix and optional slash.

| Endpoint group | Representative operations and policy |
| --- | --- |
| Auth and users | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/password-reset`; `GET /users/me`; recovery and registration have separate throttle buckets. |
| Profiles | `GET /profiles/{id}`, `PATCH /profiles/me`; field visibility and owner input allowlists. |
| Universities, faculties, departments | `GET /universities/{id}/faculties`, `/faculties/{id}/departments`; scoped write surfaces under admin. |
| Academic structure and courses | `GET /academic-years`, `/classes/{id}`, `/courses/{id}/offerings`; `POST /classes/{id}/join-requests`; verification separate from browsing. |
| Groups | `GET /groups`, `POST /groups`, `GET /groups/{id}/members`; private roster separately authorized. |
| Posts and feed | `GET /feed`, `POST /groups/{id}/posts`, `PATCH /posts/{id}`; enforce author/moderator policy. |
| Comments and reactions | `POST /posts/{id}/comments`, `PATCH /comments/{id}`, `PUT /comments/{id}/my-reaction`; recheck parent visibility. |
| Announcements | `GET /announcements`, `POST /announcements`, `POST /announcements/{id}/publish`, `PUT /announcements/{id}/acknowledgement`; scope-aware publish and target-reader policy. |
| Conversations and messages · P2 | `POST /conversations`, `GET/POST /conversations/{id}/messages`, `PUT /conversations/{id}/read`; optional message-by-ID remains same policy. |
| Notifications | `GET /notifications?unread=true`, `PUT /notifications/{id}/read`; self only and filter inaccessible targets. |
| Resources and media | `GET /resources`, `POST /resources`, `POST /media/uploads`, `GET /resources/{id}/download`; only ready assets and scoped downloads. |
| Events · P3 | `GET /events`, `PUT /events/{id}/registration`; current eligibility and atomic capacity. |
| Search | `GET /search?q=…&type=…&scope=…`; no private snippets, facets or totals. |
| Moderation and admin | `POST /moderation/reports`, `POST /moderation/cases/{id}/actions`, `POST /admin/role-assignments`, `GET /admin/audit`; narrow privileges and audit. |

**Authentication:** Django server-side sessions with Secure/HttpOnly/SameSite cookies and CSRF protection for web. Route `/api/` on the same origin; browser sends CSRF proof on unsafe methods. Next.js SSR forwards only necessary cookies to a trusted internal Django origin and does not cache private responses. For mobile, adopt established OIDC/OAuth authorization-code flow with PKCE through a vetted provider when needed, with short-lived access tokens, rotated/revocable refresh tokens in OS secure storage, and the same domain policies. No custom token schemes; no broad credentialed CORS.

## 8. Next.js frontend architecture

```
frontend/
├── src/
│   ├── app/[locale]/
│   │   ├── (public)/{login,register,verify,recover}/
│   │   ├── (app)/{feed,profiles,universities,faculties,departments,courses,classes}/
│   │   ├── (app)/{groups,announcements,notifications,resources,search,settings}/
│   │   ├── (app)/messages/ [P2]     (app)/events/ [P3]
│   │   └── (staff)/administration/
│   ├── features/{identity,academic,feed,announcements,resources,moderation,...}/
│   ├── components/    hooks/     lib/      services/
│   ├── stores/        types/     utils/    styles/
│   └── messages/{fr,ar}/
├── public/
└── package.json
```

`app` contains routing, layouts, loading/error boundaries and route composition, not business rules. `features` groups screens, form logic and queries by domain. `components` contains accessible primitives and layout building blocks; `hooks` is shared browser behavior only. `lib` owns the API transport, SSR session forwarding and infrastructure adapters; `services` exposes typed feature API calls and may live inside `features` when only one feature uses them. `stores` is optional for shared ephemeral UI state, not a client-side replica of permission or API state. `types` holds generated contract types and truly shared UI types; `utils` stays pure and domain-neutral. `styles`, locale messages and `public` own tokens, direction, fonts and static assets. `package.json` defines builds, lint and frontend tests.

Use server rendering for public catalogs and initial authenticated views when helpful, client components for forms, filters, polling and interaction. Keep server data in a query cache keyed by user/scope where applicable; clear it on logout or role-change feedback. Use URL state for filters, local state for forms, and optimistic updates only for reversible actions such as reactions. Treat 401 as reauthentication, 403/404 as access-sensitive, 409 as state refresh, and 429 as a retry prompt. Validate forms client-side for feedback and server-side for authority. Use separate unread notices and inbox indicators, keyboard navigation, proper focus/error announcements, RTL logical CSS, responsive layouts and small payloads. Never display private content until the authenticated API has authorized it.

## 9. Main workflows

| Workflow / owner | Sequence, authorization and state | Failure behavior |
| --- | --- | --- |
| Student registration · Accounts/Profiles | Submit → create pending user → verify email → session → set profile → select institution and academic context → discover eligible communities. Email confirms control, not student status. | Expired link routes to rate-limited resend; repeated email gets generic response; pending account cannot enter restricted areas. |
| Class entry · Enrollments | Browse university → faculty → department → year → program/level → class; request access. Check verified roster, approved coordinator action, or approved invite evidence; write dated membership and derive eligibility. | Wrong year/scope, expired evidence or mismatched roster leaves user pending or denied; duplicates return current state. Informal invitations cannot bypass. |
| Professor · Courses/Enrollments | Institution verifies teacher → administrator assigns offering → teacher opens course workspace → shares clean resources and publishes typed notices → sees scoped aggregates. | Ended assignment blocks new actions and cached permissions are refreshed; publishing outside offering fails; unready attachment is not visible. |
| Class representative · Administration/Groups | Staff grants time-bound class role → representative enters class workspace → publishes/pins class notices → monitors aggregate acknowledgements → moderates repeated questions in threads. | Revocation or end of term removes capabilities; publisher cannot label notice as university-wide or approve academic membership without separate authority. |
| Official notice · Announcements | Draft → scope/target check → validate clean attachments and priority → publish transaction → create durable notification work → list in protected announcement center → recipient explicitly acknowledges. Scheduled publish later revalidates authority at execution. | Duplicate submit is idempotent; malformed/empty audience, revoked authority or quarantined asset blocks publication. Delivery failure is retried without undoing the committed notice. |
| Message · Messaging (P2) | Start conversation → check contact policy and blocks → send client idempotency ID → persist sequence/state → broadcast after commit → reconcile on reconnect → update read watermark → notify eligible offline recipients. | Socket loss does not lose durable message; duplicate retries return existing row; muted/blocked/ineligible users do not get delivery beyond policy. |
| Academic document · Media/Resources | Request upload intent → quarantine bytes → verify actual metadata and scan → mark clean → create scoped resource with title/category/year → search metadata → authorize each download. | Oversize or unsupported type rejected; scanner unavailable leaves pending; unauthorized scope denied; abandoned objects cleaned by lifecycle job. |

```mermaid
flowchart LR
  A[Register] --> B[Verify email]
  B --> C[Set up profile]
  C --> D[Select university and academic context]
  D --> E{Class membership verified?}
  E -->|Yes| F[Open restricted class spaces]
  E -->|No| G[Pending review and safe discovery]
```

Registration and eligibility are separate states; a working email never opens a restricted class by itself.

```mermaid
flowchart LR
  A[Draft official notice] --> B[Check issuer and targets]
  B --> C[Validate attachments]
  C --> D[Commit revision and notification work]
  D --> E[Show notice and notify audience]
  E --> F[Eligible reader acknowledges]
```

Published notices are durable before notification fan-out. Acknowledgement is an intentional action, not a scroll or a view.

```mermaid
flowchart LR
  A[Client submits message] --> B[Check membership and block policy]
  B --> C[Persist with sequence and dedupe]
  C --> D[Broadcast committed update]
  C --> E[Fetch missing messages over HTTP]
  D --> F[Advance read watermark]
  C --> G[Evaluate offline notification]
```

The socket improves latency; PostgreSQL history provides correctness and reconnect recovery.

```mermaid
flowchart LR
  A[Authorize upload intent] --> B[Quarantine object]
  B --> C{Size type and scan pass?}
  C -->|No| D[Reject or retain pending]
  C -->|Yes| E[Mark ready and link to allowed scope]
  E --> F[Recheck access before signed download]
```

Validation runs before publish; storage possession or an upload token never grants read or attachment rights.

## 10. Load, consistency, search and media

### 10.1 Large classes and feed

Give each cohort distinct **Announcements**, **Discussions**, and **Resources** views, with course/TD/TP links where configured. Paginate member directories and content; no all-member roster serialized with a group or client-side filtering of unauthorized data. Query-time feed assembly (fan-out on read) scopes groups first, loads one page of posts newest-first by `(created_at, id)`, batches related reads and counts, and avoids duplicate pinned content. Keep explicit pinned and unread announcement surfaces independent of feed ordering. Later add follows/ranking only after relevance tests; score changes must not break cursor semantics. A hybrid feed is warranted only when measured read costs persist after query tuning and traffic distribution supports limited precomputation. Recheck permissions even on precomputed IDs. Batch notifications, dedupe overlapping targets, and cap retries/concurrency so a large class publish cannot overload ordinary requests.

### 10.2 Realtime and jobs

Normal HTTP is sufficient for CRUD, publishing and lists; use bounded polling for initial unread indicators. P2 WebSockets serve live conversation and optional notification hints. Use ASGI/Channels with handshake authentication and origin validation, per-subscription and event authorization, reconnection/backoff, and active revocation handling. Verify library support before choosing a Valkey-compatible channel backend; treat it as ephemeral, not message history. A Postgres outbox with a supervised DB-backed runner is sufficient for bounded P1 queue work. Workers claim jobs in short transactions, record attempts, retry transient errors with backoff, and move persistent errors to an operator-visible failed state. Idempotently process duplicate deliveries; do not rely on exactly-once delivery. Promote to Celery when the runner cannot meet operational needs (parallelism, latency, routing or scheduling). Never share scarce worker lanes for urgent notices and expensive media if contention appears.

### 10.3 Search in French, Arabic and Darija

Use weighted PostgreSQL full-text fields for titles/body and trigram matching selectively for names, course codes and variants. Test French accents/stemming; for Arabic compare conservative normalization and tokenizer behavior without overwriting original text; test Arabic-script Darija, Arabizi digits/transliteration, and code-switching explicitly. Build a consented, de-identified query set from real student tasks (e.g., catching a makeup exam notice or finding a TD PDF). Evaluate top-result success, no-result rate, latency, and security across languages; no language is assumed equally supported. Add aliases where student vocabulary warrants it. If PostgreSQL fails agreed relevance or latency goals despite tuning, test Meilisearch and OpenSearch on the same corpus. Require per-scope filtering and PostgreSQL reauthorization, delete propagation, index rebuild with rollback, and no unauthorized snippets or totals.

### 10.4 Storage and file safety

Use a Django storage interface: local disk only in dev, private S3-compatible bucket in production. Permit vetted image and document types (e.g., JPEG/PNG/WebP, PDF, and non-macro office formats after screening); reject executable, unknown and macro-enabled formats in P1. Define configurable per-type byte limits, user quotas and derivative limits before pilot—no arbitrary capacity guarantee. Enforce admission at proxy and storage policy, then confirm actual bytes, MIME/signature and safe decoder behavior. Strip image metadata and transcode derivatives in constrained workers if required. Serve untrusted documents as attachments on a separate origin where feasible; disable active previews until reviewed. Keep private buckets private and issue short-lived signed GET URLs after each permitted download; an issued URL can remain valid until expiry, so use proxy downloads when immediate revocation is required. Public assets are an explicit separate visibility choice, not an accidental bucket policy. Later videos use background transcode and private delivery; do not serve raw heavy video through Django. Use versioning/backup as appropriate, a quarantine TTL, orphan sweeps that respect live references, and deletion/hold policies reconciled with backups.

## 11. Security, privacy and compliance

- **Identity:** use Django-supported password hashing and vetted session/auth libraries; secure cookies, CSRF tokens on unsafe web routes, session rotation on login and revocation for security events. Rate-limit by action and relevant account/network signals without allowing trivial denial of service. Recovery links expire and are single use; send generic responses. Require strong MFA for privileged staff through an approved solution.
- **App and transport:** HTTPS, safe proxy/trusted-host configuration, tight CORS if a separate origin is introduced, strict allowed origins for sockets. Use tried content sanitization, escape output, restrictive CSP, contextual encoding and parameterized ORM queries. Review exceptions for raw SQL or HTML; use no sensitive payloads in logs, URLs or browser local storage.
- **Authority:** deny by default across all list/detail/download/search paths. Require phishing-resistant MFA where achievable for administrative accounts, narrow break-glass access, append-only policy audit and review elevated grants. Use least-privilege database/storage accounts, inject secrets at runtime, rotate credentials and scan dependencies and images. Do not share privileged production credentials with staging.
- **Privacy:** collect minimum academic identity evidence; do not expose phone numbers or verification files. Document purpose, data categories, consent/legal basis review, access, retention, and deletion flows. Suspend immediately when necessary; on approved deletion revoke access, remove/anonymize eligible data and record minimal audit evidence. Retention for official records and disputes must be decided with the institution; configure backup expiry and reapply approved deletions after restore. Treat private messages and wellness/safety reports with restrictive review and redacted support tooling. Provide blocking, reporting, and escalating institutional and platform responsibilities.
- **Morocco:** get qualified local legal and institutional review of Law 09-08 and CNDP obligations before pilot, including controller/processor responsibility, notices, user rights, retention, any required declarations/authorizations and international transfers. Review hosting, email, analytics, CDN, crash reporting and backup subprocessors and their locations. A storage region or technical safeguard alone does not establish compliance. This section describes engineering requirements, not legal advice.

## 12. Environments, deployment and recovery

| Environment | Configuration and verification |
| --- | --- |
| Development | Compose PostgreSQL, optionally mail catcher, local media, fixture campuses/cohorts, Django and Next.js with fast reload. No production credentials/data. Seed command is repeatable. |
| CI/test | Real PostgreSQL for constraints, query and migration tests; file adapters and controlled email/test storage. Run module, permission, API schema and frontend checks. |
| Staging | Production-like TLS, proxy, runtime and private object storage, isolated accounts and synthetic data. Rehearse deployment/migrations and restore. Use sandbox mail or approved addresses. |
| Production | Same versioned release images, runtime secrets and separate data. Linux VPS or suitable managed hosting. Start with one application topology, managed PostgreSQL/storage if operationally preferable, HTTPS and backups. |

| Compose/process | Initial role | Later or optional |
| --- | --- | --- |
| `proxy` | HTTPS, `/api/` routes to Django, web routes to Next.js; restrict staff paths and scope upload limits | `/ws/` upgrade routing at P2. |
| `web` / `backend` | Separate Next.js and Django processes; run Django with a supported production app server | Horizontal scaling after measuring and provisioning shared dependencies. |
| `postgres` | Local/CI service; production may be managed or a protected separate process | Connection pool, replica, or HA only for measured need. |
| `migrate` | One-shot release job; never concurrent in app boot | Scoped resumable backfill tasks. |
| `runner` | Same Django image, separate process for durable delivery/scan work as required | Celery workers/scheduler and Valkey/supported transport when justified. |
| External | Private object storage, email and external uptime checks | Optional CDN for approved public assets only. |

Serve built Next.js assets and collected Django static files via the planned proxy/runtime, separate from untrusted user media. Deploy by building pinned images → lint/test/OpenAPI/migration checks → verify backups and staging → apply compatible migrations once → roll out → smoke-test login, restricted membership, notices, downloads and health → monitor. Roll back app first when schema is compatible; forward-fix or use a separately approved recovery plan for destructive migrations. Liveness checks test process health; readiness checks core serving dependencies without creating outage loops for optional services. Define RPO (acceptable data loss) and RTO (acceptable recovery time) with the pilot owner. Keep encrypted off-host backups and access-controlled restore credentials; rehearse isolated restore of database plus media, verify checksums and permissions, reapply deletion obligations, and record recovery timings. A single VPS is not high availability.

```mermaid
flowchart LR
  I[Internet] --> P[Linux host HTTPS proxy]
  P --> W[Next.js process]
  P --> D[Django HTTP process]
  D --> DB[(PostgreSQL)]
  D --> O[Private object storage]
  R[Runner using same Django release] --> DB
  R --> O
  R --> E[Email provider]
  DB --> B[Encrypted off-host backup]
  O --> B
```

The runner is a process boundary for retryable work, not an independently owned business service. Backups live outside the application host.

## 13. Test strategy and pilot release gates

| Test layer | Required coverage |
| --- | --- |
| Unit/model/services | Account verification, canonical identities, term boundaries, target overlap, reaction uniqueness, audience checks, revocation, file states and idempotency. Test concurrent publishing, duplicate writes, rollover and runner replay with PostgreSQL. |
| API/permissions | Parameterize actor × scope × state × operation; check anonymous, other institution, revoked grant, private resources and scoped bulk actions. Student cannot publish university notices; class rep cannot manage another cohort; professor cannot modify an unrelated offering. Check lists, detail, search facets, export, download and notifications, not just mutation endpoints. |
| Integrations | Migrations from release baseline, email failure/retry, storage validation and download, outbox recovery, administrative audit, resident data reauthorization and backup restore. P2: socket revocation and reconnect, event ordering and recovery. |
| Frontend/E2E | Registration, class request, approval, publish, acknowledge and download with separate accounts. Test RTL, screen reader/keyboard affordances, mobile viewport, slow network, pagination, and failure copy. Verify server-rendered caches do not leak between sessions. |
| Performance/security | Use synthetic pilot cohorts and agreed expected bursts for registration, inbox, publishing, search, uploads and file downloads. Capture p95 latency, query counts, error rates and job lag. Run dependency/security scans and safe verification of policy failures, CSRF, input sanitization, quotas, and file rejection. Do not infer capacity from a single scenario. |

Keep local unit/model tests in each app; cross-feature contracts and permission scenarios in root test suites. CI blocks merge for schema drift, missing migrations and failing authorization tests. Pilot acceptance includes regression tests, admin/support drill, operational restore evidence, and partner sign-off on verification and data processing.

## 14. Observability and operational ownership

**Pilot minimum:** structured JSON logs with request IDs; safe actor/scope IDs only when authorized to retain them; error tracking with PII scrubbed; external checks of landing/login and API health; basic HTTP latency, error and throughput metrics; DB connections, slow queries and disk; job lag, success and failures; backup age and restore evidence; separately protected audit trail. Assign operator, escalation path and runbooks for job backlog, mail failure, storage outage, membership leak and restore. Set alert thresholds from agreed pilot objectives and baseline data, not arbitrary guarantees.

**When needed:** Sentry-compatible issue tracking for actionable errors; Prometheus for durable metric collection, Grafana for dashboards when routing decisions need them, OpenTelemetry for tracing once workers or multiple instances complicate diagnosis, and Loki for centrally querying logs when local rotation is insufficient. Do not collect file contents, tokens or raw messages. Prefer redaction at collection, cardinality controls and documented retention.

## 15. Phased delivery and exit criteria

| Phase | Objective, modules and dependencies | Deliverables and completion criteria | Explicitly postponed |
| --- | --- | --- | --- |
| P0 · Foundation | Repository, Django settings/custom user, PostgreSQL, CI, OpenAPI conventions and frontend shell. Depends on project owners and pilot assumptions. | Reproducible clean bootstrap, migration and seed; ADRs and baseline permission model approved; CI tests both stacks. | Pilot features, workers, realtime, native apps. |
| P1 · Core web pilot | Accounts, profiles, academic directory, courses/assignments, verified class membership, communities, discussions, announcements, media/resources, notifications, basic search and safe admin. Depends on partner verification and data policy. | Students find notices and resources without chat; staff publish and recipients acknowledge; representative test workload, isolation checks, audit and recovery drills pass; partner accepts. | DMs, rich chat, native apps, dedicated search and advanced analytics. |
| P2 · Collaboration | Messaging, Channels if needed, improved notification controls, Q&A, accepted answers, polls, group roles/invites, better query relevance. Depends on stable authorization and feed/notice usage. | Authorized histories and offline catch-up are correct; reliable delivery at agreed workload; scoped Q&A and moderation tested. | Voice/video calls, custom event bus, standalone messaging backend. |
| P3 · Mobile and advanced workflows | Stable REST clients, selected mobile framework, push, events, advanced resource discovery and privacy-reviewed aggregates, deeper language and admin work. Depends on product validation and stable API. | Android/iOS beta passes auth, push, RTL/accessibility and deep-link tests; events and exports pass scoped checks. | Framework selection before prototype; broad tracking and infrastructure changes without evidence. |
| P4 · Growth options | Tune queries/indexes first; then targeted cache/worker capacity, media delivery, external search, multi-instance runtime; service extraction only if needed. Depends on measured bottlenecks. | Each change shows improvement against a recorded baseline with ownership, SLO, rollback and recovery; no new authorization path leaks. | Kubernetes, multi-region, dedicated databases or extraction without clear justification. |

```mermaid
flowchart LR
  P0[Foundation and architecture] --> P1[Web pilot and verified notices]
  P1 --> P2[Collaborative communication]
  P2 --> P3[Mobile and advanced tools]
  P3 -. Evidence justifies change .-> P4[Selective scaling]
```

The gate is evidence, not a promised date. Unmet pilot gates block rollout; scale options may never be needed.

## 16. Deliberate exclusions and scaling triggers

| Not day one | Reason / evidence needed before reconsidering |
| --- | --- |
| Microservices and multiple primary databases | Add lost atomicity, tracing, replication and cross-service authorization. Reconsider for a stable module with independently measured demand or isolation requirement and a clean data boundary. |
| Kubernetes or multi-region | More operational responsibility and failure modes. Reconsider for demonstrable orchestration, availability or residency needs and the staff to run them; review transfer rules. |
| Kafka | Durable local outbox is enough for known workflows. Consider only when independent consumers, sustained throughput or replay requirements exceed simpler queues. |
| Cassandra, ScyllaDB, Neo4j, MongoDB | No pilot query or integrity requirements justify specialized data models; reconsider only with measured workload, migration and correctness strategy. |
| Large OpenSearch clusters | Significant duplicate data and maintenance. Use a judged multilingual corpus and real performance evidence before adopting dedicated search. |
| Distributed feed systems | Chronological fan-out on read is explainable and easier to authorize. Optimize indexes and query shape before precomputing timelines. |
| Dedicated AI microservices | Not needed to solve missed announcements and lost resources. Future AI requires source permissions, privacy review and measured value, not broad ingestion. |

```mermaid
flowchart BT
  A[Accounts and Institutions] --> B[Academic Structure and Courses]
  A --> P[Profiles]
  B --> E[Enrollments and Assignments]
  E --> G[Groups and scoped policy]
  G --> S[Posts and interactions]
  G --> N[Announcements and Resources]
  M[Media] --> N
  M --> S
  S --> X[Search and Notifications via scoped queries or events]
  N --> X
  S --> Y[Moderation and Administration orchestration]
  N --> Y
```

**Dependency diagram:** arrows show what a capability enables, not reverse imports. Consumers depend on lower-level interfaces; Search/Notifications use read contracts and committed events; Administration coordinates through public services.

## 17. Architecture Decision Records

| ID / status | Context and decision | Alternatives | Consequences and revisit trigger |
| --- | --- | --- | --- |
| ADR-001 · Accepted · Modular monolith | Single team needs fast delivery and transactional enrollment/publishing; use one backend release with owned modules. | Microservices, unstructured monolith | Explicit module contracts required. Review upon isolated scaling, reliability or independent ownership pressure. |
| ADR-002 · Accepted · Django backend | Identity, admin tooling and rich relational workflows favor Django and ORM. | Other Python/JS frameworks | Use services/selectors and Django upgrade discipline; review only for material capability gaps. |
| ADR-003 · Accepted · PostgreSQL truth | Fit for strongly related data, uniqueness and transactions. Media bytes stay in object storage. | Document or distributed stores | Query planning/backup skills required. Revisit specialized read stores only with demonstrable query pressure. |
| ADR-004 · Accepted · Next.js web | Web-first mobile-friendly routing and reusable UI; SSR selectively. | React SPA | Operate separate UI runtime and guard caching. Revisit SSR-heavy surfaces if cost exceeds value. |
| ADR-005 · Accepted · Versioned REST | One contract must serve web and later mobile. | GraphQL, RPC-first API | Maintain OpenAPI, stable errors and lifecycle policy. Revisit if proven client query needs warrant it. |
| ADR-006 · Accepted · Mobile deferred | First validate onboarding, notices and resources via responsive web. | Parallel native builds | No early app-store overhead. Select React Native/Flutter after usage evidence and trials. |
| ADR-007 · Accepted · PostgreSQL search first | Discoverability needed before search infrastructure. | Meilisearch, OpenSearch | Benchmark languages and relevance; revisit when real student queries miss agreed goals. |
| ADR-008 · Accepted · Delay distributed infrastructure | Pilot can operate with small Compose footprint and deferred broker/cluster. | Kubernetes, Kafka, early multi-region | Explicit recovery and limits; revisit with measured concurrency, availability, backlog or residency needs. |
| ADR-009 · Accepted · Scoped permission model | Users hold distinct roles in different class and institution contexts. | Global role enum, ad hoc flags | Central policy contracts plus extensive tests; revise if multi-institution delegated governance cannot be expressed safely. |
| ADR-010 · Accepted · Official notices separate | News must not disappear into social threads. Use a dedicated lifecycle, target policy, and explicit receipts. | Pin social posts or use chat | Extra models justified by trusted ownership and accountability; review recipient snapshot access and retention with pilot. |
| ADR-011 · Accepted · Private files by default | Resource rights follow academic context, not uploader or storage URL. | Public buckets, blobs in PostgreSQL | Operate quarantine, signing and recovery; revisit delivery model if stricter revocation or throughput requires it. |

## A. Executive architecture summary

Deliver a responsive French/Arabic-ready web pilot in which verified students can find official notices, class discussions and academic files without relying on chat. Next.js implements the UI, DRF exposes one versioned client contract, Django enforces all scoped business policies, and PostgreSQL holds durable records and academic history. Production media is stored privately outside PostgreSQL. Release one backend, operate a minimal deployment, and let measured bottlenecks or validated product needs unlock background workers, realtime, mobile, dedicated search or service extraction.

## B. Complete project structure

```
project-root/
├── backend/
│   ├── config/{settings/,urls.py,wsgi.py,asgi.py,celery.py [later]}
│   ├── apps/{accounts,profiles,institutions,academic_structure,courses,enrollments}/
│   ├── apps/{groups,posts,comments,reactions,announcements,notifications}/
│   ├── apps/{resources,media,search,moderation,administration,analytics}/
│   ├── apps/{messaging [P2],events [P3]}/
│   ├── common/{permissions,pagination,exceptions,validators,base_models,utilities}/
│   ├── tests/{integration,contracts,permissions}/
│   ├── requirements/
│   └── manage.py
├── frontend/
│   ├── src/{app,features,components,hooks,lib,services,stores,types,utils,styles,messages}/
│   ├── public/
│   └── package.json
├── mobile/                       [P3, after framework selection]
├── infrastructure/{docker,proxy,monitoring,deployment}/
├── documentation/{adr,api,domain,runbooks,privacy}/
├── .github/workflows/            [or equivalent CI directory]
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

`mobile` shares the API schema, not web authorization state. `infrastructure/docker` builds immutable images, `proxy` defines ingress/static routing, `monitoring` holds checks and alerts, and `deployment` has safe release and restore scripts—none contain application rules or secrets. `documentation` holds versioned ADRs, API contracts, ownership notes, operations, and privacy decisions; retain Notion’s blueprint as the high-level reference. CI workflows verify both stacks, Compose wires local/staged processes, `.env.example` documents variable names and safe placeholders, `.gitignore` excludes secrets/build artifacts, and `README.md` gets a teammate from clone to test run.

## C. Module responsibility matrix

| Module | Owns / answers | Main entities | Direct domain dependencies | Phase |
| --- | --- | --- | --- | --- |
| Accounts | Who can authenticate? | User, verification state | None | P0/P1 |
| Profiles | What can others see? | UserProfile | Accounts, Institutions, Media | P1 |
| Institutions | Which institution and org units exist? | University, Faculty, Department, Campus | Accounts for affiliation | P1 |
| Academic Structure | What cohort, program and term? | AcademicYear, Program, Level, Semester, Class | Institutions | P1 |
| Courses | What is taught and when? | Course, Offering, class mappings | Institutions, Academic Structure | P1 |
| Enrollments | Who belongs or teaches? | ClassMembership, CourseEnrollment, ProfessorAssignment | Accounts, Courses, Academic Structure | P1 |
| Groups | Which community and local membership? | Group, GroupMembership, Invitation | Accounts, Institutions, Enrollments | P1/P2 |
| Posts | What is in a community feed? | Post, PostMedia | Groups, Accounts, Media | P1 |
| Comments | What replies belong to a thread? | Comment | Posts, Accounts | P1 |
| Reactions | How did this user react? | Reaction | Posts, Comments, Accounts | P1 |
| Announcements | Who issued this official update and who acknowledged? | Announcement, Audience, Recipient, Acknowledgement | Scoped policy, Academic Structure, Enrollments, Media | P1/P2 |
| Notifications | What can this user be alerted to? | Notification, Preference | Accounts, event contracts and owning-domain policy | P1/P2 |
| Resources | What is this academic document for? | Resource, Category | Media, Courses, Academic Structure, Groups | P1 |
| Media | Are stored bytes safe and ready? | MediaAsset, UploadIntent | Accounts, storage; parent module decides access | P1/P3 |
| Search | What can be discovered? | Search projections/query contract | Authorized selectors of searchable modules | P1/P4 |
| Moderation | How are harms reported and addressed? | Report, Action, UserBlock | Accounts and target-domain interfaces | P1/P2 |
| Administration | Who can delegate or change scoped settings? | RoleAssignment, AuditLog | Accounts, Institutions; domain service interfaces | P1/P3 |
| Analytics | What aggregate engagement is permitted? | Aggregate read projections | Announcements, scoped policy | P1/P3 |
| Messaging | Can members exchange and recover messages? | Conversation, Member, Message, Attachment | Accounts, Groups, Media, blocking policy | P2 |
| Events | Who can organize or register? | Event, EventRegistration | Institutions, Groups, Accounts | P3 |

Role, membership and blocking reads used by feature services should be narrow policy interfaces. Put privileged orchestration in Administration, not back-imports from foundational modules.

## D. MVP go/no-go checklist

- [ ]  Reproducible repository, custom user migration, PostgreSQL and Next.js shell; CI covers migration, schema and permissions.
- [ ]  Verified registration, recovery, secure sessions and limited profiles; no student/staff authority from email alone.
- [ ]  University/faculty/department, year/term, program/level, class and minimum offering/assignment; tested period rollover and historical access.
- [ ]  Partner-approved student verification, scoped grants, auditable staff provisioning and revocation.
- [ ]  Class/academic communities and permitted informal groups; paginated posts, comments and reactions with report/block flows.
- [ ]  Dedicated official notices; targeted, labelled and pinned, with explicit acknowledgements, scoped metrics and in-app notifications.
- [ ]  Private file upload, quarantine/scan, authorized downloads and searchable resource metadata; approved formats and quotas.
- [ ]  Basic multilingual search with no access leaks; responsive French/Arabic and RTL core flows on constrained connections.
- [ ]  Secure production ingress, privacy/transfer review, backups restored in staging, alert ownership and documented recovery objectives.
- [ ]  Synthetic pilot load scenarios and E2E walk-through accepted by partner staff and student representatives.

## E. Future development checklist

- [ ]  P2: Direct/group messaging, WebSockets and reconnect safety; advanced preferences, scheduling/reminders and stronger group tools.
- [ ]  P2: Structured academic Q&A, accepted answers, polls and improved multilingual relevance.
- [ ]  P3: Select framework and ship Android/iOS betas, push, events and richer resource discovery.
- [ ]  P3: Privacy-reviewed aggregate analytics and additional institutional administration tools.
- [ ]  Conditional: responsive media delivery/video, Valkey caching, Celery, external search, multi-instance runtime and stronger tracing when workload warrants.
- [ ]  Conditional: service extraction only with an explicit ownership/data and migration case; assess AI separately after governance review.

## F. Open decisions to resolve with the pilot partner

| Decision | Owner / milestone | Evidence needed |
| --- | --- | --- |
| Identity and roster trust | Partner administration + product, before restricted access | Authoritative roster source, exception workflow, staff verifier and evidence-retention agreement. |
| Academic taxonomy, course mappings and rollover | Academic liaison + backend, before cohort seed | Representative actual campus/program/TD/TP examples and archive policy. |
| Official notices | Partner comms + product, before publishing | Delegation matrix, rep label, which priorities may trigger notification, corrections and acknowledgement denominators. |
| Privacy, hosting and providers | Institution + legal/security, before real records enter system | Controller/processor roles, CNDP review, retention/deletion timetable, transfer and supplier approval. |
| Media and availability | Operations + product, before pilot launch | Partner file formats and quotas, storage/scan testing, RPO/RTO and load objectives. |
| Language quality | Product + student testers, P1 acceptance | Prioritized French/Arabic wording, RTL devices, Darija/Arabizi query corpus and relevance targets. |
| Safety operations | Trust/safety lead + institution, before rollout | Case visibility, escalation, appeals handling, moderation staffing and response objectives. |
| Mobile and advanced infra | Engineering + product, post-pilot | Device distribution, team capability, measured query/queue pain, multi-instance need and sustainable cost. |

## G. First 20 development tasks

| # | What to build | Why it comes now | Exit criterion / prerequisite for next work |
| --- | --- | --- | --- |
| 1 | Create Git repository, directory skeleton, review rules and ADR templates | Establish a single operating baseline | Clone/build instructions and branch protection documented. |
| 2 | Bootstrap Django config and install custom `User` before any shared migration | Avoid expensive late user-model substitution | Auth model is explicit; initial dependency graph reviewed. |
| 3 | Wire PostgreSQL, settings, Compose and initial migrations | Make domain work reproducible | Fresh DB boots, migrates and seeds via documented commands. |
| 4 | Set up CI, real-PostgreSQL test harness and environment secret boundaries | Catch schema and access drift early | CI runs both backend migration checks and test suite without real credentials. |
| 5 | Define API conventions, health checks, error mapping, pagination and OpenAPI | Give both clients and backend stable contracts | Example route, schema diff and error tests pass. |
| 6 | Bootstrap Next.js route groups, session-aware transport and French/Arabic layouts | Make the web usable as domain slices arrive | Shell renders mobile/RTL and handles loading, errors and cookies safely. |
| 7 | Implement registration, verification, recovery, login/logout and rate policy | Establish trusted principals | Pending, active, suspended and recovery transitions pass end-to-end checks. |
| 8 | Model institution hierarchy and academic structure with seed/import safeguards | Provide consistent academic scope | Sample program, year, class and hierarchy exist; wrong ancestry rejected. |
| 9 | Implement minimal profiles and canonical affiliation views | Separate public display from verified identity | Privacy-filtered fields render; profile cannot change academic authority. |
| 10 | Build course offerings, student enrollment and professor assignments | Make course authority time-bound | Staff assignments and class/offering relationships are verified and testable. |
| 11 | Build scoped grants, policy helpers and audited delegation | Establish a single permission contract | Cross-tenant, sibling-scope, expired and self-escalation cases denied. |
| 12 | Deliver class membership requests and scoped admin approval | Prevent joining restricted cohorts through self-selection | Partner-approved positive and negative workflows pass; revocation takes effect. |
| 13 | Build official and informal groups, class spaces and paginated membership | Organize large classes by purpose | Official access comes from verified status; private lists are not exposed. |
| 14 | Build posts, comments, reactions, chronological feed and basic moderation | Enable structured discussion without chat | Feed/interaction permissions, report/block, reversible moderation and page query budgets pass. |
| 15 | Build announcement drafts, publish, scoped audience, pins and explicit receipts | Deliver the core pilot differentiator | Publishers cannot over-target; dedupe and immutable receipt semantics pass. |
| 16 | Build private media validation and resource linking | Share documents without leaking or serving unsafe uploads | Rejected/pending files never publish; revoked readers cannot obtain new URLs. |
| 17 | Add durable notification work, in-app inbox and issuer aggregates | Alert students while preserving reliable publishing | Retries and overlapping audience paths produce one notification per recipient/event. |
| 18 | Add authorization-aware PostgreSQL search and multilingual judged queries | Make past notices and resources findable | No private result, suggestion or count leaks; language gaps documented. |
| 19 | Deploy production-like staging; exercise privacy, permissions, performance and recovery | Validate end-to-end behavior and operator readiness | Staging release, restore drill, synthetic load and security checks pass agreed gates. |
| 20 | Conduct partner UAT and controlled first cohort rollout | Confirm actual adoption and safety before expansion | Partner sign-off, trained moderators, support ownership and rollback criteria recorded. |