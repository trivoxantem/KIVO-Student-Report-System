from django.contrib import admin

from .models import ReportCard


@admin.register(ReportCard)
class ReportCardAdmin(admin.ModelAdmin):
    list_display = (
        'student',
        'academic_session',
        'term',
        'status',
        'approved_by',
        'approved_at',
        'published_by',
        'published_at',
        'updated_at',
    )
    list_filter = ('status', 'academic_session', 'term')
    search_fields = (
        'student__first_name',
        'student__last_name',
        'student__admission_number',
    )
    readonly_fields = (
        'status',
        'approved_by',
        'approved_at',
        'published_by',
        'published_at',
        'return_comment',
        'created_at',
        'updated_at',
    )
