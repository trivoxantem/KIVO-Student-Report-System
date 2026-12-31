from django.conf import settings
from django.db import models

from schools.models import School


class Teacher(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='teacher_profile',
        null=True,
        blank=True,
    )
    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='teachers'
    )
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    email = models.EmailField(blank=True, default='')
    phone_number = models.CharField(max_length=20)
    employee_number = models.CharField(max_length=50)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('school', 'employee_number'),
                name='uniq_teacher_school_employee',
            ),
        ]

    def __str__(self):
        return f'{self.first_name} {self.last_name} ({self.employee_number})'
