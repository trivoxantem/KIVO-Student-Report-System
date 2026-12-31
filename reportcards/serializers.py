from rest_framework import serializers

from academics.models import AcademicSession, ClassRoom, Subject, Term


class ReportCardPeriodSerializer(serializers.Serializer):
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all()
    )
    term = serializers.PrimaryKeyRelatedField(queryset=Term.objects.all())
    class_room = serializers.PrimaryKeyRelatedField(
        queryset=ClassRoom.objects.all(), required=False
    )

    def validate(self, attrs):
        session = attrs['academic_session']
        term = attrs['term']
        if term.academic_session_id != session.id:
            raise serializers.ValidationError({
                'term': 'The term must belong to the selected academic session.'
            })
        class_room = attrs.get('class_room')
        if class_room and class_room.school_id != session.school_id:
            raise serializers.ValidationError({
                'class_room': 'The class and session must belong to the same school.'
            })
        return attrs


class SubmittedResultsQuerySerializer(ReportCardPeriodSerializer):
    subject = serializers.PrimaryKeyRelatedField(
        queryset=Subject.objects.all(), required=False
    )


class ReportCardCommentSerializer(serializers.Serializer):
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all()
    )
    term = serializers.PrimaryKeyRelatedField(queryset=Term.objects.all())
    form_teacher_comment = serializers.CharField(
        required=False, allow_blank=True
    )
    principal_comment = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs['term'].academic_session_id != attrs['academic_session'].id:
            raise serializers.ValidationError({
                'term': 'The term must belong to the selected academic session.'
            })
        if not any(
            field in attrs
            for field in ('form_teacher_comment', 'principal_comment')
        ):
            raise serializers.ValidationError(
                'Provide a form teacher comment, a principal comment, or both.'
            )
        return attrs


class ReturnReportCardSerializer(serializers.Serializer):
    academic_session = serializers.PrimaryKeyRelatedField(
        queryset=AcademicSession.objects.all()
    )
    term = serializers.PrimaryKeyRelatedField(queryset=Term.objects.all())
    reason = serializers.CharField()

    def validate(self, attrs):
        if attrs['term'].academic_session_id != attrs['academic_session'].id:
            raise serializers.ValidationError({
                'term': 'The term must belong to the selected academic session.'
            })
        reason = attrs['reason'].strip()
        if not reason:
            raise serializers.ValidationError(
                {'reason': 'A correction reason is required.'}
            )
        attrs['reason'] = reason
        return attrs
