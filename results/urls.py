from django.urls import path

from . import views

app_name = 'results'

urlpatterns = [
    path('teacher/', views.teacher_results, name='teacher-results'),
    path(
        'classes/<int:class_room_id>/students/',
        views.class_students,
        name='class-students',
    ),
    path('scores/', views.existing_scores, name='existing-scores'),
    path('drafts/', views.save_drafts, name='save-drafts'),
    path('submit/', views.submit_results, name='submit-results'),
]
