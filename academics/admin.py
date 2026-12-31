from django.contrib import admin

from .models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    TeacherAssignment,
    Term,
)


@admin.register(AcademicSession)
class AcademicSessionAdmin(admin.ModelAdmin):
    list_display = ('name', 'school', 'start_date', 'end_date', 'is_active')
    list_filter = ('school', 'is_active')
    search_fields = ('name', 'school__name')


@admin.register(Term)
class TermAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'academic_session',
        'start_date',
        'end_date',
        'is_active',
    )
    list_filter = ('academic_session__school', 'is_active')
    search_fields = ('name', 'academic_session__name')


@admin.register(ClassRoom)
class ClassRoomAdmin(admin.ModelAdmin):
    list_display = ('name', 'section', 'school')
    list_filter = ('school',)
    search_fields = ('name', 'section', 'school__name')


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'subject_code', 'school')
    list_filter = ('school',)
    search_fields = ('name', 'subject_code', 'school__name')


@admin.register(StudentEnrollment)
class StudentEnrollmentAdmin(admin.ModelAdmin):
    list_display = ('student', 'class_room', 'academic_session')
    list_filter = ('academic_session', 'class_room')
    search_fields = (
        'student__first_name',
        'student__last_name',
        'class_room__name',
    )


@admin.register(ClassSubject)
class ClassSubjectAdmin(admin.ModelAdmin):
    list_display = ('class_room', 'subject')
    list_filter = ('class_room__school',)
    search_fields = ('class_room__name', 'subject__name', 'subject__subject_code')


@admin.register(TeacherAssignment)
class TeacherAssignmentAdmin(admin.ModelAdmin):
    list_display = ('teacher', 'subject', 'class_room', 'academic_session')
    list_filter = ('academic_session', 'class_room', 'subject')
    search_fields = (
        'teacher__first_name',
        'teacher__last_name',
        'subject__name',
        'class_room__name',
    )
