from django.contrib.auth import authenticate
from rest_framework import serializers

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    TeacherAssignment,
    Term,
)
from schools.models import School, SchoolApplication
from students.models import Student
from teachers.models import Teacher


class RoleLoginSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=('student', 'teacher'))
    school = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.filter(is_approved=True)
    )
    identifier = serializers.CharField(max_length=50)
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        style={'input_type': 'password'},
    )

    def validate(self, attrs):
        profile_model = (
            Student if attrs['role'] == 'student' else Teacher
        )
        identifier_field = (
            'admission_number'
            if attrs['role'] == 'student'
            else 'employee_number'
        )
        profile = profile_model.objects.select_related('user').filter(
            school=attrs['school'],
            **{identifier_field: attrs['identifier']},
        ).first()
        user = profile.user if profile and profile.user_id else None
        if user is not None:
            user = authenticate(
                request=self.context.get('request'),
                username=user.get_username(),
                password=attrs['password'],
            )
        if user is None:
            raise serializers.ValidationError(
                'Unable to sign in with the selected school and credentials.'
            )
        return {'user': user}


class SchoolSerializer(serializers.ModelSerializer):
    class Meta:
        model = School
        fields = (
            'id',
            'name',
            'logo',
            'school_type',
            'state',
            'lga',
            'address',
            'email',
            'phone_number',
        )


class SchoolLogoUploadSerializer(serializers.ModelSerializer):
    logo = serializers.ImageField()

    class Meta:
        model = School
        fields = ('logo',)


class SchoolApplicationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SchoolApplication
        fields = (
            'school_name',
            'logo',
            'school_type',
            'state',
            'lga',
            'address',
            'phone_number',
            'email',
            'admin_full_name',
            'admin_position',
            'admin_phone_number',
        )


class SchoolApplicationSerializer(serializers.ModelSerializer):
    reviewed_by_name = serializers.CharField(
        source='reviewed_by.get_username',
        read_only=True,
        allow_null=True,
    )
    school_admin_active = serializers.SerializerMethodField()

    def get_school_admin_active(self, application):
        if not application.school_id or not application.school.admin_user_id:
            return None
        return application.school.admin_user.is_active

    class Meta:
        model = SchoolApplication
        fields = (
            'id',
            'school_name',
            'logo',
            'school_type',
            'state',
            'lga',
            'address',
            'phone_number',
            'email',
            'admin_full_name',
            'admin_position',
            'admin_phone_number',
            'status',
            'rejection_reason',
            'school',
            'school_admin_active',
            'reviewed_by_name',
            'reviewed_at',
            'created_at',
        )
        read_only_fields = fields


