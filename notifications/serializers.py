from rest_framework import serializers

from schools.models import School

from .models import SchoolAnnouncement


class SchoolAnnouncementCreateSerializer(serializers.Serializer):
    school = serializers.PrimaryKeyRelatedField(queryset=School.objects.all())
    subject = serializers.CharField(max_length=200)
    message = serializers.CharField()
    audience = serializers.ChoiceField(choices=SchoolAnnouncement.Audience.choices)

    def validate_subject(self, value):
        if '\r' in value or '\n' in value:
            raise serializers.ValidationError('The subject cannot contain line breaks.')
        return value.strip()

    def validate_message(self, value):
        if not value.strip():
            raise serializers.ValidationError('The message cannot be empty.')
        return value.strip()
