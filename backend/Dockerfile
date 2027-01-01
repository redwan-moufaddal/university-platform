FROM python:3.14.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY backend/requirements/ ./requirements/
RUN python -m pip install --no-cache-dir -r requirements/base.txt

COPY backend/ ./

EXPOSE 8000

FROM base AS development

RUN python -m pip install --no-cache-dir -r requirements/development.txt

CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

FROM base AS production

RUN python -m pip install --no-cache-dir -r requirements/production.txt

CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000"]
