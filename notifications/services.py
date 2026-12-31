import logging
import smtplib
from urllib.parse import urljoin

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.mail import BadHeaderError, EmailMultiAlternatives
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags

from students.models import Student
from teachers.models import Teacher

from .models import EmailDelivery, SchoolAnnouncement

logger = logging.getLogger(__name__)


def announcement_recipients(school, audience):
    recipients = {}
    if audience in (SchoolAnnouncement.Audience.ALL, SchoolAnnouncement.Audience.STUDENTS):
        students = Student.objects.filter(
            school=school,
            email__gt='',
        ).values_list('first_name', 'last_name', 'email')
        for first_name, last_name, email in students:
            recipients.setdefault(
                email.strip().casefold(),
                {
                    'name': f'{first_name} {last_name}'.strip(),
                    'email': email.strip(),
                },
            )

    if audience in (SchoolAnnouncement.Audience.ALL, SchoolAnnouncement.Audience.TEACHERS):
        teachers = Teacher.objects.filter(
            school=school,
            email__gt='',
        ).values_list('first_name', 'last_name', 'email')
        for first_name, last_name, email in teachers:
            recipients.setdefault(
                email.strip().casefold(),
                {
                    'name': f'{first_name} {last_name}'.strip(),
                    'email': email.strip(),
                },
            )
    return list(recipients.values())


def _delivery_context(school):
    logo_url = ''
    if school.logo:
        logo_url = urljoin(f'{settings.KIVO_BACKEND_URL}/', school.logo.url)
    return {
        'school_name': school.name,
        'logo_url': logo_url,
        'site_url': settings.KIVO_SITE_URL,
    }


def _send_delivery(
    *,
    school,
    notification_type,
    recipient_name,
    recipient_email,
    subject,
    template_name,
    text_template_name,
    context,
    announcement=None,
    report_card=None,
):
    delivery = EmailDelivery.objects.create(
        school=school,
        announcement=announcement,
        report_card=report_card,
        notification_type=notification_type,
        recipient_name=recipient_name,
        recipient_email=recipient_email or '',
        subject=subject,
    )
    if not recipient_email:
        delivery.status = EmailDelivery.Status.SKIPPED
        delivery.error_message = 'No recipient email address is on file.'
        delivery.save(update_fields=('status', 'error_message'))
        return delivery

    try:
        html_message = render_to_string(template_name, context)
        text_message = render_to_string(text_template_name, context).strip()
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_message or strip_tags(html_message),
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient_email],
        )
        message.attach_alternative(html_message, 'text/html')
        sent_count = message.send(fail_silently=False)
    except (
        BadHeaderError,
        ImproperlyConfigured,
        OSError,
        smtplib.SMTPException,
        ValueError,
    ) as error:
        logger.exception('Email delivery %s failed.', delivery.pk)
        delivery.status = EmailDelivery.Status.FAILED
        delivery.error_message = str(error)[:4000]
        delivery.save(update_fields=('status', 'error_message'))
        return delivery

    if sent_count != 1:
        delivery.status = EmailDelivery.Status.FAILED
        delivery.error_message = 'The configured email backend sent no message.'
        delivery.save(update_fields=('status', 'error_message'))
        return delivery

    delivery.status = EmailDelivery.Status.SENT
    delivery.sent_at = timezone.now()
    delivery.save(update_fields=('status', 'sent_at'))
    return delivery


def send_announcement(announcement, recipients=None):
    if recipients is None:
        recipients = announcement_recipients(
            announcement.school,
            announcement.audience,
        )
    context = {
        **_delivery_context(announcement.school),
        'announcement': announcement,
    }
    return [
        _send_delivery(
            school=announcement.school,
            announcement=announcement,
            notification_type=EmailDelivery.NotificationType.ANNOUNCEMENT,
            recipient_name=recipient['name'],
            recipient_email=recipient['email'],
            subject=announcement.subject,
            template_name='notifications/emails/announcement.html',
            text_template_name='notifications/emails/announcement.txt',
            context=context,
        )
        for recipient in recipients
    ]


def notify_report_card_published(report_card):
    student = report_card.student
    school = student.school
    recipient_name = f'{student.first_name} {student.last_name}'.strip()
    subject = f'{school.name}: your {report_card.term.name} report card is published'
    context = {
        **_delivery_context(school),
        'student_name': recipient_name,
        'session_name': report_card.academic_session.name,
        'term_name': report_card.term.name,
        'student_url': urljoin(f'{settings.KIVO_SITE_URL}/', 'student'),
    }
    return _send_delivery(
        school=school,
        report_card=report_card,
        notification_type=EmailDelivery.NotificationType.REPORT_CARD_PUBLISHED,
        recipient_name=recipient_name,
        recipient_email=student.email.strip(),
        subject=subject,
        template_name='notifications/emails/report_card_published.html',
        text_template_name='notifications/emails/report_card_published.txt',
        context=context,
    )
