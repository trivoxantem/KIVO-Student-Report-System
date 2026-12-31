from django.contrib import admin

from .models import SubjectResult


@admin.register(SubjectResult)
class SubjectResultAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'subject',
        'class_room',
        'term',
        'total_score',
        'grade',
        'status',
    )
    list_filter = ('status', 'academic_session', 'term', 'class_room', 'subject')
    search_fields = (
        'student__first_name',
        'student__last_name',
        'student__admission_number',
        'subject__name',
        'teacher__first_name',
        'teacher__last_name',
    )
    readonly_fields = (
        'total_score',
        'grade',
        'remark',
        'created_at',
        'updated_at',
    )
