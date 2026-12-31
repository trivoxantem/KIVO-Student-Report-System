from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.db import transaction
from django.utils.text import slugify
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from academics.models import StudentEnrollment, TeacherAssignment
from results.models import SubjectResult
from results.serializers import SubjectResultReadSerializer
from students.models import Student
from teachers.models import Teacher
from notifications.services import notify_report_card_published
from schools.access import require_school_access, restrict_school_queryset
from .models import ReportCard
from .pdf import create_report_card_pdf
from .serializers import (
    ReportCardCommentSerializer,
    ReportCardPeriodSerializer,
    ReturnReportCardSerializer,
    SubmittedResultsQuerySerializer,
)
from .services import build_report_card, get_required_subject_gaps


def get_teacher_for_user(user):
    return Teacher.objects.filter(user=user).first()


def require_school_admin(user, school=None):
    if not user.is_staff:
        raise PermissionDenied('A school administrator account is required.')
    if school is not None:
        require_school_access(user, school)


def ensure_can_view_class(user, class_room, academic_session):
    if user.is_staff:
        require_school_access(user, class_room.school)
        return
    teacher = get_teacher_for_user(user)
    if teacher is None or not TeacherAssignment.objects.filter(
        teacher=teacher,
        class_room=class_room,
        academic_session=academic_session,
    ).exists():
        raise PermissionDenied(
            'You are not assigned to this class for the selected session.'
        )


