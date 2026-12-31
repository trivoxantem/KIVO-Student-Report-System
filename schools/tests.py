from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase

from rest_framework.test import APIClient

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
from results.models import SubjectResult
from schools.models import School
from students.models import Student
from teachers.models import Teacher


class SeedDemoCommandTests(TestCase):
    def test_seed_demo_is_idempotent_and_creates_valid_report_lifecycle_data(self):
        call_command('seed_demo', stdout=StringIO())
        counts_after_first_run = self._counts()

        call_command('seed_demo', stdout=StringIO())

        self.assertEqual(self._counts(), counts_after_first_run)
        self.assertEqual(counts_after_first_run, {
            'schools': 1,
            'students': 30,
            'teachers': 6,
            'classes': 3,
            'subjects': 6,
            'sessions': 1,
            'terms': 3,
            'enrollments': 30,
            'class_subjects': 18,
            'teacher_assignments': 18,
            'results': 140,
            'report_cards': 30,
        })

        self.assertEqual(
            ReportCard.objects.filter(status=ReportCard.Status.PUBLISHED).count(),
            10,
        )
        self.assertEqual(
            SubjectResult.objects.filter(status=SubjectResult.Status.APPROVED).count(),
            60,
        )
        self.assertEqual(
            ReportCard.objects.filter(
                status=ReportCard.Status.PUBLISHED,
                approved_by__isnull=False,
                approved_at__isnull=False,
                published_by__isnull=False,
                published_at__isnull=False,
            ).count(),
            10,
        )
        demo_student = Student.objects.get(user__username='demo_student')
        demo_report = ReportCard.objects.get(student=demo_student)
        self.assertEqual(demo_report.status, ReportCard.Status.PUBLISHED)
        self.assertEqual(
            SubjectResult.objects.filter(
                student=demo_student,
                status=SubjectResult.Status.APPROVED,
            ).count(),
            6,
        )
        self.assertEqual(
            get_user_model().objects.filter(username__startswith='demo_').count(),
            3,
        )

        admin_user = get_user_model().objects.get(username='demo_admin')
        client = APIClient()
        client.force_authenticate(user=admin_user)
        self.assertEqual(len(client.get('/api/students/').data), 30)

        session = AcademicSession.objects.get(name='2026/2027')
        teacher_user = get_user_model().objects.get(username='demo_teacher')
        client.force_authenticate(user=teacher_user)
        assignments = client.get(
            '/api/teachers/me/assignments/',
            {'academic_session': session.pk},
        )
        self.assertEqual(assignments.status_code, 200)
        self.assertEqual(len(assignments.data), 3)

        client.force_authenticate(user=demo_student.user)
        published_reports = client.get('/api/report-cards/students/me/')
        self.assertEqual(published_reports.status_code, 200)
        self.assertEqual(len(published_reports.data), 1)
        self.assertEqual(published_reports.data[0]['number_of_subjects'], 6)

    def _counts(self):
        return {
            'schools': School.objects.count(),
            'students': Student.objects.count(),
            'teachers': Teacher.objects.count(),
            'classes': ClassRoom.objects.count(),
            'subjects': Subject.objects.count(),
            'sessions': AcademicSession.objects.count(),
            'terms': Term.objects.count(),
            'enrollments': StudentEnrollment.objects.count(),
            'class_subjects': ClassSubject.objects.count(),
            'teacher_assignments': TeacherAssignment.objects.count(),
            'results': SubjectResult.objects.count(),
            'report_cards': ReportCard.objects.count(),
        }
