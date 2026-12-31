from django.urls import path

from . import views

app_name = 'reportcards'

urlpatterns = [
    path('', views.report_cards_by_period, name='by-period'),
    path('students/me/', views.my_published_report, name='my-published-report'),
    path(
        'students/me/pdf/',
        views.my_published_report_pdf,
        name='my-published-report-pdf',
    ),
    path(
        'submitted-results/',
        views.submitted_results,
        name='submitted-results',
    ),
    path(
        'missing-subject-scores/',
        views.missing_subject_scores,
        name='missing-subject-scores',
    ),
    path(
        'students/<int:student_id>/preview/',
        views.student_preview,
        name='student-preview',
    ),
    path(
        'students/<int:student_id>/pdf/',
        views.published_report_pdf,
        name='published-report-pdf',
    ),
    path(
        'students/<int:student_id>/approve/',
        views.approve_report_card,
        name='approve-report-card',
    ),
    path(
        'students/<int:student_id>/publish/',
        views.publish_report_card,
        name='publish-report-card',
    ),
    path(
        'students/<int:student_id>/return/',
        views.return_report_card,
        name='return-report-card',
    ),
    path(
        'students/<int:student_id>/comments/',
        views.save_comments,
        name='save-comments',
    ),
]
