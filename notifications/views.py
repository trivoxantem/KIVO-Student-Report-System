from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from schools.models import School
from schools.access import require_school_access, restrict_school_queryset

from .models import EmailDelivery, SchoolAnnouncement
from .serializers import SchoolAnnouncementCreateSerializer
from .services import announcement_recipients, send_announcement


def require_school_admin(user, school=None):
    if not user.is_staff:
        raise PermissionDenied('A school administrator account is required.')
    if school is not None:
        require_school_access(user, school)


def delivery_data(delivery):
    return {
        'id': delivery.pk,
        'recipient_name': delivery.recipient_name,
        'recipient_email': delivery.recipient_email,
        'notification_type': delivery.notification_type,
        'subject': delivery.subject,
        'status': delivery.status,
        'error_message': delivery.error_message,
        'created_at': delivery.created_at,
        'sent_at': delivery.sent_at,
    }


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_announcement(request):
    require_school_admin(request.user)
    serializer = SchoolAnnouncementCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    values = serializer.validated_data
    require_school_admin(request.user, values['school'])
    recipients = announcement_recipients(values['school'], values['audience'])
    if not recipients:
        return Response(
            {'detail': 'No student or teacher email addresses were found for this audience.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    announcement = SchoolAnnouncement.objects.create(
        **values,
        created_by=request.user,
    )
    deliveries = send_announcement(announcement, recipients)
    counts = {
        delivery_status: sum(
            delivery.status == delivery_status for delivery in deliveries
        )
        for delivery_status in EmailDelivery.Status.values
    }
    return Response(
        {
            'id': announcement.pk,
            'school': announcement.school_id,
            'subject': announcement.subject,
            'audience': announcement.audience,
            'created_at': announcement.created_at,
            'recipient_count': len(deliveries),
            'delivery_counts': counts,
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def email_delivery_status(request):
    require_school_admin(request.user)
    deliveries = restrict_school_queryset(
        EmailDelivery.objects.select_related(
            'school', 'announcement', 'report_card'
        ),
        request.user,
        request.query_params.get('school'),
    )
    school_id = request.query_params.get('school')
    if school_id:
        school = get_object_or_404(School, pk=school_id)
        require_school_access(request.user, school)

    counts = deliveries.aggregate(
        sent=Count('pk', filter=Q(status=EmailDelivery.Status.SENT)),
        failed=Count('pk', filter=Q(status=EmailDelivery.Status.FAILED)),
        pending=Count('pk', filter=Q(status=EmailDelivery.Status.PENDING)),
        skipped=Count('pk', filter=Q(status=EmailDelivery.Status.SKIPPED)),
    )
    recent = deliveries.order_by('-created_at')[:12]
    return Response({
        'counts': counts,
        'recent': [delivery_data(delivery) for delivery in recent],
    })