class SchoolApplicationRejectSerializer(serializers.Serializer):
    reason = serializers.CharField()

    def validate_reason(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError('A rejection reason is required.')
        return value


class TermSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Term
        fields = ('id', 'name', 'start_date', 'end_date', 'is_active')


class TermManagementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Term
        fields = ('id', 'name', 'start_date', 'end_date', 'is_active')
        read_only_fields = ('id',)

    def validate(self, attrs):
        session = self.context['academic_session']
        start_date = attrs.get(
            'start_date',
            getattr(self.instance, 'start_date', None),
        )
        end_date = attrs.get(
            'end_date',
            getattr(self.instance, 'end_date', None),
        )
        name = attrs.get('name', getattr(self.instance, 'name', None))
        if start_date and end_date and start_date > end_date:
            raise serializers.ValidationError({
                'end_date': 'End date must be on or after the start date.'
            })
        if (
            start_date and end_date
            and (
                start_date < session.start_date
                or end_date > session.end_date
            )
        ):
            raise serializers.ValidationError(
                'Term dates must fall within the academic session.'
            )

        terms = Term.objects.filter(academic_session=session)
        if self.instance:
            terms = terms.exclude(pk=self.instance.pk)
        if name and terms.filter(name=name).exists():
            raise serializers.ValidationError({
                'name': 'A term with this name already exists in this session.'
            })
        if start_date and end_date and terms.filter(
            start_date__lte=end_date,
            end_date__gte=start_date,
        ).exists():
            raise serializers.ValidationError({
                'start_date': 'Term dates cannot overlap another term.'
            })
        return attrs


class AcademicSessionSerializer(serializers.ModelSerializer):
    terms = TermSummarySerializer(many=True, read_only=True)
    school_name = serializers.CharField(source='school.name', read_only=True)
    is_current = serializers.BooleanField(source='is_active', read_only=True)

    class Meta:
        model = AcademicSession
        fields = (
            'id',
            'school',
            'school_name',
            'name',
            'start_date',
            'end_date',
            'is_active',
            'is_current',
            'terms',
        )

    def validate(self, attrs):
        start_date = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start_date and end_date and start_date >= end_date:
            raise serializers.ValidationError({
                'end_date': 'End date must be later than the start date.'
            })
        return attrs


class ClassRoomSerializer(serializers.ModelSerializer):
    student_count = serializers.SerializerMethodField()

    class Meta:
        model = ClassRoom
        fields = ('id', 'school', 'name', 'section', 'student_count')

    def get_student_count(self, class_room):
        return class_room.enrollments.values('student_id').distinct().count()


class SubjectSerializer(serializers.ModelSerializer):
    classes = serializers.PrimaryKeyRelatedField(
        source='class_rooms',
        queryset=ClassRoom.objects.all(),
        many=True,
        required=False,
        write_only=True,
    )
    class_rooms = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ('id', 'school', 'name', 'subject_code', 'classes', 'class_rooms')

    def get_class_rooms(self, subject):
        return [
            {
                'id': class_room.pk,
                'name': class_room.name,
                'section': class_room.section,
            }
            for class_room in subject.class_rooms.all()
        ]

    def validate(self, attrs):
        school = attrs.get('school', getattr(self.instance, 'school', None))
        class_rooms = attrs.get(
            'class_rooms',
            self.instance.class_rooms.all() if self.instance else [],
        )
        if school and any(class_room.school_id != school.pk for class_room in class_rooms):
            raise serializers.ValidationError(
                {'classes': 'All classes must belong to the subject school.'}
            )
        return attrs


class StudentSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    admission_no = serializers.CharField(source='admission_number', read_only=True)
    class_name = serializers.SerializerMethodField()
    class_room_id = serializers.SerializerMethodField()
    account_status = serializers.SerializerMethodField()

    class Meta:
        model = Student
        fields = (
            'id',
            'school',
            'first_name',
            'middle_name',
            'last_name',
            'full_name',
            'admission_number',
            'admission_no',
            'gender',
            'guardian_phone',
            'email',
            'date_of_birth',
            'class_name',
            'class_room_id',
            'account_status',
        )

    def get_account_status(self, student):
        return (
            'Active'
            if (
                student.user_id
                and student.user.is_active
                and student.user.has_usable_password()
            )
            else 'Invitation pending'
        )

    def get_full_name(self, student):
        return ' '.join(
            part for part in (
                student.first_name,
                student.middle_name,
                student.last_name,
            ) if part
        )

    def get_class_name(self, student):
        enrollment = self.get_enrollment(student)
        return str(enrollment.class_room) if enrollment else ''

    def get_class_room_id(self, student):
        enrollment = self.get_enrollment(student)
        return enrollment.class_room_id if enrollment else None

    def get_enrollment(self, student):
        session_id = self.context.get('academic_session_id')
        cache = getattr(student, '_summary_enrollments', {})
        cache_key = str(session_id) if session_id else ''
        if cache_key in cache:
            return cache[cache_key]
        enrollments = student.enrollments.select_related('class_room')
        if session_id:
            enrollments = enrollments.filter(academic_session_id=session_id)
        enrollment = enrollments.order_by('-academic_session__start_date').first()
        cache[cache_key] = enrollment
        student._summary_enrollments = cache
        return enrollment


class TeacherSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    account_status = serializers.SerializerMethodField()
    assigned_classes = serializers.SerializerMethodField()
    assigned_subjects = serializers.SerializerMethodField()
    assigned_class_ids = serializers.SerializerMethodField()
    assigned_subject_ids = serializers.SerializerMethodField()

    class Meta:
        model = Teacher
        fields = (
            'id',
            'school',
            'user',
            'first_name',
            'last_name',
            'full_name',
            'email',
            'phone_number',
            'employee_number',
            'account_status',
            'assigned_classes',
            'assigned_subjects',
            'assigned_class_ids',
            'assigned_subject_ids',
        )

    def get_full_name(self, teacher):
        return f'{teacher.first_name} {teacher.last_name}'

    def get_account_status(self, teacher):
        return (
            'Active'
            if (
                teacher.user_id
                and teacher.user.is_active
                and teacher.user.has_usable_password()
            )
            else 'Invitation pending'
        )

    def get_assignments(self, teacher):
        cache = getattr(teacher, '_summary_assignments', {})
        session_id = self.context.get('academic_session_id')
        cache_key = str(session_id) if session_id else ''
        if cache_key in cache:
            return cache[cache_key]
        assignments = teacher.assignments.select_related(
            'class_room',
            'subject',
        )
        if session_id:
            assignments = assignments.filter(academic_session_id=session_id)
        result = list(assignments)
        cache[cache_key] = result
        teacher._summary_assignments = cache
        return result

    def get_assigned_classes(self, teacher):
        return sorted({
            str(assignment.class_room)
            for assignment in self.get_assignments(teacher)
        })

    def get_assigned_subjects(self, teacher):
        return sorted({
            assignment.subject.name
            for assignment in self.get_assignments(teacher)
        })

    def get_assigned_class_ids(self, teacher):
        return sorted({
            assignment.class_room_id
            for assignment in self.get_assignments(teacher)
        })

    def get_assigned_subject_ids(self, teacher):
        return sorted({
            assignment.subject_id
            for assignment in self.get_assignments(teacher)
        })


class StudentOnboardingSerializer(serializers.Serializer):
    school = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.all(),
        required=False,
    )
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all(),
    )
    class_room = serializers.PrimaryKeyRelatedField(
        queryset=ClassRoom.objects.all(),
    )
    first_name = serializers.CharField(max_length=150)
    middle_name = serializers.CharField(max_length=150, allow_blank=True, required=False)
    last_name = serializers.CharField(max_length=150)
    admission_number = serializers.CharField(max_length=50)
    gender = serializers.ChoiceField(choices=('Female', 'Male', 'Other'))
    guardian_phone = serializers.CharField(max_length=30, allow_blank=True, required=False)
    email = serializers.EmailField(required=False, allow_blank=True)

    def validate(self, attrs):
        school = attrs.get('school') or (
            self.instance.school if self.instance else None
        )
        classroom = attrs['class_room']
        session = attrs['academic_session']
        if school is None:
            raise serializers.ValidationError({'school': 'A school is required.'})
        if self.instance and school.pk != self.instance.school_id:
            raise serializers.ValidationError({
                'school': 'A registered student cannot be moved to another school here.'
            })
        if classroom.school_id != school.pk or session.school_id != school.pk:
            raise serializers.ValidationError(
                'The class, session, and student must belong to the same school.'
            )
        admission_number = attrs['admission_number']
        duplicate = Student.objects.filter(
            school=school,
            admission_number=admission_number,
        )
        if self.instance:
            duplicate = duplicate.exclude(pk=self.instance.pk)
        if duplicate.exists():
            raise serializers.ValidationError({
                'admission_number': 'This admission number is already in use at this school.'
            })
        attrs['school'] = school
        return attrs

    def create(self, validated_data):
        school = validated_data.pop('school')
        classroom = validated_data.pop('class_room')
        session = validated_data.pop('academic_session')
        student = Student.objects.create(
            school=school,
            date_of_birth=None,
            **validated_data,
        )
        StudentEnrollment.objects.create(
            student=student,
            class_room=classroom,
            academic_session=session,
        )
        return student

    def update(self, student, validated_data):
        classroom = validated_data.pop('class_room')
        session = validated_data.pop('academic_session')
        validated_data.pop('school', None)
        for field, value in validated_data.items():
            setattr(student, field, value)
        student.save()
        StudentEnrollment.objects.update_or_create(
            student=student,
            academic_session=session,
            defaults={'class_room': classroom},
        )
        if student.user_id:
            student.user.email = student.email
            student.user.first_name = student.first_name
            student.user.last_name = student.last_name
            student.user.save()
        return student

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance:
            self.fields['school'].required = False


