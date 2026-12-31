from datetime import date

from django.core.exceptions import ValidationError
from django.test import TestCase

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    TeacherAssignment,
)
from schools.models import School
from students.models import Student
from teachers.models import Teacher


class AcademicRelationshipTests(TestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
        )
        self.other_school = School.objects.create(
            name='South School',
            address='2 Main Street',
            email='south@example.com',
            phone_number='555-0101',
        )
        self.session = AcademicSession.objects.create(
            school=self.school,
            name='2026/2027',
            start_date=date(2026, 9, 1),
            end_date=date(2027, 7, 1),
        )
        self.class_room = ClassRoom.objects.create(
            school=self.school, name='SS 1'
        )
        self.other_class_room = ClassRoom.objects.create(
            school=self.school, name='SS 2'
        )
        self.subject = Subject.objects.create(
            school=self.school,
            name='Mathematics',
            subject_code='MATH',
        )
        self.student = Student.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Student',
            admission_number='A-100',
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )
        self.teacher = Teacher.objects.create(
            school=self.school,
            first_name='Alex',
            last_name='Teacher',
            email='alex@example.com',
            phone_number='555-0102',
            employee_number='E-100',
        )
        ClassSubject.objects.create(
            class_room=self.class_room,
            subject=self.subject,
        )

    def test_student_can_only_be_enrolled_once_per_session(self):
        StudentEnrollment.objects.create(
            student=self.student,
            class_room=self.class_room,
            academic_session=self.session,
        )

        with self.assertRaises(ValidationError):
            StudentEnrollment.objects.create(
                student=self.student,
                class_room=self.other_class_room,
                academic_session=self.session,
            )

    def test_enrollment_rejects_records_from_different_schools(self):
        other_class_room = ClassRoom.objects.create(
            school=self.other_school, name='SS 1'
        )

        with self.assertRaises(ValidationError):
            StudentEnrollment.objects.create(
                student=self.student,
                class_room=other_class_room,
                academic_session=self.session,
            )

    def test_class_subject_rejects_a_subject_from_another_school(self):
        other_subject = Subject.objects.create(
            school=self.other_school,
            name='Mathematics',
            subject_code='MATH',
        )

        with self.assertRaises(ValidationError):
            ClassSubject.objects.create(
                class_room=self.class_room,
                subject=other_subject,
            )

    def test_teacher_assignment_is_unique_and_school_consistent(self):
        assignment = {
            'teacher': self.teacher,
            'class_room': self.class_room,
            'subject': self.subject,
            'academic_session': self.session,
        }
        TeacherAssignment.objects.create(**assignment)

        with self.assertRaises(ValidationError):
            TeacherAssignment.objects.create(**assignment)

        other_teacher = Teacher.objects.create(
            school=self.other_school,
            first_name='Sam',
            last_name='Teacher',
            email='sam@example.com',
            phone_number='555-0103',
            employee_number='E-200',
        )
        with self.assertRaises(ValidationError):
            TeacherAssignment.objects.create(
                teacher=other_teacher,
                class_room=self.class_room,
                subject=self.subject,
                academic_session=self.session,
            )
