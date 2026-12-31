from django.conf import settings
from django.db import models

from schools.models import School


class Student(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='student_profile',
        null=True,
        blank=True,
    )
    school = models.ForeignKey(
        School, on_delete=models.CASCADE, related_name='students'
    )
    first_name = models.CharField(max_length=150)
    middle_name = models.CharField(max_length=150, blank=True)
    last_name = models.CharField(max_length=150)
    admission_number = models.CharField(max_length=50)
    gender = models.CharField(max_length=20)
    guardian_phone = models.CharField(max_length=30, blank=True, default='')
    email = models.EmailField(blank=True, default='')
    date_of_birth = models.DateField(null=True, blank=True)
    passport_photo = models.ImageField(upload_to='students/passports/', blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('school', 'admission_number'),
                name='uniq_student_school_admission',
            ),
        ]

    def __str__(self):
        return f'{self.first_name} {self.last_name} ({self.admission_number})'
