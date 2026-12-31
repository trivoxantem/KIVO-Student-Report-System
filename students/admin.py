from django.contrib import admin

from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'first_name',
        'last_name',
        'admission_number',
        'school',
        'gender',
    )
    list_filter = ('school', 'gender')
    search_fields = ('first_name', 'last_name', 'admission_number')
