from django.contrib import admin

from .models import School, SchoolApplication


@admin.register(School)
class SchoolAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'school_type',
        'state',
        'email',
        'phone_number',
        'is_approved',
    )
    list_filter = ('is_approved', 'school_type', 'state')
    search_fields = ('name', 'email', 'state', 'lga')


@admin.register(SchoolApplication)
class SchoolApplicationAdmin(admin.ModelAdmin):
    list_display = (
        'school_name',
        'school_type',
        'state',
        'status',
        'created_at',
        'reviewed_at',
    )
    list_filter = ('status', 'school_type', 'state')
    search_fields = ('school_name', 'email', 'admin_full_name')
    readonly_fields = ('created_at', 'updated_at')
