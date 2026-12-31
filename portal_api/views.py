from django.contrib.auth import get_user_model, logout
from django.contrib.auth.tokens import default_token_generator
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.utils.encoding import force_bytes
from urllib.parse import urlencode
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.serializers import AuthTokenSerializer
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from academics.models import (
    AcademicSession,
    ClassRoom,
    StudentEnrollment,
    Subject,
    Term,
    TeacherAssignment,
)
from schools.models import School
from schools.models import SchoolApplication
from schools.access import (
    require_school_access,
    restrict_school_queryset,
)
from students.models import Student
from teachers.models import Teacher
from .onboarding import prepare_invitation
from .serializers import (
    AccountActivationSerializer,
    AcademicSessionSerializer,
    ClassRoomSerializer,
    RoleLoginSerializer,
    SchoolApplicationCreateSerializer,
    SchoolApplicationRejectSerializer,
    SchoolApplicationSerializer,
    SchoolLogoUploadSerializer,
    SchoolSerializer,
    StudentOnboardingSerializer,
    StudentSummarySerializer,
    SubjectSerializer,
    TermManagementSerializer,
    TermSummarySerializer,
    TeacherOnboardingSerializer,
    TeacherAssignmentSerializer,
    TeacherSummarySerializer,
)


def require_staff(user):
    if not user.is_staff:
        raise PermissionDenied('A school administrator account is required.')


def requested_school(queryset, request, school_lookup='school_id'):
    school_id = request.query_params.get('school') or request.data.get('school')
    return restrict_school_queryset(
        queryset,
        request.user,
        school_id,
        school_lookup=school_lookup,
    )


def require_platform_admin(user):
    if not user.is_superuser:
        raise PermissionDenied('A KIVO Platform Admin account is required.')


