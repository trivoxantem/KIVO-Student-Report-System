from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models, transaction
from django.db.models import Q
from django.utils import timezone

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    TeacherAssignment,
    Term,
)
from students.models import Student
from teachers.models import Teacher


class SubjectResult(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        SUBMITTED = 'submitted', 'Submitted'
        APPROVED = 'approved', 'Approved'

    student = models.ForeignKey(
        Student, on_delete=models.CASCADE, related_name='subject_results'
    )
    subject = models.ForeignKey(
        Subject, on_delete=models.CASCADE, related_name='results'
    )
    class_room = models.ForeignKey(
        ClassRoom, on_delete=models.CASCADE, related_name='subject_results'
    )
    academic_session = models.ForeignKey(
        AcademicSession, on_delete=models.CASCADE, related_name='subject_results'
    )
    term = models.ForeignKey(
        Term, on_delete=models.CASCADE, related_name='subject_results'
    )
    teacher = models.ForeignKey(
        Teacher, on_delete=models.PROTECT, related_name='subject_results'
    )
    ca1 = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(20)],
    )
    ca2 = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(20)],
    )
    exam_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(60)],
    )
    total_score = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True, editable=False
    )
    grade = models.CharField(max_length=2, blank=True, editable=False)
    remark = models.CharField(max_length=20, blank=True, editable=False)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('student__last_name', 'student__first_name')
        constraints = [
            models.UniqueConstraint(
                fields=('student', 'subject', 'academic_session', 'term'),
                name='uniq_result_student_period',
            ),
            models.CheckConstraint(
                condition=Q(ca1__isnull=True) | Q(ca1__gte=0, ca1__lte=20),
                name='result_ca1_range',
            ),
            models.CheckConstraint(
                condition=Q(ca2__isnull=True) | Q(ca2__gte=0, ca2__lte=20),
                name='result_ca2_range',
            ),
            models.CheckConstraint(
                condition=Q(exam_score__isnull=True)
                | Q(exam_score__gte=0, exam_score__lte=60),
                name='result_exam_range',
            ),
        ]

    def clean(self):
        super().clean()
        if not all((
            self.student_id,
            self.subject_id,
            self.class_room_id,
            self.academic_session_id,
            self.term_id,
            self.teacher_id,
        )):
            return

        school_ids = {
            self.student.school_id,
            self.subject.school_id,
            self.class_room.school_id,
            self.academic_session.school_id,
            self.teacher.school_id,
        }
        if len(school_ids) > 1:
            raise ValidationError(
                'Student, subject, class, session, and teacher must belong '
                'to the same school.'
            )

        if self.term.academic_session_id != self.academic_session_id:
            raise ValidationError({
                'term': 'The term must belong to the selected academic session.'
            })

        if not StudentEnrollment.objects.filter(
            student=self.student,
            class_room=self.class_room,
            academic_session=self.academic_session,
        ).exists():
            raise ValidationError({
                'student': 'The student is not enrolled in this class and session.'
            })

        if not ClassSubject.objects.filter(
            class_room=self.class_room, subject=self.subject
        ).exists():
            raise ValidationError({
                'subject': 'This subject is not assigned to the selected class.'
            })

        if not TeacherAssignment.objects.filter(
            teacher=self.teacher,
            class_room=self.class_room,
            subject=self.subject,
            academic_session=self.academic_session,
        ).exists():
            raise ValidationError({
                'teacher': 'The teacher is not assigned to this class and subject.'
            })

        if self.status in (self.Status.SUBMITTED, self.Status.APPROVED) and any(
            score is None for score in (self.ca1, self.ca2, self.exam_score)
        ):
            raise ValidationError({
                'status': 'All scores are required before submitting a result.'
            })

    def calculate_result(self):
        scores = (self.ca1, self.ca2, self.exam_score)
        if any(score is None for score in scores):
            self.total_score = None
            self.grade = ''
            self.remark = ''
            return

        self.total_score = sum(scores, Decimal('0'))
        if self.total_score >= 70:
            self.grade, self.remark = 'A', 'Excellent'
        elif self.total_score >= 60:
            self.grade, self.remark = 'B', 'Very Good'
        elif self.total_score >= 50:
            self.grade, self.remark = 'C', 'Good'
        elif self.total_score >= 40:
            self.grade, self.remark = 'D', 'Pass'
        else:
            self.grade, self.remark = 'F', 'Fail'

    def save(self, *args, **kwargs):
        self.calculate_result()
        self.full_clean()
        previous = None
        if self.pk:
            previous = type(self).objects.filter(pk=self.pk).values(
                'student_id',
                'subject_id',
                'class_room_id',
                'academic_session_id',
                'term_id',
                'teacher_id',
                'ca1',
                'ca2',
                'exam_score',
                'status',
            ).first()

        changed = False
        if previous is not None:
            changed_fields = (
                'student_id',
                'subject_id',
                'class_room_id',
                'academic_session_id',
                'term_id',
                'teacher_id',
                'ca1',
                'ca2',
                'exam_score',
                'status',
            )
            changed = any(
                previous[field] != getattr(self, field)
                for field in changed_fields
            )
            scores_changed = any(
                previous[field] != getattr(self, field)
                for field in ('ca1', 'ca2', 'exam_score')
            )
            if (
                scores_changed
                and previous['status'] == self.Status.APPROVED
                and self.status == self.Status.APPROVED
            ):
                self.status = self.Status.SUBMITTED
                self.full_clean()

        update_fields = kwargs.get('update_fields')
        if update_fields is not None:
            update_fields = set(update_fields) | {
                'total_score',
                'grade',
                'remark',
                'updated_at',
            }
            if changed and previous is not None:
                update_fields.add('status')
            kwargs['update_fields'] = update_fields

        with transaction.atomic():
            super().save(*args, **kwargs)
            if changed:
                from reportcards.models import ReportCard

                ReportCard.objects.filter(
                    student_id=self.student_id,
                    academic_session_id=self.academic_session_id,
                    term_id=self.term_id,
                    status__in=(
                        ReportCard.Status.APPROVED,
                        ReportCard.Status.PUBLISHED,
                    ),
                ).update(
                    status=ReportCard.Status.SUBMITTED,
                    approved_by=None,
                    approved_at=None,
                    published_by=None,
                    published_at=None,
                    updated_at=timezone.now(),
                )

    def __str__(self):
        return f'{self.student} - {self.subject} ({self.term})'
