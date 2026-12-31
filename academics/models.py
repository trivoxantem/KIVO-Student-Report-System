from django.core.exceptions import ValidationError
from django.db import models

from schools.models import School
from students.models import Student
from teachers.models import Teacher


def ensure_same_school(*records):
    school_ids = {record.school_id for record in records if record is not None}
    if len(school_ids) > 1:
        raise ValidationError(
            'All related records must belong to the same school.'
        )


class ValidatedModel(models.Model):
    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)


class AcademicSession(models.Model):
    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='academic_sessions'
    )
    name = models.CharField(max_length=20)
    start_date = models.DateField()
    end_date = models.DateField()
    is_active = models.BooleanField(default=False)

    class Meta:
        ordering = ('-start_date',)
        constraints = [
            models.UniqueConstraint(
                fields=('school', 'name'),
                name='uniq_session_school_name',
            ),
        ]

    def __str__(self):
        return f'{self.name} - {self.school.name}'


class Term(models.Model):
    academic_session = models.ForeignKey(
        AcademicSession, on_delete=models.CASCADE, related_name='terms'
    )
    name = models.CharField(max_length=50)
    start_date = models.DateField()
    end_date = models.DateField()
    is_active = models.BooleanField(default=False)

    class Meta:
        ordering = ('start_date',)
        constraints = [
            models.UniqueConstraint(
                fields=('academic_session', 'name'),
                name='uniq_term_session_name',
            ),
        ]

    def __str__(self):
        return f'{self.name} - {self.academic_session.name}'


class ClassRoom(models.Model):
    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='class_rooms'
    )
    name = models.CharField(max_length=100)
    section = models.CharField(max_length=10, blank=True, default='')
    subjects = models.ManyToManyField(
        'Subject', through='ClassSubject', related_name='class_rooms'
    )

    class Meta:
        ordering = ('name', 'section')
        constraints = [
            models.UniqueConstraint(
                fields=('school', 'name', 'section'),
                name='uniq_class_school_name_section',
            ),
        ]

    def __str__(self):
        return f'{self.name} {self.section}'.strip()


class Subject(models.Model):
    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='subjects'
    )
    name = models.CharField(max_length=100)
    subject_code = models.CharField(max_length=20)

    class Meta:
        ordering = ('name',)
        constraints = [
            models.UniqueConstraint(
                fields=('school', 'subject_code'),
                name='uniq_subject_school_code',
            ),
        ]

    def __str__(self):
        return f'{self.name} ({self.subject_code})'


class StudentEnrollment(ValidatedModel):
    student = models.ForeignKey(
        Student, on_delete=models.CASCADE, related_name='enrollments'
    )
    class_room = models.ForeignKey(
        ClassRoom, on_delete=models.CASCADE, related_name='enrollments'
    )
    academic_session = models.ForeignKey(
        AcademicSession, on_delete=models.CASCADE, related_name='enrollments'
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('student', 'academic_session'),
                name='uniq_enroll_student_session',
            ),
        ]

    def clean(self):
        super().clean()
        if self.student_id and self.class_room_id and self.academic_session_id:
            ensure_same_school(
                self.student, self.class_room, self.academic_session
            )

    def __str__(self):
        return f'{self.student} - {self.class_room} ({self.academic_session})'


class ClassSubject(ValidatedModel):
    class_room = models.ForeignKey(
        ClassRoom, on_delete=models.CASCADE, related_name='class_subjects'
    )
    subject = models.ForeignKey(
        Subject, on_delete=models.CASCADE, related_name='class_subjects'
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('class_room', 'subject'),
                name='uniq_classroom_subject',
            ),
        ]

    def clean(self):
        super().clean()
        if self.class_room_id and self.subject_id:
            ensure_same_school(self.class_room, self.subject)

    def __str__(self):
        return f'{self.class_room} - {self.subject}'


class TeacherAssignment(ValidatedModel):
    teacher = models.ForeignKey(
        Teacher, on_delete=models.CASCADE, related_name='assignments'
    )
    class_room = models.ForeignKey(
        ClassRoom, on_delete=models.CASCADE, related_name='teacher_assignments'
    )
    subject = models.ForeignKey(
        Subject, on_delete=models.CASCADE, related_name='teacher_assignments'
    )
    academic_session = models.ForeignKey(
        AcademicSession,
        on_delete=models.CASCADE,
        related_name='teacher_assignments',
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('teacher', 'class_room', 'subject', 'academic_session'),
                name='uniq_teacher_assignment',
            ),
        ]

    def clean(self):
        super().clean()
        if (
            self.teacher_id
            and self.class_room_id
            and self.subject_id
            and self.academic_session_id
        ):
            ensure_same_school(
                self.teacher,
                self.class_room,
                self.subject,
                self.academic_session,
            )
            if not ClassSubject.objects.filter(
                class_room=self.class_room, subject=self.subject
            ).exists():
                raise ValidationError({
                    'subject': 'This subject is not assigned to the selected class.'
                })

    def __str__(self):
        return (
            f'{self.teacher} - {self.subject} - {self.class_room} '
            f'({self.academic_session})'
        )
