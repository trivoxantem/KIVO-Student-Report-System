from django.urls import path

from . import views

app_name = 'notifications'

urlpatterns = [
    path('announcements/', views.create_announcement, name='create-announcement'),
    path('email-status/', views.email_delivery_status, name='email-status'),
]
