from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from academics.models import ClassRoom, StudentEnrollment, TeacherAssignment
from reportcards.models import ReportCard
from teachers.models import Teacher
from .models import SubjectResult
from .serializers import (
    ClassStudentQuerySerializer,
    DraftBatchSerializer,
    EnrolledStudentSerializer,
    ResultScopeSerializer,
    SubjectResultReadSerializer,
    SubmitBatchSerializer,
)


def get_assigned_teacher(user, class_room, subject, academic_session):
    teacher = Teacher.objects.filter(user=user).first()
    if teacher is None or not TeacherAssignment.objects.filter(
        teacher=teacher,
        class_room=class_room,
        subject=subject,
        academic_session=academic_session,
    ).exists():
        raise PermissionDenied(
            'You are not assigned to this class and subject for this session.'
        )
    return teacher


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def class_students(request, class_room_id):
    class_room = get_object_or_404(ClassRoom, pk=class_room_id)
    query = ClassStudentQuerySerializer(data={
        'subject': request.query_params.get('subject'),
        'academic_session': request.query_params.get('academic_session'),
    })
    query.is_valid(raise_exception=True)
    subject = query.validated_data['subject']
    session = query.validated_data['academic_session']
    if class_room.school_id != subject.school_id or (
        class_room.school_id != session.school_id
    ):
        return Response(
            {'detail': 'Class, subject, and session must belong to the same school.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    get_assigned_teacher(request.user, class_room, subject, session)
    enrollments = StudentEnrollment.objects.filter(
        class_room=class_room, academic_session=session
    ).select_related('student')
    return Response(
        EnrolledStudentSerializer(
            [enrollment.student for enrollment in enrollments], many=True
        ).data
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def existing_scores(request):
    query = ResultScopeSerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    scope = query.validated_data
    get_assigned_teacher(
        request.user,
        scope['class_room'],
        scope['subject'],
        scope['academic_session'],
    )
    results = SubjectResult.objects.filter(**scope).select_related(
        'student', 'subject', 'class_room', 'academic_session', 'term', 'teacher'
    )
    return Response(SubjectResultReadSerializer(results, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teacher_results(request):
    teacher = Teacher.objects.filter(user=request.user).first()
    if teacher is None:
        raise PermissionDenied('This account is not linked to a teacher.')
    results = SubjectResult.objects.filter(teacher=teacher).select_related(
        'student', 'subject', 'class_room', 'academic_session', 'term', 'teacher'
    )
    session_id = request.query_params.get('academic_session')
    term_id = request.query_params.get('term')
    if session_id:
        results = results.filter(academic_session_id=session_id)
    if term_id:
        results = results.filter(term_id=term_id)
    return Response(SubjectResultReadSerializer(results, many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_drafts(request):
    serializer = DraftBatchSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    scope = serializer.validated_data
    teacher = get_assigned_teacher(
        request.user,
        scope['class_room'],
        scope['subject'],
        scope['academic_session'],
    )
    serializer.context['teacher'] = teacher
    results = serializer.save()
    return Response(
        SubjectResultReadSerializer(results, many=True).data,
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_results(request):
    serializer = SubmitBatchSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    scope = serializer.validated_data
    get_assigned_teacher(
        request.user,
        scope['class_room'],
        scope['subject'],
        scope['academic_session'],
    )
    with transaction.atomic():
        results = serializer.save()
        for result in results:
            if result.status != SubjectResult.Status.SUBMITTED:
                continue
            report_card, created = ReportCard.objects.get_or_create(
                student=result.student,
                academic_session=result.academic_session,
                term=result.term,
                defaults={'status': ReportCard.Status.SUBMITTED},
            )
            if not created and report_card.status in (
                ReportCard.Status.DRAFT,
                ReportCard.Status.APPROVED,
                ReportCard.Status.PUBLISHED,
            ):
                report_card.status = ReportCard.Status.SUBMITTED
                report_card.approved_by = None
                report_card.approved_at = None
                report_card.published_by = None
                report_card.published_at = None
                report_card.save()
    return Response(
        SubjectResultReadSerializer(results, many=True).data,
        status=status.HTTP_200_OK,
    )
