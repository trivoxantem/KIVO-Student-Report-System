from django.contrib import admin

from .models import EmailDelivery, SchoolAnnouncement


@admin.register(SchoolAnnouncement)
class SchoolAnnouncementAdmin(admin.ModelAdmin):
    list_display = ('subject', 'school', 'audience', 'created_by', 'created_at')
    list_filter = ('school', 'audience', 'created_at')
    search_fields = ('subject', 'message', 'school__name')
    readonly_fields = (
        'school',
        'subject',
        'message',
        'audience',
        'created_by',
        'created_at',
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(EmailDelivery)
class EmailDeliveryAdmin(admin.ModelAdmin):
    list_display = (
        'subject',
        'school',
        'recipient_email',
        'notification_type',
        'status',
        'sent_at',
    )
    list_filter = ('school', 'notification_type', 'status', 'created_at')
    search_fields = ('subject', 'recipient_email', 'recipient_name')
    readonly_fields = (
        'school',
        'announcement',
        'report_card',
        'notification_type',
        'recipient_name',
        'recipient_email',
        'subject',
        'status',
        'error_message',
        'sent_at',
        'created_at',
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
