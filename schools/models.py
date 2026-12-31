from django.conf import settings
from django.db import models


class School(models.Model):
    name = models.CharField(max_length=255)
    logo = models.ImageField(upload_to='schools/logos/', blank=True)
    school_type = models.CharField(max_length=50, blank=True, default='')
    state = models.CharField(max_length=100, blank=True, default='')
    lga = models.CharField(max_length=100, blank=True, default='')
    address = models.TextField()
    email = models.EmailField()
    phone_number = models.CharField(max_length=20)
    is_approved = models.BooleanField(default=False)
    admin_user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='managed_school',
        null=True,
        blank=True,
    )
    admin_full_name = models.CharField(max_length=255, blank=True, default='')
    admin_position = models.CharField(max_length=150, blank=True, default='')
    admin_phone_number = models.CharField(max_length=30, blank=True, default='')

    def __str__(self):
        return self.name


class SchoolApplication(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    school_name = models.CharField(max_length=255)
    logo = models.ImageField(upload_to='schools/applications/', blank=True)
    school_type = models.CharField(max_length=50)
    state = models.CharField(max_length=100)
    lga = models.CharField(max_length=100)
    address = models.TextField()
    phone_number = models.CharField(max_length=30)
    email = models.EmailField()
    admin_full_name = models.CharField(max_length=255)
    admin_position = models.CharField(max_length=150)
    admin_phone_number = models.CharField(max_length=30)
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )
    rejection_reason = models.TextField(blank=True)
    school = models.OneToOneField(
        School,
        on_delete=models.SET_NULL,
        related_name='registration_application',
        null=True,
        blank=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='reviewed_school_applications',
        null=True,
        blank=True,
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-created_at',)

    def __str__(self):
        return f'{self.school_name} ({self.get_status_display()})'
