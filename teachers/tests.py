from django.db import IntegrityError, transaction
from django.test import TestCase

from schools.models import School
from .models import Teacher


class TeacherConstraintTests(TestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
        )

    def test_employee_number_must_be_unique_within_school(self):
        teacher_data = {
            'school': self.school,
            'first_name': 'Alex',
            'last_name': 'Teacher',
            'email': 'alex@example.com',
            'phone_number': '555-0102',
            'employee_number': 'E-100',
        }
        Teacher.objects.create(**teacher_data)

        with self.assertRaises(IntegrityError), transaction.atomic():
            Teacher.objects.create(**teacher_data)

    def test_employee_number_can_repeat_at_another_school(self):
        another_school = School.objects.create(
            name='South School',
            address='2 Main Street',
            email='south@example.com',
            phone_number='555-0101',
        )
        Teacher.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Teacher',
            email='alex@example.com',
            phone_number='555-0102',
            employee_number='E-100',
        )
        Teacher.objects.create(
            school=another_school,
            first_name='Sam',
            last_name='Teacher',
            email='sam@example.com',
            phone_number='555-0103',
            employee_number='E-100',
        )
