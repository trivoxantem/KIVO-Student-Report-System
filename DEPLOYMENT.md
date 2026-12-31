# Deploying KIVO

This guide deploys the Django backend to Render and PostgreSQL to Neon. The React frontend can be hosted separately; set `VITE_API_BASE_URL` to the public Render backend URL.

## 1. Create the Neon PostgreSQL database

1. Create a project and database in Neon.
2. Copy the connection string for the database.
3. Prefer Neon's pooled connection URL for the Django application.
4. Keep the password in Render's environment settings only. Do not commit it.

Neon's connection string is supplied to Django through the `DATABASE_URL` environment variable.

## 2. Configure Render

Create a **Web Service** for this repository with these Django settings:

- Runtime: **Python**
- Build Command: `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate --noinput`
- Start Command: `gunicorn kivo_backend.wsgi:application --bind 0.0.0.0:$PORT`
- Root Directory: leave blank when the repository is mounted at the project root

Set the following environment variables in Render:

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection URL |
| `DJANGO_SECRET_KEY` | Yes | Django secret key used for signing |
| `DJANGO_DEBUG` | Yes | Set to `false` in production |
| `ALLOWED_HOSTS` | Yes | Comma-separated Render/backend hostnames, for example `kivo-api.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | Recommended | Comma-separated HTTPS origins, for example `https://kivo-api.onrender.com,https://kivo.example.com` |
| `CORS_ALLOWED_ORIGINS` | Recommended | Comma-separated frontend origins allowed to call the API, for example `https://kivo.example.com` |
| `KIVO_SITE_URL` | Recommended | Public frontend URL |
| `KIVO_BACKEND_URL` | Recommended | Public Render backend URL |

Email variables are required only when KIVO notifications should send email:

| Name | Required for email | Purpose |
| --- | --- | --- |
| `DJANGO_EMAIL_BACKEND` | No | Django email backend; leave unset for SMTP |
| `EMAIL_HOST` | Yes | SMTP server hostname |
| `EMAIL_PORT` | Yes | SMTP port |
| `EMAIL_USE_TLS` | Yes | Set to `true` for TLS |
| `EMAIL_HOST_USER` | Yes | SMTP login username |
| `EMAIL_HOST_PASSWORD` | Yes | SMTP login password or app password |
| `EMAIL_TIMEOUT` | No | SMTP timeout in seconds |
| `KIVO_EMAIL_FROM` | Recommended | Visible sender address |
| `KIVO_EMAIL_FROM_NAME` | Recommended | Visible sender name |

Do not put credentials, database passwords, Django secret keys, or SMTP passwords in this file or in source code.

## 3. Neon migration and database setup

Before deploying, verify that all migration files are committed. The Render build command runs migrations automatically:

```bash
python manage.py migrate
```

For a manual migration from Render's Shell, run:

```bash
python manage.py migrate
python manage.py createsuperuser
```

`createsuperuser` is optional and is used when a Django administrator account is needed.

To inspect migration state:

```bash
python manage.py showmigrations
```

After changing models in future deployments, generate migration files locally and commit them before pushing:

```bash
python manage.py makemigrations
python manage.py migrate
```

## 4. Static and health checks

The build command collects static files with WhiteNoise. Verify the deployed service with:

- Django admin: `https://<your-render-service>.onrender.com/admin/`
- An API route: `https://<your-render-service>.onrender.com/api/`

Render may need a few minutes to become healthy after the first deployment. A `Bad Gateway` response while the service is starting or a database connection error means to inspect the Render service logs.

## 5. Deploy the React frontend

The frontend is a TanStack Start application built with Vite and Nitro for Node.js. Deploy it as a Render **Web Service**.

Configure the Render service as follows:

- Service Type: **Web Service**
- Runtime: **Node**
- Node version: **22.22.0 or newer** (also enforced by `kivo/package.json`)
- Root Directory: `kivo`
- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Publish Directory: Not used

Set this Render environment variable:

| Name | Value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://kivo-django-api.onrender.com/api` |

`VITE_API_BASE_URL` is read at build time. Render's value overrides the production default in `kivo/.env.production`; trigger a new build after changing it.

The Django API hostname is already the default for production. `VITE_DJANGO_URL` only configures Vite's local development proxy and is not needed on Render.

After the frontend has a Render hostname, also set these values on the Django Web Service:

| Name | Value |
| --- | --- |
| `CORS_ALLOWED_ORIGINS` | `https://kivo-frontend-002x.onrender.com` |
| `CSRF_TRUSTED_ORIGINS` | `https://kivo-frontend-002x.onrender.com,https://kivo-django-api.onrender.com` |
| `KIVO_SITE_URL` | `https://kivo-frontend-002x.onrender.com` |
| `KIVO_BACKEND_URL` | `https://kivo-django-api.onrender.com` |

Set these on the Django Web Service and redeploy/restart it so its CORS middleware allows browser requests from the frontend. If a custom frontend domain is used later, update both origin variables to that HTTPS origin.
