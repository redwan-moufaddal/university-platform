# Moroccan University Platform

A foundation for a social and academic platform for Moroccan universities.
This repository intentionally contains no product features yet.

## Purpose and users

The platform is intended for students, class representatives, professors, and
university administration. It aims to organize official announcements so they
are not buried, and to provide structured class and course communities for
large cohorts of 500–600 or more students, with discussions, Q&A, and academic
files. Private and group messaging, online sessions, and Android/iOS apps are
later goals.

Only verified students and staff may access restricted spaces. Access control
must be enforced by the backend, never solely by a frontend.

The first deployment is a single-university pilot. The architecture should
remain simple for a one-developer team while leaving room to grow toward
500,000–2,000,000 users.

## Product principles

- Official announcements need a dedicated, durable place and must not get lost
  in ordinary conversation.
- Organize large classes into distinct class, course, and subject spaces.
- Support Arabic with right-to-left layout and French initially; English may
  follow later.
- Keep the experience usable on slow connections.
- Design personal-data handling with Moroccan Law 09-08 in mind. This
  foundation is not a legal compliance certification; obtain appropriate legal
  review before collecting or processing real users' data.

The longer-term feature inventory is in
[`docs/features.md`](docs/features.md) and [`docs/blueprint.md`](docs/blueprint.md).
Those documents are a roadmap/reference, not implemented product behavior.

## Architecture

This is a single repository with a modular Django monolith, one REST API, and
one React web application. PostgreSQL is the database. Redis, Django Channels,
and Celery are intentionally not included in this foundation.

```text
frontend/           React + Vite + TypeScript; role-specific UI lives in src/features/
backend/            Django + Django REST Framework + PostgreSQL
docs/               Product feature inventory and blueprint
```

The shared application shell receives the signed-in user's role and renders
the matching page and menu. A student role is currently supplied only as an
initial shell placeholder; login and authentication are not implemented yet.
Frontend role checks are for usability only; the backend remains responsible
for authentication, authorization, and access restrictions.

The backend uses the custom `users.User` model, configured before the initial
migration. Do not replace it with Django's default user model.

## Technology versions

The initial foundation pins these runtime and direct dependency versions:

- Python 3.14.11; Django 5.2.20 LTS; Django REST Framework 3.18.3;
  psycopg 3.3.11; Gunicorn 27.0.1; Ruff 0.17.8
- PostgreSQL 19.0
- Node.js 26.15.1 LTS; React and React DOM 19.3.1; Vite 8.4.6;
  TypeScript 7.1.2; `@vitejs/plugin-react` 6.4.0
- Vitest 5.1.2; jsdom 31.3.0; Testing Library 16.3.3;
  `@types/react` 19.3.4; `@types/react-dom` 19.3.0
- Nginx 1.30.9 for production static frontend containers

## Run locally

Install Docker Engine with the Docker Compose plugin. Python 3.14.11 and
PostgreSQL 19.0 are pinned in the backend image and Compose configuration, so
they do not need to be installed on the host. From the repository root:

```sh
cp .env.example .env
```

Replace the development placeholders in `.env`, then start the frontend,
backend, and PostgreSQL:

```sh
docker compose up --build
```

The applications are available at:

- University Platform: <http://localhost:5173>
- Backend health endpoint: <http://localhost:8000/health/>

The backend container applies the initial database migrations when it starts.
To stop the development environment, run `docker compose down`. To remove its
database volume as well, run `docker compose down --volumes` (this deletes local
database data).

## Tests and checks

Run the frontend and backend tests in their containers. The backend test
container uses the PostgreSQL service defined by Compose:

```sh
docker compose run --rm backend python manage.py test -v 2
docker compose run --rm frontend npm test
```

Run backend lint, formatting, migration, and Django checks:

```sh
docker compose run --rm backend ruff check .
docker compose run --rm backend ruff format --check .
docker compose run --rm backend python manage.py makemigrations --check --dry-run
docker compose run --rm backend python manage.py check
```

Run frontend type checks and production builds:

```sh
docker compose run --rm frontend npm run typecheck
docker compose run --rm frontend npm run build
```

GitHub Actions runs backend tests and checks plus frontend tests, type checks,
and a production build.

## Deployment foundation

[`render.yaml`](render.yaml) defines one Render static site named
`university-platform`. It uses the `main` branch, rewrites client routes to
`/index.html`, and deploys only after GitHub CI checks pass. Connect Render to
this GitHub repository when creating the Blueprint; the backend is not
deployed by this Blueprint.

The production Compose file builds the backend and single static frontend
containers and runs PostgreSQL:

```sh
cp .env.example .env
# Set a unique, strong DJANGO_SECRET_KEY and POSTGRES_PASSWORD in .env.
docker compose -f docker-compose.prod.yml --env-file .env up --build -d
```

Apply schema changes deliberately before starting a new production release:

```sh
docker compose -f docker-compose.prod.yml --env-file .env run --rm backend \
  python manage.py migrate --noinput
```

The production Compose setup is a deployment baseline, not a complete
internet-facing security configuration. Put TLS termination and appropriate
network controls in front of it, use managed/secured backups, and review Django
deployment checks and applicable legal requirements before handling real user
data. Never use `.env.example` placeholders as production credentials.

## Roadmap

1. Accounts and verification
2. Academic structure
3. Groups, posts, and comments
4. Announcements with acknowledgement
5. Files, notifications, and search
6. Messaging, Q&A, and polls
7. Mobile apps and events
