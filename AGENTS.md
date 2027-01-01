# Repository guidance for AI agents

- Keep this repository an empty product foundation unless a task explicitly
  requests a feature. Do not implement roadmap items preemptively.
- Preserve the modular-monolith architecture: the single React frontend uses
  the one Django REST API in `backend/`.
- Keep role-specific UI in separate `frontend/src/features/` folders. Role-based
  pages and menus are usability only; they do not grant permissions.
- Enforce authorization and access restrictions in the backend. A frontend
  check may improve usability but must never be the security boundary.
- `backend/users.User` is the custom Django user model. Keep it in place before
  any first migration; changing the user model later requires a deliberate
  migration plan.
- Do not add Redis, Django Channels, or Celery until they are explicitly
  requested as a later roadmap step.
- Treat student and staff data as sensitive. Minimize collection and logging,
  protect personal data, and consider Moroccan Law 09-08 in any data-related
  change. Do not represent this foundation as legal compliance certification.
- Support French and Arabic, including right-to-left layout, when implementing
  UI features. Keep the initial application lightweight for slow connections.
- Never commit `.env` files, credentials, or generated secrets. `.env.example`
  must contain placeholders only.
- Add or update focused tests for behavior changes. Run the relevant app tests,
  type checks, and builds; report commands and actual results without
  overstating checks that could not run.
- Keep the Render static frontend site configured to deploy from `main` only
  after GitHub CI checks pass; do not add backend services to that Blueprint
  without an explicit request.
- Keep `README.md`, `docs/`, and this file consistent with intentional
  architecture and setup changes.
