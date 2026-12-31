# KIVO email notifications

KIVO sends school announcements and report-card publication notices through Django's configurable email backend. The default provider configuration is Gmail SMTP, using the sender identity **KIVO Team <kivoteam21@gmail.com>**.

## Gmail SMTP setup

1. Enable 2-Step Verification on the Google account for `kivoteam21@gmail.com`.
2. Create a Google **App Password** for KIVO. Use the app password, not the account password.
3. Set these environment variables in the same PowerShell session used to start Django:

   ```powershell
   $env:EMAIL_HOST = "smtp.gmail.com"
   $env:EMAIL_PORT = "587"
   $env:EMAIL_USE_TLS = "true"
   $env:EMAIL_HOST_USER = "kivoteam21@gmail.com"
   $env:EMAIL_HOST_PASSWORD = "<Google App Password>"
   $env:KIVO_EMAIL_FROM = "kivoteam21@gmail.com"
   $env:KIVO_EMAIL_FROM_NAME = "KIVO Team"
   $env:KIVO_SITE_URL = "http://localhost:5173"
   $env:KIVO_BACKEND_URL = "http://localhost:8000"
   .\venv\Scripts\python.exe manage.py runserver
   ```

   Do not commit the app password. For production, store it in the hosting platform's secret/environment-variable manager. `KIVO_EMAIL_FROM` and `KIVO_EMAIL_FROM_NAME` configure the visible sender; `EMAIL_HOST_USER` and `EMAIL_HOST_PASSWORD` authenticate to SMTP.

To use another SMTP provider, set its `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, and `EMAIL_HOST_PASSWORD` values. `DJANGO_EMAIL_BACKEND` can select another Django-compatible backend. For local template testing only, Django's console backend can be selected with:

```powershell
$env:DJANGO_EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
```

`KIVO_SITE_URL` is the frontend URL used by report-card links; `KIVO_BACKEND_URL` is used to build absolute school-logo URLs in email templates. The console backend writes messages to the Django terminal; a delivery marked **Sent** under this backend means it was written to the console, not delivered to an inbox.

## Sending and monitoring

- School administrators can compose a school-wide announcement at `/admin/announcements`. Recipients can be all students and teachers, students, or teachers. Each saved email address is sent an individual message; duplicate addresses are sent only once.
- When an administrator publishes a report card, KIVO sends a notice to the student's saved email address. A missing address is recorded as **Skipped**; an email-provider error is recorded as **Failed** and does not undo report publication.
- The admin overview and announcement page show recent per-recipient delivery records. Django Admin also exposes **School announcements** and **Email deliveries**.

API endpoints (authenticated school administrator):

- `POST /api/notifications/announcements/` with `school`, `subject`, `message`, and `audience` (`all`, `students`, or `teachers`).
- `GET /api/notifications/email-status/?school=<school_id>` for status totals and the latest delivery records.

**Sent** means the configured backend accepted the message. SMTP acceptance alone cannot confirm delivery to an inbox; bounces and spam filtering are provider-side.