class TeacherOnboardingSerializer(serializers.Serializer):
    school = serializers.PrimaryKeyRelatedField(
        queryset=School.objects.all(),
        required=False,
    )
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all(),
    )
    classes = serializers.PrimaryKeyRelatedField(
        queryset=ClassRoom.objects.all(),
        many=True,
    )
    subjects = serializers.PrimaryKeyRelatedField(
        queryset=Subject.objects.all(),
        many=True,
    )
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    employee_number = serializers.CharField(max_length=50)
    email = serializers.EmailField(required=False, allow_blank=True)
    phone_number = serializers.CharField(max_length=20)

    def validate(self, attrs):
        school = attrs.get('school') or (
            self.instance.school if self.instance else None
        )
        if school is None:
            raise serializers.ValidationError({'school': 'A school is required.'})
        if self.instance and school.pk != self.instance.school_id:
            raise serializers.ValidationError({
                'school': 'A registered teacher cannot be moved to another school here.'
            })
        session = attrs['academic_session']
        classrooms = attrs['classes']
        subjects = attrs['subjects']
        if session.school_id != school.pk or any(
            classroom.school_id != school.pk for classroom in classrooms
        ) or any(subject.school_id != school.pk for subject in subjects):
            raise serializers.ValidationError(
                'The classes, subjects, session, and teacher must belong to the same school.'
            )
        if not classrooms or not subjects:
            raise serializers.ValidationError({
                'classes': 'Select at least one class and one subject.'
            })
        valid_pairs = set(ClassSubject.objects.filter(
            class_room__in=classrooms,
            subject__in=subjects,
        ).values_list('class_room_id', 'subject_id'))
        invalid_pairs = [
            (classroom.pk, subject.pk)
            for classroom in classrooms
            for subject in subjects
            if (classroom.pk, subject.pk) not in valid_pairs
        ]
        if invalid_pairs:
            raise serializers.ValidationError({
                'subjects': 'Each selected subject must be assigned to every selected class.'
            })
        duplicate = Teacher.objects.filter(
            school=school,
            employee_number=attrs['employee_number'],
        )
        if self.instance:
            duplicate = duplicate.exclude(pk=self.instance.pk)
        if duplicate.exists():
            raise serializers.ValidationError({
                'employee_number': 'This employee number is already in use at this school.'
            })
        attrs['school'] = school
        return attrs

    def create(self, validated_data):
        school = validated_data.pop('school')
        session = validated_data.pop('academic_session')
        classrooms = validated_data.pop('classes')
        subjects = validated_data.pop('subjects')
        teacher = Teacher.objects.create(school=school, **validated_data)
        self._set_assignments(teacher, session, classrooms, subjects)
        return teacher

    def update(self, teacher, validated_data):
        school = validated_data.pop('school', teacher.school)
        session = validated_data.pop('academic_session')
        classrooms = validated_data.pop('classes')
        subjects = validated_data.pop('subjects')
        for field, value in validated_data.items():
            setattr(teacher, field, value)
        teacher.school = school
        teacher.save()
        if teacher.user_id:
            teacher.user.email = teacher.email
            teacher.user.first_name = teacher.first_name
            teacher.user.last_name = teacher.last_name
            teacher.user.save()
        self._set_assignments(teacher, session, classrooms, subjects)
        return teacher

    @staticmethod
    def _set_assignments(teacher, session, classrooms, subjects):
        TeacherAssignment.objects.filter(
            teacher=teacher,
            academic_session=session,
        ).delete()
        for classroom in classrooms:
            for subject in subjects:
                TeacherAssignment.objects.create(
                    teacher=teacher,
                    class_room=classroom,
                    subject=subject,
                    academic_session=session,
                )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance:
            self.fields['school'].required = False


class AccountActivationSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True, min_length=8)

class TeacherAssignmentSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='class_room.name', read_only=True)
    section = serializers.CharField(source='class_room.section', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_code = serializers.CharField(source='subject.subject_code', read_only=True)
    session_name = serializers.CharField(source='academic_session.name', read_only=True)

    class Meta:
        model = TeacherAssignment
        fields = (
            'id',
            'teacher',
            'class_room',
            'class_name',
            'section',
            'subject',
            'subject_name',
            'subject_code',
            'academic_session',
            'session_name',
        )
