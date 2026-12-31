from datetime import date

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APITestCase

from schools.models import School, SchoolApplication
from students.models import Student


class SchoolRegistrationApiTests(APITestCase):
    def setUp(self):
        self.platform_admin = get_user_model().objects.create_superuser(
            username='platform-admin',
            email='platform@example.com',
            password='test-password',
        )
        self.application = SchoolApplication.objects.create(
            school_name='Greenfield Academy',
            school_type='Secondary',
            state='Lagos',
            lga='Ikeja',
            address='12 Cedar Grove',
            phone_number='555-0100',
            email='office@greenfield.example',
            admin_full_name='Amina Okafor',
            admin_position='Principal',
            admin_phone_number='555-0101',
        )

    def test_public_school_application_is_created_as_pending(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            reverse('portal_api:school-applications'),
            {
                'school_name': 'Royal Heritage School',
                'school_type': 'Primary',
                'state': 'Oyo',
                'lga': 'Ibadan North',
                'address': '1 Heritage Way',
                'phone_number': '555-0200',
                'email': 'office@royal.example',
                'admin_full_name': 'Tola Adeyemi',
                'admin_position': 'Head Teacher',
                'admin_phone_number': '555-0201',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['status'], SchoolApplication.Status.PENDING)
        self.assertFalse(School.objects.filter(name='Royal Heritage School').exists())

    def test_only_platform_admin_can_review_and_rejection_requires_reason(self):
        school = School.objects.create(
            name='Existing School',
            address='3 Main Street',
            email='existing@example.com',
            phone_number='555-0300',
            is_approved=True,
        )
        school_admin = get_user_model().objects.create_user(
            username='school-admin',
            password='test-password',
            is_staff=True,
        )
        school.admin_user = school_admin
        school.save(update_fields=('admin_user',))
        self.client.force_authenticate(user=school_admin)
        applications = self.client.get(
            reverse('portal_api:platform-school-applications')
        )
        self.assertEqual(applications.status_code, 403)

        self.client.force_authenticate(user=self.platform_admin)
        reject_url = reverse(
            'portal_api:reject-school-application',
            kwargs={'application_id': self.application.pk},
        )
        missing_reason = self.client.post(reject_url, {'reason': '  '}, format='json')
        self.assertEqual(missing_reason.status_code, 400)
        rejected = self.client.post(
            reject_url,
            {'reason': 'Please provide a verifiable school address.'},
            format='json',
        )
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.data['status'], SchoolApplication.Status.REJECTED)
        self.assertEqual(
            rejected.data['rejection_reason'],
            'Please provide a verifiable school address.',
        )

    def test_approval_creates_school_and_inactive_admin_and_exposes_school(self):
        self.client.force_authenticate(user=self.platform_admin)
        approve_url = reverse(
            'portal_api:approve-school-application',
            kwargs={'application_id': self.application.pk},
        )

        response = self.client.post(approve_url, {}, format='json')

        self.assertEqual(response.status_code, 200)
        school = School.objects.get(name='Greenfield Academy')
        self.assertTrue(school.is_approved)
        self.assertEqual(school.admin_full_name, 'Amina Okafor')
        self.assertEqual(response.data['application']['school'], school.pk)
        admin_user = school.admin_user
        self.assertFalse(admin_user.is_active)
        self.assertTrue(admin_user.is_staff)
        self.assertIn('/activate-account?', response.data['activation_url'])
        self.assertFalse(response.data['application']['school_admin_active'])
        activation_link = self.client.post(
            reverse(
                'portal_api:school-admin-activation-link',
                kwargs={'application_id': self.application.pk},
            ),
            {},
            format='json',
        )
        self.assertEqual(activation_link.status_code, 200)
        self.assertEqual(activation_link.data['username'], admin_user.username)
        self.assertIn('/activate-account?', activation_link.data['activation_url'])
        public_schools = self.client.get(reverse('portal_api:public-schools'))
        self.assertEqual(
            public_schools.data,
            [{'id': school.pk, 'name': school.name}],
        )

    def test_school_admin_data_is_scoped_and_unlinked_staff_is_denied(self):
        own_school = School.objects.create(
            name='North School',
            address='1 North Road',
            email='north@example.com',
            phone_number='555-0400',
            is_approved=True,
        )
        other_school = School.objects.create(
            name='South School',
            address='2 South Road',
            email='south@example.com',
            phone_number='555-0500',
            is_approved=True,
        )
        admin_user = get_user_model().objects.create_user(
            username='north-admin',
            password='test-password',
            is_staff=True,
        )
        own_school.admin_user = admin_user
        own_school.save(update_fields=('admin_user',))
        own_student = Student.objects.create(
            school=own_school,
            first_name='Ayo',
            last_name='One',
            admission_number='N-1',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )
        Student.objects.create(
            school=other_school,
            first_name='Bola',
            last_name='Two',
            admission_number='S-1',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )

        self.client.force_authenticate(user=admin_user)
        schools = self.client.get(reverse('portal_api:schools'))
        students = self.client.get(reverse('portal_api:students'))
        cross_school = self.client.get(
            reverse('portal_api:schools'),
            {'school': other_school.pk},
        )
        self.assertEqual([row['id'] for row in schools.data], [own_school.pk])
        self.assertEqual([row['id'] for row in students.data], [own_student.pk])
        self.assertEqual(cross_school.status_code, 403)

        unlinked_staff = get_user_model().objects.create_user(
            username='unlinked-staff',
            password='test-password',
            is_staff=True,
        )
        self.client.force_authenticate(user=unlinked_staff)
        self.assertEqual(self.client.get(reverse('portal_api:schools')).status_code, 403)