def get_period_and_enrollment(request, student_id):
    period = ReportCardPeriodSerializer(data={
        'academic_session': request.query_params.get('academic_session'),
        'term': request.query_params.get('term'),
    })
    period.is_valid(raise_exception=True)
    student = get_object_or_404(Student, pk=student_id)
    enrollment = get_object_or_404(
        StudentEnrollment.objects.select_related('class_room'),
        student=student,
        academic_session=period.validated_data['academic_session'],
    )
    return student, enrollment, period.validated_data


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def student_preview(request, student_id):
    student, enrollment, period = get_period_and_enrollment(request, student_id)
    session = period['academic_session']
    ensure_can_view_class(request.user, enrollment.class_room, session)
    return Response(build_report_card(student, session, period['term']))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def report_cards_by_period(request):
    query = ReportCardPeriodSerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    session = query.validated_data['academic_session']
    term = query.validated_data['term']
    enrollments = StudentEnrollment.objects.filter(
        academic_session=session
    ).select_related('student', 'class_room')
    class_room = query.validated_data.get('class_room')
    if class_room is not None:
        enrollments = enrollments.filter(class_room=class_room)
        ensure_can_view_class(request.user, class_room, session)
    elif not request.user.is_staff:
        teacher = get_teacher_for_user(request.user)
        if teacher is None:
            raise PermissionDenied(
                'A teacher assignment or staff account is required.'
            )
        class_ids = TeacherAssignment.objects.filter(
            teacher=teacher,
            academic_session=session,
        ).values_list('class_room_id', flat=True)
        enrollments = enrollments.filter(class_room_id__in=class_ids)
    else:
        enrollments = restrict_school_queryset(
            enrollments,
            request.user,
            school_lookup='student__school_id',
        )

    return Response([
        build_report_card(enrollment.student, session, term)
        for enrollment in enrollments
    ])


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def submitted_results(request):
    require_school_admin(request.user)
    query = SubmittedResultsQuerySerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    values = query.validated_data
    require_school_admin(request.user, values['academic_session'].school)
    results = SubjectResult.objects.filter(
        academic_session=values['academic_session'],
        term=values['term'],
        status=SubjectResult.Status.SUBMITTED,
    )
    if 'class_room' in values:
        results = results.filter(class_room=values['class_room'])
    if 'subject' in values:
        if values['subject'].school_id != values['academic_session'].school_id:
            return Response(
                {'detail': 'Subject and session must belong to the same school.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        results = results.filter(subject=values['subject'])
    results = results.select_related(
        'student', 'subject', 'class_room', 'academic_session', 'term', 'teacher'
    )
    return Response(SubjectResultReadSerializer(results, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def missing_subject_scores(request):
    require_school_admin(request.user)
    query = ReportCardPeriodSerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    values = query.validated_data
    require_school_admin(request.user, values['academic_session'].school)
    enrollments = StudentEnrollment.objects.filter(
        academic_session=values['academic_session']
    ).select_related('student', 'class_room')
    if 'class_room' in values:
        enrollments = enrollments.filter(class_room=values['class_room'])

    gaps = []
    for enrollment in enrollments:
        missing, unapproved = get_required_subject_gaps(
            enrollment.student,
            values['academic_session'],
            values['term'],
        )
        if missing or unapproved:
            gaps.append({
                'student': {
                    'id': enrollment.student_id,
                    'name': (
                        f'{enrollment.student.first_name} '
                        f'{enrollment.student.last_name}'
                    ),
                    'admission_number': enrollment.student.admission_number,
                },
                'class_room': {
                    'id': enrollment.class_room_id,
                    'name': str(enrollment.class_room),
                },
                'missing_required_subjects': missing,
                'unapproved_required_subjects': unapproved,
            })
    return Response(gaps)


@api_view(['PATCH', 'PUT'])
@permission_classes([IsAuthenticated])
def save_comments(request, student_id):
    serializer = ReportCardCommentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    values = serializer.validated_data
    student = get_object_or_404(Student, pk=student_id)
    enrollment = get_object_or_404(
        StudentEnrollment.objects.select_related('class_room'),
        student=student,
        academic_session=values['academic_session'],
    )

    teacher_comment_provided = 'form_teacher_comment' in values
    principal_comment_provided = 'principal_comment' in values
    if not request.user.is_staff:
        if principal_comment_provided:
            raise PermissionDenied(
                'Only staff accounts can save a principal comment.'
            )
        teacher = get_teacher_for_user(request.user)
        if not teacher or not TeacherAssignment.objects.filter(
            teacher=teacher,
            class_room=enrollment.class_room,
            academic_session=values['academic_session'],
        ).exists():
            raise PermissionDenied(
                "You are not assigned to this student's class for the selected session."
            )
    else:
        require_school_access(request.user, student.school)

    report_card, _ = ReportCard.objects.get_or_create(
        student=student,
        academic_session=values['academic_session'],
        term=values['term'],
    )
    if teacher_comment_provided:
        report_card.form_teacher_comment = values['form_teacher_comment']
    if principal_comment_provided:
        report_card.principal_comment = values['principal_comment']
    report_card.save()
    return Response(
        build_report_card(student, values['academic_session'], values['term'])
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_published_report(request):
    student = Student.objects.filter(user=request.user).first()
    if student is None:
        raise PermissionDenied('This account is not linked to a student.')
    session_id = request.query_params.get('academic_session')
    term_id = request.query_params.get('term')
    if bool(session_id) != bool(term_id):
        return Response(
            {'detail': 'Provide both academic_session and term, or neither.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if session_id:
        query = ReportCardPeriodSerializer(data={
            'academic_session': session_id,
            'term': term_id,
        })
        query.is_valid(raise_exception=True)
        values = query.validated_data
        get_object_or_404(
            ReportCard,
            student=student,
            academic_session=values['academic_session'],
            term=values['term'],
            status=ReportCard.Status.PUBLISHED,
        )
        return Response(
            build_report_card(student, values['academic_session'], values['term'])
        )

    cards = ReportCard.objects.filter(
        student=student,
        status=ReportCard.Status.PUBLISHED,
    ).select_related('academic_session', 'term')
    return Response([
        build_report_card(student, card.academic_session, card.term)
        for card in cards
    ])


def _published_report_pdf(report_card):
    report = build_report_card(
        report_card.student,
        report_card.academic_session,
        report_card.term,
    )
    pdf = create_report_card_pdf(report, report_card.student.school.logo)
    filename = slugify(
        f'KIVO-{report_card.student.admission_number}-'
        f'{report_card.academic_session.name}-{report_card.term.name}'
    ) or 'kivo-report-card'
    return FileResponse(
        pdf,
        as_attachment=True,
        filename=f'{filename}.pdf',
        content_type='application/pdf',
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_published_report_pdf(request):
    student = Student.objects.filter(user=request.user).first()
    if student is None:
        raise PermissionDenied('This account is not linked to a student.')

    session_id = request.query_params.get('academic_session')
    term_id = request.query_params.get('term')
    if bool(session_id) != bool(term_id):
        return Response(
            {'detail': 'Provide both academic_session and term, or neither.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    reports = ReportCard.objects.filter(
        student=student,
        status=ReportCard.Status.PUBLISHED,
    ).select_related('academic_session', 'term', 'student__school')
    if session_id:
        query = ReportCardPeriodSerializer(data={
            'academic_session': session_id,
            'term': term_id,
        })
        query.is_valid(raise_exception=True)
        values = query.validated_data
        report_card = get_object_or_404(
            reports,
            academic_session=values['academic_session'],
            term=values['term'],
        )
    else:
        report_card = reports.order_by(
            '-academic_session__start_date',
            '-term__start_date',
        ).first()
        if report_card is None:
            raise Http404('No published report card is available.')
    return _published_report_pdf(report_card)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def published_report_pdf(request, student_id):
    student, enrollment, period = get_period_and_enrollment(request, student_id)
    ensure_can_view_class(
        request.user,
        enrollment.class_room,
        period['academic_session'],
    )
    report_card = get_object_or_404(
        ReportCard.objects.select_related(
            'academic_session',
            'term',
            'student__school',
        ),
        student=student,
        academic_session=period['academic_session'],
        term=period['term'],
        status=ReportCard.Status.PUBLISHED,
    )
    return _published_report_pdf(report_card)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def approve_report_card(request, student_id):
    require_school_admin(request.user)
    query = ReportCardPeriodSerializer(data=request.data)
    query.is_valid(raise_exception=True)
    values = query.validated_data
    require_school_admin(request.user, values['academic_session'].school)
    report_card = get_object_or_404(
        ReportCard,
        student_id=student_id,
        academic_session=values['academic_session'],
        term=values['term'],
    )
    if report_card.status != ReportCard.Status.SUBMITTED:
        return Response(
            {'detail': 'Only submitted report cards can be approved.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    missing, unapproved = get_required_subject_gaps(
        report_card.student, report_card.academic_session, report_card.term
    )
    if missing:
        return Response(
            {
                'detail': 'All required subject results must be complete before approval.',
                'missing_required_subjects': missing,
                'unapproved_required_subjects': unapproved,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        SubjectResult.objects.filter(
            student=report_card.student,
            academic_session=report_card.academic_session,
            term=report_card.term,
            status=SubjectResult.Status.SUBMITTED,
        ).update(status=SubjectResult.Status.APPROVED)
        report_card.status = ReportCard.Status.APPROVED
        report_card.approved_by = request.user
        report_card.approved_at = timezone.now()
        report_card.published_by = None
        report_card.published_at = None
        report_card.return_comment = ''
        report_card.save()
    return Response(
        build_report_card(
            report_card.student,
            report_card.academic_session,
            report_card.term,
        )
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def publish_report_card(request, student_id):
    require_school_admin(request.user)
    query = ReportCardPeriodSerializer(data=request.data)
    query.is_valid(raise_exception=True)
    values = query.validated_data
    require_school_admin(request.user, values['academic_session'].school)
    report_card = get_object_or_404(
        ReportCard,
        student_id=student_id,
        academic_session=values['academic_session'],
        term=values['term'],
    )
    if report_card.status != ReportCard.Status.APPROVED:
        return Response(
            {'detail': 'Only approved report cards can be published.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    _, unapproved = get_required_subject_gaps(
        report_card.student, report_card.academic_session, report_card.term
    )
    if unapproved:
        return Response(
            {
                'detail': 'All required subject results must be complete and approved.',
                'unapproved_required_subjects': unapproved,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    report_card.status = ReportCard.Status.PUBLISHED
    report_card.published_by = request.user
    report_card.published_at = timezone.now()
    report_card.save()
    notify_report_card_published(report_card)
    return Response(
        build_report_card(
            report_card.student,
            report_card.academic_session,
            report_card.term,
        )
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def return_report_card(request, student_id):
    require_school_admin(request.user)
    serializer = ReturnReportCardSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    values = serializer.validated_data
    require_school_admin(request.user, values['academic_session'].school)
    report_card = get_object_or_404(
        ReportCard,
        student_id=student_id,
        academic_session=values['academic_session'],
        term=values['term'],
    )
    if report_card.status not in (
        ReportCard.Status.SUBMITTED,
        ReportCard.Status.APPROVED,
        ReportCard.Status.PUBLISHED,
    ):
        return Response(
            {'detail': 'Only submitted, approved, or published reports can be returned.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    SubjectResult.objects.filter(
        student=report_card.student,
        academic_session=report_card.academic_session,
        term=report_card.term,
        status__in=(
            SubjectResult.Status.SUBMITTED,
            SubjectResult.Status.APPROVED,
        ),
    ).update(status=SubjectResult.Status.DRAFT)
    report_card.status = ReportCard.Status.DRAFT
    report_card.approved_by = None
    report_card.approved_at = None
    report_card.published_by = None
    report_card.published_at = None
    report_card.return_comment = values['reason']
    report_card.save()
    return Response(
        build_report_card(
            report_card.student,
            report_card.academic_session,
            report_card.term,
        )
    )
