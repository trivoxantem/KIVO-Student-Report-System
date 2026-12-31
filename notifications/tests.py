import smtplib
from datetime import date

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.mail.backends.base import BaseEmailBackend
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APITestCase

from schools.models import School
from students.models import Student
from teachers.models import Teacher

from .models import EmailDelivery, SchoolAnnouncement


class FailingEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        raise smtplib.SMTPException('SMTP connection rejected')


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    KIVO_SITE_URL='https://kivo.example',
)
class NotificationApiTests(APITestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
        )
        self.user = get_user_model().objects.create_user(
            username='school-admin',
            password='test-password',
            is_staff=True,
        )
        self.school.admin_user = self.user
        self.school.save(update_fields=('admin_user',))
        self.client.force_authenticate(user=self.user)
        self.student = Student.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Student',
            admission_number='A-100',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
            email='shared@example.com',
        )
        self.teacher = Teacher.objects.create(
            school=self.school,
            first_name='Ada',
            last_name='Teacher',
            email='shared@example.com',
            phone_number='555-0102',
            employee_number='E-100',
        )
        self.other_school = School.objects.create(
            name='Other School',
            address='2 Main Street',
            email='other@example.com',
            phone_number='555-0101',
        )
        Student.objects.create(
            school=self.other_school,
            first_name='Sam',
            last_name='Outside',
            admission_number='A-200',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
            email='outside@example.com',
        )

    def announcement_payload(self, audience='all'):
        return {
            'school': self.school.pk,
            'subject': 'School closes Friday',
            'message': 'Please note the updated schedule.',
            'audience': audience,
        }

    def test_announcement_sends_one_branded_email_per_unique_school_contact(self):
        response = self.client.post(
            reverse('notifications:create-announcement'),
            self.announcement_payload(),
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['recipient_count'], 1)
        self.assertEqual(response.data['delivery_counts']['sent'], 1)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('KIVO · North School', mail.outbox[0].alternatives[0][0])
        self.assertIn('Please note the updated schedule.', mail.outbox[0].body)
        self.assertEqual(
            EmailDelivery.objects.get().announcement.audience,
            SchoolAnnouncement.Audience.ALL,
        )
        self.assertNotIn('outside@example.com', mail.outbox[0].to)

    def test_staff_can_view_delivery_counts_and_recent_records(self):
        self.client.post(
            reverse('notifications:create-announcement'),
            self.announcement_payload('students'),
            format='json',
        )
        response = self.client.get(
            reverse('notifications:email-status'),
            {'school': self.school.pk},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['counts']['sent'], 1)
        self.assertEqual(
            response.data['recent'][0]['recipient_email'],
            'shared@example.com',
        )

    @override_settings(EMAIL_BACKEND='notifications.tests.FailingEmailBackend')
    def test_failed_provider_delivery_is_persisted_and_returned(self):
        response = self.client.post(
            reverse('notifications:create-announcement'),
            self.announcement_payload('teachers'),
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['delivery_counts']['failed'], 1)
        delivery = EmailDelivery.objects.get()
        self.assertEqual(delivery.status, EmailDelivery.Status.FAILED)
        self.assertIn('SMTP connection rejected', delivery.error_message)

    def test_announcement_requires_a_school_contact_email(self):
        self.student.email = ''
        self.student.save(update_fields=('email',))
        self.teacher.email = ''
        self.teacher.save(update_fields=('email',))

        response = self.client.post(
            reverse('notifications:create-announcement'),
            self.announcement_payload(),
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(SchoolAnnouncement.objects.exists())

    def test_non_staff_cannot_send_or_view_notifications(self):
        teacher_user = get_user_model().objects.create_user(
            username='teacher-account',
            password='test-password',
        )
        self.client.force_authenticate(user=teacher_user)

        send_response = self.client.post(
            reverse('notifications:create-announcement'),
            self.announcement_payload(),
            format='json',
        )
        status_response = self.client.get(
            reverse('notifications:email-status')
        )

        self.assertEqual(send_response.status_code, 403)
        self.assertEqual(status_response.status_code, 403)
