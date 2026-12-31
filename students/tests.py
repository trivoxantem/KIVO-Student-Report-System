from datetime import date

from django.db import IntegrityError, transaction
from django.test import TestCase

from schools.models import School
from .models import Student


class StudentConstraintTests(TestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
        )

    def test_admission_number_must_be_unique_within_school(self):
        student_data = {
            'school': self.school,
            'first_name': 'Alex',
            'last_name': 'Student',
            'admission_number': 'A-100',
            'gender': 'Other',
            'date_of_birth': date(2012, 1, 1),
        }
        Student.objects.create(**student_data)

        with self.assertRaises(IntegrityError), transaction.atomic():
            Student.objects.create(**student_data)

    def test_admission_number_can_repeat_at_another_school(self):
        another_school = School.objects.create(
            name='South School',
            address='2 Main Street',
            email='south@example.com',
            phone_number='555-0101',
        )
        Student.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Student',
            admission_number='A-100',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )
        Student.objects.create(
            school=another_school,
            first_name='Sam',
            last_name='Student',
            admission_number='A-100',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )
