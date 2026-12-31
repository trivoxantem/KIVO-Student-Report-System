from rest_framework.exceptions import PermissionDenied

from schools.models import School
from students.models import Student
from teachers.models import Teacher


def school_ids_for_user(user):
    if user.is_superuser:
        return None

    school_ids = set(
        School.objects.filter(admin_user=user).values_list('pk', flat=True)
    )
    if school_ids:
        return school_ids

    teacher_school_ids = set(
        Teacher.objects.filter(user=user).values_list('school_id', flat=True)
    )
    student_school_ids = set(
        Student.objects.filter(user=user).values_list('school_id', flat=True)
    )
    profile_school_ids = teacher_school_ids | student_school_ids
    if profile_school_ids:
        return profile_school_ids
    raise PermissionDenied('This account is not linked to a school.')


def require_school_access(user, school):
    allowed_school_ids = school_ids_for_user(user)
    if allowed_school_ids is not None and school.pk not in allowed_school_ids:
        raise PermissionDenied('This account cannot access that school.')


def restrict_school_queryset(queryset, user, school_id=None, school_lookup='school_id'):
    allowed_school_ids = school_ids_for_user(user)
    if school_id:
        if (
            allowed_school_ids is not None
            and str(school_id) not in {str(pk) for pk in allowed_school_ids}
        ):
            raise PermissionDenied('This account cannot access that school.')
        return queryset.filter(**{school_lookup: school_id})
    if allowed_school_ids is not None:
        return queryset.filter(
            **{f'{school_lookup}__in': allowed_school_ids}
        )
    return queryset
