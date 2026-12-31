from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APIClient, APITestCase

from academics.models import (
    AcademicSession,
    ClassRoom,
    ClassSubject,
    StudentEnrollment,
    Subject,
    TeacherAssignment,
    Term,
)
from reportcards.models import ReportCard
from schools.models import School
from students.models import Student
from teachers.models import Teacher
from .models import SubjectResult


class SubjectResultApiTests(APITestCase):
    def setUp(self):
        self.school = School.objects.create(
            name='North School',
            address='1 Main Street',
            email='north@example.com',
            phone_number='555-0100',
        )
        self.session = AcademicSession.objects.create(
            school=self.school,
            name='2026/2027',
            start_date=date(2026, 9, 1),
            end_date=date(2027, 7, 1),
        )
        self.term = Term.objects.create(
            academic_session=self.session,
            name='First Term',
            start_date=date(2026, 9, 1),
            end_date=date(2026, 12, 15),
        )
        self.class_room = ClassRoom.objects.create(
            school=self.school, name='SS 1'
        )
        self.subject = Subject.objects.create(
            school=self.school,
            name='Mathematics',
            subject_code='MATH',
        )
        ClassSubject.objects.create(
            class_room=self.class_room,
            subject=self.subject,
        )
        user_model = get_user_model()
        self.user = user_model.objects.create_user(
            username='mathteacher',
            password='test-password',
        )
        self.teacher = Teacher.objects.create(
            user=self.user,
            school=self.school,
            first_name='Ada',
            last_name='Teacher',
            email='ada@example.com',
            phone_number='555-0102',
            employee_number='E-100',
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
            gender='Other',
            date_of_birth=date(2012, 1, 1),
        )
        StudentEnrollment.objects.create(
            student=self.student,
            class_room=self.class_room,
            academic_session=self.session,
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)
        self.scope = {
            'class_room': self.class_room.pk,
            'subject': self.subject.pk,
            'academic_session': self.session.pk,
            'term': self.term.pk,
        }

    def test_teacher_saves_scores_retrieves_them_and_submits(self):
        response = self.client.post(
            reverse('results:save-drafts'),
            {
                **self.scope,
                'scores': [{
                    'student': self.student.pk,
                    'ca1': 0,
                    'ca2': 0,
                    'exam_score': 0,
                }],
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]['total_score'], '0.00')
        self.assertEqual(response.data[0]['grade'], 'F')
        self.assertEqual(SubjectResult.objects.count(), 1)

        students_response = self.client.get(
            reverse(
                'results:class-students',
                kwargs={'class_room_id': self.class_room.pk},
            ),
            {'subject': self.subject.pk, 'academic_session': self.session.pk},
        )
        self.assertEqual(students_response.status_code, 200)
        self.assertEqual(students_response.data[0]['id'], self.student.pk)

        scores_response = self.client.get(
            reverse('results:existing-scores'), self.scope
        )
        self.assertEqual(scores_response.status_code, 200)
        self.assertEqual(len(scores_response.data), 1)

        submit_response = self.client.post(
            reverse('results:submit-results'),
            {**self.scope, 'student_ids': [self.student.pk]},
            format='json',
        )
        self.assertEqual(submit_response.status_code, 200)
        self.assertEqual(
            submit_response.data[0]['status'],
            SubjectResult.Status.SUBMITTED,
        )
        report_card = ReportCard.objects.get(
            student=self.student,
            academic_session=self.session,
            term=self.term,
        )
        self.assertEqual(report_card.status, ReportCard.Status.SUBMITTED)

    def test_draft_can_be_empty_but_incomplete_result_cannot_be_submitted(self):
        response = self.client.post(
            reverse('results:save-drafts'),
            {
                **self.scope,
                'scores': [{
                    'student': self.student.pk,
                    'ca1': '',
                    'ca2': None,
                    'exam_score': '',
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data[0]['total_score'])

        submit_response = self.client.post(
            reverse('results:submit-results'),
            {**self.scope, 'student_ids': [self.student.pk]},
            format='json',
        )
        self.assertEqual(submit_response.status_code, 400)
        result = SubjectResult.objects.get(student=self.student)
        self.assertEqual(result.status, SubjectResult.Status.DRAFT)

    def test_score_above_component_maximum_is_rejected(self):
        response = self.client.post(
            reverse('results:save-drafts'),
            {
                **self.scope,
                'scores': [{
                    'student': self.student.pk,
                    'ca1': 21,
                }],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(SubjectResult.objects.exists())

    def test_authenticated_unassigned_user_cannot_enter_results(self):
        unassigned_user = get_user_model().objects.create_user(
            username='unassigned',
            password='test-password',
        )
        self.client.force_authenticate(user=unassigned_user)
        response = self.client.post(
            reverse('results:save-drafts'),
            {
                **self.scope,
                'scores': [{'student': self.student.pk}],
            },
            format='json',
        )
        self.assertEqual(response.status_code, 403)

    def test_grade_boundaries_and_remarks(self):
        cases = (
            ('10', '10', '50', '70', 'A', 'Excellent'),
            ('10', '10', '40', '60', 'B', 'Very Good'),
            ('10', '10', '30', '50', 'C', 'Good'),
            ('10', '10', '20', '40', 'D', 'Pass'),
            ('9.99', '10', '20', '39.99', 'F', 'Fail'),
        )
        for ca1, ca2, exam, total, expected_grade, expected_remark in cases:
            with self.subTest(total=total):
                result = SubjectResult(
                    ca1=Decimal(ca1),
                    ca2=Decimal(ca2),
                    exam_score=Decimal(exam),
                )
                result.calculate_result()
                self.assertEqual(result.total_score, Decimal(total))
                self.assertEqual(result.grade, expected_grade)
                self.assertEqual(result.remark, expected_remark)
