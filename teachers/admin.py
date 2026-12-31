from django.contrib import admin

from .models import Teacher


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = (
        'first_name',
        'last_name',
        'employee_number',
        'school',
        'user',
        'email',
        'phone_number',
    )
    list_filter = ('school',)
    search_fields = (
        'first_name',
        'last_name',
        'employee_number',
        'email',
    )