def school_admin_activation_url(user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    query = urlencode({'uid': uid, 'token': token})
    return f'/activate-account?{query}'


@api_view(['POST'])
@permission_classes([AllowAny])
def login_token(request):
    if request.data.get('role'):
        serializer = RoleLoginSerializer(
            data=request.data,
            context={'request': request},
        )
    else:
        serializer = AuthTokenSerializer(
            data=request.data,
            context={'request': request},
        )
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data['user']
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def schools(request):
    queryset = requested_school(
        School.objects.all(),
        request,
        school_lookup='pk',
    )
    return Response(SchoolSerializer(queryset.order_by('name'), many=True).data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def update_school_logo(request, school_id):
    require_staff(request.user)
    school = get_object_or_404(
        restrict_school_queryset(
            School.objects.all(),
            request.user,
            school_lookup='pk',
        ),
        pk=school_id,
    )
    serializer = SchoolLogoUploadSerializer(
        school,
        data=request.data,
        partial=True,
    )
    serializer.is_valid(raise_exception=True)
    school = serializer.save()
    return Response(SchoolSerializer(school).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def public_schools(request):
    schools = School.objects.filter(is_approved=True).order_by('name').values('id', 'name')
    return Response(list(schools))


@api_view(['POST'])
@permission_classes([AllowAny])
def create_school_application(request):
    serializer = SchoolApplicationCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    application = serializer.save()
    return Response(
        SchoolApplicationSerializer(application).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def platform_school_applications(request):
    require_platform_admin(request.user)
    applications = SchoolApplication.objects.select_related(
        'school__admin_user', 'reviewed_by'
    )
    status_filter = request.query_params.get('status')
    if status_filter:
        if status_filter not in SchoolApplication.Status.values:
            return Response(
                {'detail': 'Status must be pending, approved, or rejected.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        applications = applications.filter(status=status_filter)
    return Response(
        SchoolApplicationSerializer(applications, many=True).data
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def approve_school_application(request, application_id):
    require_platform_admin(request.user)
    with transaction.atomic():
        application = get_object_or_404(
            SchoolApplication.objects.select_for_update(),
            pk=application_id,
        )
        if application.status != SchoolApplication.Status.PENDING:
            return Response(
                {'detail': 'Only pending applications can be approved.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        school = School.objects.create(
            name=application.school_name,
            logo=application.logo,
            school_type=application.school_type,
            state=application.state,
            lga=application.lga,
            address=application.address,
            email=application.email,
            phone_number=application.phone_number,
            admin_full_name=application.admin_full_name,
            admin_position=application.admin_position,
            admin_phone_number=application.admin_phone_number,
            is_approved=True,
        )
        username = f'kivo-school-admin-{school.pk}'
        user = get_user_model().objects.create_user(
            username=username,
            email=school.email,
            first_name=application.admin_full_name.split(' ', 1)[0],
            last_name=(
                application.admin_full_name.split(' ', 1)[1]
                if ' ' in application.admin_full_name
                else ''
            ),
            is_staff=True,
            is_active=False,
        )
        user.set_unusable_password()
        user.save(update_fields=('password',))
        school.admin_user = user
        school.save(update_fields=('admin_user',))

        application.school = school
        application.status = SchoolApplication.Status.APPROVED
        application.reviewed_by = request.user
        application.reviewed_at = timezone.now()
        application.rejection_reason = ''
        application.save()

    return Response({
        'application': SchoolApplicationSerializer(application).data,
        'username': user.get_username(),
        'activation_url': school_admin_activation_url(user),
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def reject_school_application(request, application_id):
    require_platform_admin(request.user)
    serializer = SchoolApplicationRejectSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    application = get_object_or_404(
        SchoolApplication,
        pk=application_id,
    )
    if application.status != SchoolApplication.Status.PENDING:
        return Response(
            {'detail': 'Only pending applications can be rejected.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    application.status = SchoolApplication.Status.REJECTED
    application.rejection_reason = serializer.validated_data['reason']
    application.reviewed_by = request.user
    application.reviewed_at = timezone.now()
    application.save()
    return Response(SchoolApplicationSerializer(application).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def school_admin_activation_link(request, application_id):
    require_platform_admin(request.user)
    application = get_object_or_404(
        SchoolApplication.objects.select_related('school__admin_user'),
        pk=application_id,
        status=SchoolApplication.Status.APPROVED,
    )
    if not application.school_id or not application.school.admin_user_id:
        return Response(
            {'detail': 'This approved application has no school administrator account.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    user = application.school.admin_user
    if user.is_active:
        return Response(
            {'detail': 'The school administrator account is already active.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return Response({
        'username': user.get_username(),
        'activation_url': school_admin_activation_url(user),
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def sessions(request):
    if request.method == 'POST':
        require_staff(request.user)
        serializer = AcademicSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        require_school_access(request.user, serializer.validated_data['school'])
        with transaction.atomic():
            if serializer.validated_data.get('is_active', False):
                AcademicSession.objects.filter(
                    school=serializer.validated_data['school'],
                    is_active=True,
                ).update(is_active=False)
            session = serializer.save()
        return Response(
            AcademicSessionSerializer(session).data,
            status=status.HTTP_201_CREATED,
        )

    queryset = requested_school(
        AcademicSession.objects.select_related('school').prefetch_related('terms'),
        request,
    )
    return Response(
        AcademicSessionSerializer(
            queryset.order_by('-start_date'), many=True
        ).data
    )


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def session_detail(request, session_id):
    require_staff(request.user)
    session = get_object_or_404(
        restrict_school_queryset(
            AcademicSession.objects.select_related('school').prefetch_related('terms'),
            request.user,
        ),
        pk=session_id,
    )
    if request.method == 'DELETE':
        session.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = AcademicSessionSerializer(
        session,
        data=request.data,
        partial=True,
    )
    serializer.is_valid(raise_exception=True)
    require_school_access(
        request.user,
        serializer.validated_data.get('school', session.school),
    )
    with transaction.atomic():
        if serializer.validated_data.get('is_active') is True:
            AcademicSession.objects.filter(
                school=session.school,
                is_active=True,
            ).exclude(pk=session.pk).update(is_active=False)
        session = serializer.save()
    return Response(AcademicSessionSerializer(session).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_session_term(request, session_id):
    require_staff(request.user)
    session = get_object_or_404(
        restrict_school_queryset(
            AcademicSession.objects.all(),
            request.user,
        ),
        pk=session_id,
    )
    serializer = TermManagementSerializer(
        data=request.data,
        context={'academic_session': session},
    )
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        if not session.terms.exists():
            serializer.validated_data['is_active'] = True
        if serializer.validated_data.get('is_active', False):
            session.terms.filter(is_active=True).update(is_active=False)
        term = serializer.save(academic_session=session)
    return Response(
        TermSummarySerializer(term).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def session_term_detail(request, session_id, term_id):
    require_staff(request.user)
    session = get_object_or_404(
        restrict_school_queryset(
            AcademicSession.objects.all(),
            request.user,
        ),
        pk=session_id,
    )
    term = get_object_or_404(Term, pk=term_id, academic_session=session)
    serializer = TermManagementSerializer(
        term,
        data=request.data,
        partial=True,
        context={'academic_session': session},
    )
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        if serializer.validated_data.get('is_active') is True:
            session.terms.filter(is_active=True).exclude(pk=term.pk).update(
                is_active=False
            )
        term = serializer.save()
    return Response(TermSummarySerializer(term).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def classes(request):
    queryset = ClassRoom.objects.select_related('school')
    if request.user.is_staff:
        school_id = request.query_params.get('school')
        queryset = restrict_school_queryset(queryset, request.user, school_id)
    elif teacher := Teacher.objects.filter(user=request.user).first():
        queryset = queryset.filter(
            teacher_assignments__teacher=teacher
        ).distinct()
    elif student := Student.objects.filter(user=request.user).first():
        queryset = queryset.filter(enrollments__student=student).distinct()
    else:
        raise PermissionDenied('This account is not linked to a school.')
    return Response(
        ClassRoomSerializer(queryset.order_by('name', 'section'), many=True).data
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_class(request):
    require_staff(request.user)
    serializer = ClassRoomSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    require_school_access(request.user, serializer.validated_data['school'])
    class_room = serializer.save()
    return Response(
        ClassRoomSerializer(class_room).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def class_detail(request, class_room_id):
    require_staff(request.user)
    class_room = get_object_or_404(
        restrict_school_queryset(ClassRoom.objects.all(), request.user),
        pk=class_room_id,
    )
    if request.method == 'GET':
        return Response(ClassRoomSerializer(class_room).data)
    if request.method == 'DELETE':
        class_room.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    serializer = ClassRoomSerializer(
        class_room,
        data=request.data,
        partial=request.method == 'PATCH',
    )
    serializer.is_valid(raise_exception=True)
    require_school_access(
        request.user,
        serializer.validated_data.get('school', class_room.school),
    )
    return Response(ClassRoomSerializer(serializer.save()).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def subjects(request):
    queryset = Subject.objects.select_related('school').prefetch_related('class_rooms')
    if request.user.is_staff:
        school_id = request.query_params.get('school')
        queryset = restrict_school_queryset(queryset, request.user, school_id)
    elif teacher := Teacher.objects.filter(user=request.user).first():
        queryset = queryset.filter(
            teacher_assignments__teacher=teacher
        ).distinct()
    elif student := Student.objects.filter(user=request.user).first():
        queryset = queryset.filter(class_rooms__enrollments__student=student).distinct()
    else:
        raise PermissionDenied('This account is not linked to a school.')
    return Response(SubjectSerializer(queryset.order_by('name'), many=True).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_subject(request):
    require_staff(request.user)
    serializer = SubjectSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    require_school_access(request.user, serializer.validated_data['school'])
    subject = serializer.save()
    return Response(SubjectSerializer(subject).data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def subject_detail(request, subject_id):
    require_staff(request.user)
    subject = get_object_or_404(
        restrict_school_queryset(
            Subject.objects.prefetch_related('class_rooms'),
            request.user,
        ),
        pk=subject_id,
    )
    if request.method == 'GET':
        return Response(SubjectSerializer(subject).data)
    if request.method == 'DELETE':
        subject.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
    serializer = SubjectSerializer(
        subject,
        data=request.data,
        partial=request.method == 'PATCH',
    )
    serializer.is_valid(raise_exception=True)
    require_school_access(
        request.user,
        serializer.validated_data.get('school', subject.school),
    )
    return Response(SubjectSerializer(serializer.save()).data)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def students(request):
    if request.method == 'POST':
        require_staff(request.user)
        serializer = StudentOnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        require_school_access(request.user, serializer.validated_data['school'])
        with transaction.atomic():
            student = serializer.save()
            invitation = prepare_invitation(student, 'student')
        result = StudentSummarySerializer(
            student,
            context={
                'academic_session_id': serializer.validated_data['academic_session'].pk
            },
        ).data
        result.update(invitation)
        return Response(result, status=status.HTTP_201_CREATED)

    queryset = Student.objects.select_related('school', 'user')
    if request.user.is_staff:
        school_id = request.query_params.get('school')
        queryset = restrict_school_queryset(queryset, request.user, school_id)
    elif teacher := Teacher.objects.filter(user=request.user).first():
        queryset = queryset.filter(
            enrollments__class_room__teacher_assignments__teacher=teacher
        ).distinct()
    elif student := Student.objects.filter(user=request.user).first():
        queryset = queryset.filter(pk=student.pk)
    else:
        raise PermissionDenied('This account is not linked to a school.')

    class_room_id = request.query_params.get('class_room')
    session_id = request.query_params.get('academic_session')
    if class_room_id or session_id:
        queryset = queryset.filter(enrollments__isnull=False)
        if class_room_id:
            queryset = queryset.filter(enrollments__class_room_id=class_room_id)
        if session_id:
            queryset = queryset.filter(enrollments__academic_session_id=session_id)
        queryset = queryset.distinct()
    return Response(
        StudentSummarySerializer(
            queryset.order_by('last_name', 'first_name'),
            many=True,
            context={'academic_session_id': session_id},
        ).data
    )


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def student_detail(request, student_id):
    require_staff(request.user)
    student = get_object_or_404(
        restrict_school_queryset(
            Student.objects.select_related('school', 'user'),
            request.user,
        ),
        pk=student_id,
    )
    serializer = StudentOnboardingSerializer(
        student,
        data=request.data,
    )
    serializer.is_valid(raise_exception=True)
    require_school_access(request.user, student.school)
    with transaction.atomic():
        student = serializer.save()
    result = StudentSummarySerializer(
        student,
        context={
            'academic_session_id': serializer.validated_data['academic_session'].pk
        },
    ).data
    return Response(result)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def student_invitation(request, student_id):
    require_staff(request.user)
    student = get_object_or_404(
        restrict_school_queryset(
            Student.objects.select_related('user'),
            request.user,
        ),
        pk=student_id,
    )
    if (
        student.user_id
        and student.user.is_active
        and student.user.has_usable_password()
    ):
        return Response(
            {'detail': 'This student account is already active.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    with transaction.atomic():
        invitation = prepare_invitation(student, 'student')
    return Response(invitation)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def teachers(request):
    require_staff(request.user)
    if request.method == 'POST':
        serializer = TeacherOnboardingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        require_school_access(request.user, serializer.validated_data['school'])
        with transaction.atomic():
            teacher = serializer.save()
            invitation = prepare_invitation(teacher, 'teacher')
        result = TeacherSummarySerializer(
            teacher,
            context={
                'academic_session_id': serializer.validated_data['academic_session'].pk
            },
        ).data
        result.update(invitation)
        return Response(result, status=status.HTTP_201_CREATED)

    queryset = requested_school(
        Teacher.objects.select_related('school', 'user').prefetch_related(
            'assignments__class_room',
            'assignments__subject',
        ),
        request,
    )
    session_id = request.query_params.get('academic_session')
    return Response(
        TeacherSummarySerializer(
            queryset.order_by('last_name', 'first_name'),
            many=True,
            context={'academic_session_id': session_id},
        ).data
    )


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def teacher_detail(request, teacher_id):
    require_staff(request.user)
    teacher = get_object_or_404(
        restrict_school_queryset(
            Teacher.objects.select_related('school', 'user'),
            request.user,
        ),
        pk=teacher_id,
    )
    serializer = TeacherOnboardingSerializer(
        teacher,
        data=request.data,
    )
    serializer.is_valid(raise_exception=True)
    require_school_access(
        request.user,
        serializer.validated_data.get('school', teacher.school),
    )
    with transaction.atomic():
        teacher = serializer.save()
    result = TeacherSummarySerializer(
        teacher,
        context={
            'academic_session_id': serializer.validated_data['academic_session'].pk
        },
    ).data
    return Response(result)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def teacher_invitation(request, teacher_id):
    require_staff(request.user)
    teacher = get_object_or_404(
        restrict_school_queryset(
            Teacher.objects.select_related('user'),
            request.user,
        ),
        pk=teacher_id,
    )
    if (
        teacher.user_id
        and teacher.user.is_active
        and teacher.user.has_usable_password()
    ):
        return Response(
            {'detail': 'This teacher account is already active.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    with transaction.atomic():
        invitation = prepare_invitation(teacher, 'teacher')
    return Response(invitation)


@api_view(['POST'])
@permission_classes([AllowAny])
def activate_account(request):
    serializer = AccountActivationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        user_id = force_str(urlsafe_base64_decode(serializer.validated_data['uid']))
    except (TypeError, ValueError, OverflowError, UnicodeDecodeError):
        return Response(
            {'detail': 'This activation link is invalid or expired.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    user = get_user_model().objects.filter(
        pk=user_id,
        is_active=False,
    ).first()
    token = serializer.validated_data['token']
    if user is None or not default_token_generator.check_token(user, token):
        return Response(
            {'detail': 'This activation link is invalid or expired.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        validate_password(serializer.validated_data['password'], user)
    except DjangoValidationError as error:
        raise ValidationError({'password': error.messages}) from error

    user.set_password(serializer.validated_data['password'])
    user.is_active = True
    user.save(update_fields=('password', 'is_active'))
    result = {
        'username': user.get_username(),
        'active': user.is_active,
    }
    student = Student.objects.select_related('school').filter(user=user).first()
    teacher = Teacher.objects.select_related('school').filter(user=user).first()
    managed_school = School.objects.filter(admin_user=user).first()
    if student:
        result.update({
            'role': 'student',
            'school_name': student.school.name,
            'login_identifier': student.admission_number,
        })
    elif teacher:
        result.update({
            'role': 'teacher',
            'school_name': teacher.school.name,
            'login_identifier': teacher.employee_number,
        })
    elif managed_school:
        result.update({
            'role': 'school_admin',
            'school_name': managed_school.name,
        })
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teacher_me(request):
    teacher = Teacher.objects.filter(user=request.user).first()
    if teacher is None:
        raise PermissionDenied('This account is not linked to a teacher.')
    return Response(TeacherSummarySerializer(teacher).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def teacher_assignments(request):
    teacher = Teacher.objects.filter(user=request.user).first()
    if teacher is None:
        raise PermissionDenied('This account is not linked to a teacher.')
    queryset = TeacherAssignment.objects.filter(
        teacher=teacher
    ).select_related('class_room', 'subject', 'academic_session')
    session_id = request.query_params.get('academic_session')
    if session_id:
        queryset = queryset.filter(academic_session_id=session_id)
    return Response(TeacherAssignmentSerializer(queryset, many=True).data)


@api_view(['GET'])
@permission_classes([AllowAny])
def current_user(request):
    if not request.user.is_authenticated:
        return Response({'authenticated': False})
    teacher = Teacher.objects.filter(user=request.user).first()
    student = Student.objects.filter(user=request.user).first()
    managed_school = School.objects.filter(admin_user=request.user).first()
    return Response({
        'authenticated': True,
        'username': request.user.get_username(),
        'is_staff': request.user.is_staff,
        'is_platform_admin': request.user.is_superuser,
        'school_id': managed_school.pk if managed_school else None,
        'teacher_id': teacher.pk if teacher else None,
        'student_id': student.pk if student else None,
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_user(request):
    Token.objects.filter(user=request.user).delete()
    logout(request)
    return Response(status=status.HTTP_204_NO_CONTENT)
