from django.urls import path
from . import views

app_name = 'portal_api'

urlpatterns = [
    path('auth/token/', views.login_token, name='token'),
    path('auth/schools/', views.public_schools, name='public-schools'),
    path('school-applications/', views.create_school_application, name='school-applications'),
    path(
        'platform/school-applications/',
        views.platform_school_applications,
        name='platform-school-applications',
    ),
    path(
        'platform/school-applications/<int:application_id>/approve/',
        views.approve_school_application,
        name='approve-school-application',
    ),
    path(
        'platform/school-applications/<int:application_id>/reject/',
        views.reject_school_application,
        name='reject-school-application',
    ),
    path(
        'platform/school-applications/<int:application_id>/activation-link/',
        views.school_admin_activation_link,
        name='school-admin-activation-link',
    ),
    path('auth/me/', views.current_user, name='current-user'),
    path('auth/logout/', views.logout_user, name='logout'),
    path('auth/activate/', views.activate_account, name='activate-account'),
    path('schools/', views.schools, name='schools'),
    path(
        'schools/<int:school_id>/logo/',
        views.update_school_logo,
        name='update-school-logo',
    ),
    path('sessions/', views.sessions, name='sessions'),
    path(
        'sessions/<int:session_id>/',
        views.session_detail,
        name='session-detail',
    ),
    path(
        'sessions/<int:session_id>/terms/',
        views.create_session_term,
        name='create-session-term',
    ),
    path(
        'sessions/<int:session_id>/terms/<int:term_id>/',
        views.session_term_detail,
        name='session-term-detail',
    ),
    path('classes/', views.classes, name='classes'),
    path('classes/create/', views.create_class, name='create-class'),
    path('classes/<int:class_room_id>/', views.class_detail, name='class-detail'),
    path('subjects/', views.subjects, name='subjects'),
    path('subjects/create/', views.create_subject, name='create-subject'),
    path('subjects/<int:subject_id>/', views.subject_detail, name='subject-detail'),
    path('students/', views.students, name='students'),
    path('students/<int:student_id>/', views.student_detail, name='student-detail'),
    path(
        'students/<int:student_id>/invitation/',
        views.student_invitation,
        name='student-invitation',
    ),
    path('teachers/', views.teachers, name='teachers'),
    path('teachers/<int:teacher_id>/', views.teacher_detail, name='teacher-detail'),
    path(
        'teachers/<int:teacher_id>/invitation/',
        views.teacher_invitation,
        name='teacher-invitation',
    ),
    path('teachers/me/', views.teacher_me, name='teacher-me'),
    path('teachers/me/assignments/', views.teacher_assignments, name='teacher-assignments'),
]
