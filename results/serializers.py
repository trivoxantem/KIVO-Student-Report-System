from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    Term,
)
from students.models import Student
from .models import SubjectResult


def validate_result_scope(class_room, subject, academic_session, term=None):
    school_ids = {
        class_room.school_id,
        subject.school_id,
        academic_session.school_id,
    }
    if len(school_ids) > 1:
        raise serializers.ValidationError(
            'Class, subject, and academic session must belong to the same school.'
        )
    if term is not None and term.academic_session_id != academic_session.id:
        raise serializers.ValidationError(
            {'term': 'The term must belong to the selected academic session.'}
        )
    if not ClassSubject.objects.filter(
        class_room=class_room, subject=subject
    ).exists():
        raise serializers.ValidationError(
            {'subject': 'This subject is not assigned to the selected class.'}
        )


class EnrolledStudentSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    admission_no = serializers.CharField(source='admission_number', read_only=True)

    class Meta:
        model = Student
        fields = (
            'id',
            'first_name',
            'middle_name',
            'last_name',
            'admission_number',
            'admission_no',
            'full_name',
        )

    def get_full_name(self, student):
        return ' '.join(
            part for part in (
                student.first_name,
                student.middle_name,
                student.last_name,
            ) if part
        )


class SubjectResultReadSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_no = serializers.CharField(
        source='student.admission_number', read_only=True
    )
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    class_name = serializers.CharField(source='class_room.name', read_only=True)
    section = serializers.CharField(source='class_room.section', read_only=True)
    teacher_name = serializers.SerializerMethodField()

    class Meta:
        model = SubjectResult
        fields = (
            'id',
            'student',
            'student_name',
            'admission_no',
            'subject',
            'subject_name',
            'class_room',
            'class_name',
            'section',
            'academic_session',
            'term',
            'teacher',
            'teacher_name',
            'ca1',
            'ca2',
            'exam_score',
            'total_score',
            'grade',
            'remark',
            'status',
            'created_at',
            'updated_at',
        )

    def get_student_name(self, result):
        return f'{result.student.first_name} {result.student.last_name}'

    def get_teacher_name(self, result):
        return f'{result.teacher.first_name} {result.teacher.last_name}'


class ClassStudentQuerySerializer(serializers.Serializer):
    subject = serializers.PrimaryKeyRelatedField(queryset=Subject.objects.all())
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all()
    )


class ResultScopeSerializer(serializers.Serializer):
    class_room = serializers.PrimaryKeyRelatedField(
        queryset=ClassRoom.objects.all()
    )
    subject = serializers.PrimaryKeyRelatedField(queryset=Subject.objects.all())
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all()
    )
    term = serializers.PrimaryKeyRelatedField(queryset=Term.objects.all())

    def validate(self, attrs):
        validate_result_scope(
            attrs['class_room'],
            attrs['subject'],
            attrs['academic_session'],
            attrs['term'],
        )
        return attrs


class ScoreInputSerializer(serializers.Serializer):
    student = serializers.PrimaryKeyRelatedField(queryset=Student.objects.all())
    ca1 = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=0, max_value=20,
        required=False, allow_null=True,
    )
    ca2 = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=0, max_value=20,
        required=False, allow_null=True,
    )
    exam_score = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=0, max_value=60,
        required=False, allow_null=True,
    )


