from django.conf import settings
from django.db import models
from django.db.models import Q

from reportcards.models import ReportCard
from schools.models import School


class SchoolAnnouncement(models.Model):
    class Audience(models.TextChoices):
        ALL = 'all', 'Students and teachers'
        STUDENTS = 'students', 'Students'
        TEACHERS = 'teachers', 'Teachers'

    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='announcements'
    )
    subject = models.CharField(max_length=200)
    message = models.TextField()
    audience = models.CharField(max_length=10, choices=Audience.choices)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='school_announcements',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at',)

    def __str__(self):
        return f'{self.subject} — {self.school.name}'


class EmailDelivery(models.Model):
    class NotificationType(models.TextChoices):
        ANNOUNCEMENT = 'announcement', 'School announcement'
        REPORT_CARD_PUBLISHED = (
            'report_card_published',
            'Report card published',
        )

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        SENT = 'sent', 'Sent'
        FAILED = 'failed', 'Failed'
        SKIPPED = 'skipped', 'Skipped'

    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='email_deliveries'
    )
    announcement = models.ForeignKey(
        SchoolAnnouncement,
        on_delete=models.SET_NULL,
        related_name='deliveries',
        null=True,
        blank=True,
    )
    report_card = models.ForeignKey(
        ReportCard,
        on_delete=models.SET_NULL,
        related_name='email_deliveries',
        null=True,
        blank=True,
    )
    notification_type = models.CharField(
        max_length=24, choices=NotificationType.choices
    )
    recipient_name = models.CharField(max_length=255, blank=True)
    recipient_email = models.EmailField(blank=True)
    subject = models.CharField(max_length=200)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    error_message = models.TextField(blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at',)
        indexes = [
            models.Index(
                fields=('school', 'status', 'created_at'),
                name='email_school_status_date',
            ),
        ]
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(
                        notification_type='announcement',
                        announcement__isnull=False,
                        report_card__isnull=True,
                    )
                    | Q(
                        notification_type='report_card_published',
                        announcement__isnull=True,
                        report_card__isnull=False,
                    )
                ),
                name='email_delivery_source_matches_type',
            ),
        ]

    def __str__(self):
        return (
            f'{self.get_status_display()} to '
            f'{self.recipient_email or "no address"}'
        )
