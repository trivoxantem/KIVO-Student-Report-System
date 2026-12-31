from datetime import date
from io import BytesIO
from tempfile import TemporaryDirectory
from urllib.parse import parse_qs, urlparse

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient, APITestCase

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    Term,
    TeacherAssignment,
)
from schools.models import School
from students.models import Student
from teachers.models import Teacher


class TeacherDashboardApiTests(APITestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
            is_approved=True,
        )
        self.session = AcademicSession.objects.create(
            school=self.school,
            name='2026/2027',
            start_date=date(2026, 9, 1),
            end_date=date(2027, 7, 1),
            is_active=True,
        )
        self.class_room = ClassRoom.objects.create(
            school=self.school,
            name='JSS 1',
            section='A',
        )
        self.subject = Subject.objects.create(
            school=self.school,
            name='Mathematics',
            subject_code='MTH',
        )
        ClassSubject.objects.create(
            class_room=self.class_room,
            subject=self.subject,
        )
        self.user = get_user_model().objects.create_user(
            username='teacher',
            password='test-password',
        )
        self.teacher = Teacher.objects.create(
            user=self.user,
            school=self.school,
            first_name='Ada',
            last_name='Teacher',
            email='ada@example.com',
            phone_number='555-0102',
            employee_number='T-100',
        )
        TeacherAssignment.objects.create(
            teacher=self.teacher,
            class_room=self.class_room,
            subject=self.subject,
            academic_session=self.session,
        )
        self.student = Student.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Student',
            admission_number='A-100',
            gender='Male',
            date_of_birth=date(2012, 1, 1),
        )
        StudentEnrollment.objects.create(
            student=self.student,
            class_room=self.class_room,
            academic_session=self.session,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.admin_user = get_user_model().objects.create_user(
            username='school-admin',
            password='test-password',
            is_staff=True,
        )
        self.school.admin_user = self.admin_user
        self.school.save(update_fields=('admin_user',))

    def test_teacher_roster_includes_current_class_room_id(self):
        response = self.client.get(
            reverse('portal_api:students'),
            {'academic_session': self.session.pk},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['class_room_id'], self.class_room.pk)
        self.assertEqual(response.data[0]['class_name'], 'JSS 1 A')

    def test_public_school_list_contains_names_only(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(reverse('portal_api:public-schools'))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data,
            [{'id': self.school.pk, 'name': self.school.name}],
        )

    def test_teacher_signs_in_with_school_and_employee_number(self):
        self.client.force_authenticate(user=None)

        response = self.client.post(
            reverse('portal_api:token'),
            {
                'role': 'teacher',
                'school': self.school.pk,
                'identifier': self.teacher.employee_number,
                'password': 'test-password',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(Token.objects.get(key=response.data['token']).user, self.user)

    def test_student_sign_in_requires_matching_school(self):
        student_user = get_user_model().objects.create_user(
            username='kivo-student-100',
            password='test-password',
        )
        self.student.user = student_user
        self.student.save(update_fields=('user',))
        other_school = School.objects.create(
            name='South School',
            address='2 Main Street',
            email='south@example.com',
            phone_number='555-0110',
        )
        self.client.force_authenticate(user=None)

        wrong_school = self.client.post(
            reverse('portal_api:token'),
            {
                'role': 'student',
                'school': other_school.pk,
                'identifier': self.student.admission_number,
                'password': 'test-password',
            },
            format='json',
        )
        correct_school = self.client.post(
            reverse('portal_api:token'),
            {
                'role': 'student',
                'school': self.school.pk,
                'identifier': self.student.admission_number,
                'password': 'test-password',
            },
            format='json',
        )

        self.assertEqual(wrong_school.status_code, 400)
        self.assertEqual(correct_school.status_code, 200)
        self.assertEqual(
            Token.objects.get(key=correct_school.data['token']).user,
            student_user,
        )

    def test_school_admin_username_login_remains_available(self):
        self.client.force_authenticate(user=None)

        response = self.client.post(
            reverse('portal_api:token'),
            {'username': 'school-admin', 'password': 'test-password'},
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            Token.objects.get(key=response.data['token']).user,
            self.admin_user,
        )

    def test_school_admin_creates_persistent_current_session_for_enrollment(self):
        self.client.force_authenticate(user=self.admin_user)
        session_response = self.client.post(
            reverse('portal_api:sessions'),
            {
                'school': self.school.pk,
                'name': '2027/2028',
                'start_date': '2027-09-01',
                'end_date': '2028-07-01',
                'is_active': True,
            },
            format='json',
        )

        self.assertEqual(session_response.status_code, 201)
        self.assertTrue(session_response.data['is_active'])
        self.assertEqual(
            AcademicSession.objects.get(pk=session_response.data['id']).school,
            self.school,
        )
        self.assertFalse(
            AcademicSession.objects.get(pk=self.session.pk).is_active
        )

        student_response = self.client.post(
            reverse('portal_api:students'),
            {
                'school': self.school.pk,
                'academic_session': session_response.data['id'],
                'class_room': self.class_room.pk,
                'first_name': 'Maya',
                'last_name': 'Student',
                'admission_number': 'A-102',
                'gender': 'Female',
                'guardian_phone': '555-0103',
            },
            format='json',
        )
        self.assertEqual(student_response.status_code, 201)
        self.assertEqual(
            StudentEnrollment.objects.get(
                student__admission_number='A-102',
                academic_session_id=session_response.data['id'],
            ).class_room,
            self.class_room,
        )

    def test_school_admin_adds_terms_for_teacher_result_entry(self):
        self.client.force_authenticate(user=self.admin_user)
        first_response = self.client.post(
            reverse(
                'portal_api:create-session-term',
                kwargs={'session_id': self.session.pk},
            ),
            {
                'name': 'First Term',
                'start_date': '2026-09-01',
                'end_date': '2026-12-15',
            },
            format='json',
        )
        self.assertEqual(first_response.status_code, 201)
        self.assertTrue(first_response.data['is_active'])

        second_response = self.client.post(
            reverse(
                'portal_api:create-session-term',
                kwargs={'session_id': self.session.pk},
            ),
            {
                'name': 'Second Term',
                'start_date': '2027-01-05',
                'end_date': '2027-04-10',
            },
            format='json',
        )
        self.assertEqual(second_response.status_code, 201)
        self.assertFalse(second_response.data['is_active'])

        overlap = self.client.post(
            reverse(
                'portal_api:create-session-term',
                kwargs={'session_id': self.session.pk},
            ),
            {
                'name': 'Third Term',
                'start_date': '2027-04-01',
                'end_date': '2027-06-30',
            },
            format='json',
        )
        self.assertEqual(overlap.status_code, 400)

        self.client.force_authenticate(user=self.user)
        sessions = self.client.get(reverse('portal_api:sessions'))
        self.assertEqual(sessions.status_code, 200)
        self.assertEqual(
            [term['name'] for term in sessions.data[0]['terms']],
            ['First Term', 'Second Term'],
        )

    def test_school_admin_uploads_logo_only_for_their_school(self):
        self.client.force_authenticate(user=self.admin_user)
        other_school = School.objects.create(
            name='South School',
            address='2 Main Street',
            email='south@example.com',
            phone_number='555-0110',
        )
        logo_bytes = BytesIO()
        Image.new('RGB', (1, 1), color='green').save(logo_bytes, format='PNG')

        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            upload = SimpleUploadedFile(
                'greenfield-logo.png',
                logo_bytes.getvalue(),
                content_type='image/png',
            )
            response = self.client.patch(
                reverse(
                    'portal_api:update-school-logo',
                    kwargs={'school_id': self.school.pk},
                ),
                {'logo': upload},
                format='multipart',
            )

            self.assertEqual(response.status_code, 200)
            self.assertTrue(response.data['logo'].startswith('/media/'))
            self.school.refresh_from_db()
            self.assertTrue(self.school.logo.storage.exists(self.school.logo.name))

            forbidden = self.client.patch(
                reverse(
                    'portal_api:update-school-logo',
                    kwargs={'school_id': other_school.pk},
                ),
                {},
                format='multipart',
            )

        self.assertEqual(forbidden.status_code, 404)

    def test_school_admin_registers_student_and_student_activates_account(self):
        payload = {
            'school': self.school.pk,
            'academic_session': self.session.pk,
            'class_room': self.class_room.pk,
            'first_name': 'Maya',
            'middle_name': 'N.',
            'last_name': 'Student',
            'admission_number': 'A-101',
            'gender': 'Female',
            'guardian_phone': '555-0103',
            'email': 'maya@example.com',
        }
        response = self.client.post(
            reverse('portal_api:students'),
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 403)
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse('portal_api:students'),
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['account_status'], 'Invitation pending')
        self.assertEqual(response.data['email'], 'maya@example.com')
        self.assertEqual(response.data['guardian_phone'], '555-0103')
        self.assertNotIn('password', response.data)
        student = Student.objects.get(admission_number='A-101')
        self.assertEqual(student.date_of_birth, None)
        self.assertEqual(student.enrollments.get().class_room, self.class_room)
        user = student.user
        self.assertFalse(user.is_active)
        self.assertFalse(user.has_usable_password())

        activation_query = parse_qs(urlparse(response.data['activation_url']).query)
        invitation_response = self.client.post(
            reverse(
                'portal_api:student-invitation',
                kwargs={'student_id': student.pk},
            ),
            {},
            format='json',
        )
        self.assertEqual(invitation_response.status_code, 200)
        fresh_query = parse_qs(
            urlparse(invitation_response.data['activation_url']).query
        )
        self.assertNotEqual(
            activation_query['token'][0],
            fresh_query['token'][0],
        )
        password = 'tR8!vM2#nQ6@xP4$'
        self.client.force_authenticate(user=None)
        expired = self.client.post(
            reverse('portal_api:activate-account'),
            {
                'uid': activation_query['uid'][0],
                'token': activation_query['token'][0],
                'password': password,
            },
            format='json',
        )
        self.assertEqual(expired.status_code, 400)
        activation = self.client.post(
            reverse('portal_api:activate-account'),
            {
                'uid': fresh_query['uid'][0],
                'token': fresh_query['token'][0],
                'password': password,
            },
            format='json',
        )
        self.assertEqual(activation.status_code, 200)
        self.assertEqual(activation.data['username'], user.username)
        self.assertEqual(activation.data['role'], 'student')
        self.assertEqual(activation.data['school_name'], self.school.name)
        self.assertEqual(activation.data['login_identifier'], 'A-101')
        user.refresh_from_db()
        self.assertTrue(user.is_active)
        self.assertTrue(user.check_password(password))

        login = self.client.post(
            reverse('portal_api:token'),
            {
                'role': 'student',
                'school': self.school.pk,
                'identifier': 'A-101',
                'password': password,
            },
            format='json',
        )
        self.assertEqual(login.status_code, 200)
        self.assertIn('token', login.data)

        replay = self.client.post(
            reverse('portal_api:activate-account'),
            {
                'uid': fresh_query['uid'][0],
                'token': fresh_query['token'][0],
                'password': password,
            },
            format='json',
        )
        self.assertEqual(replay.status_code, 400)

    def test_school_admin_registers_teacher_with_current_assignments(self):
        payload = {
            'school': self.school.pk,
            'academic_session': self.session.pk,
            'classes': [self.class_room.pk],
            'subjects': [self.subject.pk],
            'first_name': 'Maya',
            'last_name': 'Teacher',
            'employee_number': 'T-101',
            'email': 'maya.teacher@example.com',
            'phone_number': '555-0104',
        }
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse('portal_api:teachers'),
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['account_status'], 'Invitation pending')
        self.assertEqual(response.data['assigned_classes'], ['JSS 1 A'])
        self.assertEqual(response.data['assigned_subjects'], ['Mathematics'])
        self.assertNotIn('password', response.data)
        teacher = Teacher.objects.get(employee_number='T-101')
        self.assertFalse(teacher.user.is_active)
        self.assertEqual(
            teacher.assignments.filter(academic_session=self.session).count(),
            1,
        )

    def test_student_and_teacher_contact_emails_are_optional(self):
        self.client.force_authenticate(user=self.admin_user)
        student_response = self.client.post(
            reverse('portal_api:students'),
            {
                'school': self.school.pk,
                'academic_session': self.session.pk,
                'class_room': self.class_room.pk,
                'first_name': 'No',
                'last_name': 'Email',
                'admission_number': 'A-102',
                'gender': 'Other',
            },
            format='json',
        )
        teacher_response = self.client.post(
            reverse('portal_api:teachers'),
            {
                'school': self.school.pk,
                'academic_session': self.session.pk,
                'classes': [self.class_room.pk],
                'subjects': [self.subject.pk],
                'first_name': 'No',
                'last_name': 'Email',
                'employee_number': 'T-102',
                'phone_number': '555-0105',
            },
            format='json',
        )

        self.assertEqual(student_response.status_code, 201)
        self.assertEqual(student_response.data['email'], '')
        self.assertEqual(teacher_response.status_code, 201)
        self.assertEqual(teacher_response.data['email'], '')