class DraftBatchSerializer(ResultScopeSerializer):
    scores = ScoreInputSerializer(many=True, allow_empty=False)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        class_room = attrs['class_room']
        session = attrs['academic_session']
        students = [score['student'] for score in attrs['scores']]
        student_ids = [student.id for student in students]
        if len(student_ids) != len(set(student_ids)):
            raise serializers.ValidationError(
                {'scores': 'A student may appear only once in a batch.'}
            )

        enrolled_ids = set(
            StudentEnrollment.objects.filter(
                class_room=class_room,
                academic_session=session,
                student_id__in=student_ids,
            ).values_list('student_id', flat=True)
        )
        if enrolled_ids != set(student_ids):
            raise serializers.ValidationError(
                {'scores': 'Every student must be enrolled in this class and session.'}
            )

        submitted_ids = set(
            SubjectResult.objects.filter(
                student_id__in=student_ids,
                subject=attrs['subject'],
                academic_session=session,
                term=attrs['term'],
                status__in=(
                    SubjectResult.Status.SUBMITTED,
                    SubjectResult.Status.APPROVED,
                ),
            ).values_list('student_id', flat=True)
        )
        if submitted_ids:
            raise serializers.ValidationError(
                {'scores': 'Submitted results cannot be changed to drafts.'}
            )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        teacher = self.context['teacher']
        scope = {
            'subject': validated_data['subject'],
            'class_room': validated_data['class_room'],
            'academic_session': validated_data['academic_session'],
            'term': validated_data['term'],
        }
        results = []
        for score_data in validated_data['scores']:
            student = score_data['student']
            result, created = SubjectResult.objects.get_or_create(
                student=student,
                subject=scope['subject'],
                academic_session=scope['academic_session'],
                term=scope['term'],
                defaults={
                    **scope,
                    'teacher': teacher,
                    'ca1': score_data.get('ca1'),
                    'ca2': score_data.get('ca2'),
                    'exam_score': score_data.get('exam_score'),
                },
            )
            if not created:
                result.class_room = scope['class_room']
                result.teacher = teacher
                for field in ('ca1', 'ca2', 'exam_score'):
                    if field in score_data:
                        setattr(result, field, score_data[field])
            result.status = SubjectResult.Status.DRAFT
            try:
                result.save()
            except DjangoValidationError as exc:
                raise serializers.ValidationError(exc.message_dict or exc.messages)
            results.append(result)
        return results


class SubmitBatchSerializer(ResultScopeSerializer):
    student_ids = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Student.objects.all(), allow_empty=False
    )

    def validate(self, attrs):
        attrs = super().validate(attrs)
        students = attrs['student_ids']
        student_ids = [student.id for student in students]
        if len(student_ids) != len(set(student_ids)):
            raise serializers.ValidationError(
                {'student_ids': 'A student may appear only once in a batch.'}
            )

        enrolled_ids = set(
            StudentEnrollment.objects.filter(
                class_room=attrs['class_room'],
                academic_session=attrs['academic_session'],
                student_id__in=student_ids,
            ).values_list('student_id', flat=True)
        )
        if enrolled_ids != set(student_ids):
            raise serializers.ValidationError(
                {'student_ids': 'Every student must be enrolled in this class and session.'}
            )

        results = {
            result.student_id: result
            for result in SubjectResult.objects.filter(
                student_id__in=student_ids,
                subject=attrs['subject'],
                class_room=attrs['class_room'],
                academic_session=attrs['academic_session'],
                term=attrs['term'],
            )
        }
        incomplete_ids = [
            student_id
            for student_id in student_ids
            if student_id not in results
            or any(
                score is None
                for score in (
                    results[student_id].ca1,
                    results[student_id].ca2,
                    results[student_id].exam_score,
                )
            )
        ]
        if incomplete_ids:
            raise serializers.ValidationError({
                'student_ids': (
                    'Results must exist and have all scores before submission. '
                    f'Incomplete student IDs: {incomplete_ids}.'
                )
            })
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        student_ids = [student.id for student in validated_data['student_ids']]
        results = SubjectResult.objects.filter(
            student_id__in=student_ids,
            subject=validated_data['subject'],
            class_room=validated_data['class_room'],
            academic_session=validated_data['academic_session'],
            term=validated_data['term'],
        )
        submitted = []
        for result in results:
            if result.status != SubjectResult.Status.APPROVED:
                result.status = SubjectResult.Status.SUBMITTED
                try:
                    result.save()
                except DjangoValidationError as exc:
                    raise serializers.ValidationError(exc.message_dict or exc.messages)
            submitted.append(result)
        return submitted
