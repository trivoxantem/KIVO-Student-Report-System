from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q

from academics.models import AcademicSession, StudentEnrollment, Term
from students.models import Student


class ReportCard(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        SUBMITTED = 'submitted', 'Submitted'
        APPROVED = 'approved', 'Approved'
        PUBLISHED = 'published', 'Published'

    student = models.ForeignKey(
        Student, on_delete=models.CASCADE, related_name='report_cards'
    )
    academic_session = models.ForeignKey(
        AcademicSession, on_delete=models.CASCADE, related_name='report_cards'
    )
    term = models.ForeignKey(
        Term, on_delete=models.CASCADE, related_name='report_cards'
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT
    )
    form_teacher_comment = models.TextField(blank=True)
    principal_comment = models.TextField(blank=True)
    return_comment = models.TextField(blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='approved_report_cards',
        null=True,
        blank=True,
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name='published_report_cards',
        null=True,
        blank=True,
    )
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('student__last_name', 'student__first_name')
        constraints = [
            models.UniqueConstraint(
                fields=('student', 'academic_session', 'term'),
                name='uniq_report_card_period',
            ),
            models.CheckConstraint(
                condition=(
                    Q(status__in=('draft', 'submitted'))
                    | Q(approved_by__isnull=False, approved_at__isnull=False)
                ),
                name='report_approval_audit',
            ),
            models.CheckConstraint(
                condition=(
                    ~Q(status='published')
                    | Q(published_by__isnull=False, published_at__isnull=False)
                ),
                name='report_publication_audit',
            ),
        ]

    def clean(self):
        super().clean()
        if not all((self.student_id, self.academic_session_id, self.term_id)):
            return
        if self.student.school_id != self.academic_session.school_id:
            raise ValidationError(
                'The student and academic session must belong to the same school.'
            )
        if self.term.academic_session_id != self.academic_session_id:
            raise ValidationError({
                'term': 'The term must belong to the selected academic session.'
            })
        if not StudentEnrollment.objects.filter(
            student=self.student, academic_session=self.academic_session
        ).exists():
            raise ValidationError({
                'student': 'The student is not enrolled in this academic session.'
            })
        if self.status in (self.Status.APPROVED, self.Status.PUBLISHED) and not (
            self.approved_by_id and self.approved_at
        ):
            raise ValidationError(
                'Approved report cards must have an approver and approval date.'
            )
        if self.status == self.Status.PUBLISHED and not (
            self.published_by_id and self.published_at
        ):
            raise ValidationError(
                'Published report cards must have a publisher and publication date.'
            )

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.student} - {self.term}'
