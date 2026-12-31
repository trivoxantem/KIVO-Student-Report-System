from datetime import date
from decimal import Decimal
import re

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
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
from results.models import SubjectResult
from reportcards.models import ReportCard
from reportcards.pdf import create_report_card_pdf
from notifications.models import EmailDelivery
from schools.models import School
from students.models import Student
from teachers.models import Teacher


class ReportCardApiTests(APITestCase):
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
        self.math = self.create_subject('Mathematics', 'MATH')
        self.biology = self.create_subject('Biology', 'BIO')
        self.english = self.create_subject('English Language', 'ENG')
        for subject in (self.math, self.biology, self.english):
            ClassSubject.objects.create(
                class_room=self.class_room,
                subject=subject,
            )

        self.user = get_user_model().objects.create_user(
            username='formteacher',
            password='test-password',
        )
        self.admin_user = get_user_model().objects.create_user(
            username='schooladmin',
            password='test-password',
            is_staff=True,
        )
        self.school.admin_user = self.admin_user
        self.school.save(update_fields=('admin_user',))
        self.student_user = get_user_model().objects.create_user(
            username='student',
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
        for subject in (self.math, self.biology, self.english):
            TeacherAssignment.objects.create(
                teacher=self.teacher,
                class_room=self.class_room,
                subject=subject,
                academic_session=self.session,
            )

        self.student = Student.objects.create(
            user=self.student_user,
            school=self.school,
            first_name='Alex',
            middle_name='M.',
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
        self.create_result(
            self.math, 15, 18, 42, SubjectResult.Status.SUBMITTED
        )
        self.create_result(
            self.biology, 10, 10, 35, SubjectResult.Status.APPROVED
        )
        self.create_result(
            self.english, None, None, None, SubjectResult.Status.DRAFT
        )
        self.client = APIClient()
        self.client.force_authenticate(user=self.user)

    def create_subject(self, name, code):
        return Subject.objects.create(
            school=self.school,
            name=name,
            subject_code=code,
        )

    def create_result(self, subject, ca1, ca2, exam_score, status):
        return SubjectResult.objects.create(
            student=self.student,
            subject=subject,
            class_room=self.class_room,
            academic_session=self.session,
            term=self.term,
            teacher=self.teacher,
            ca1=ca1,
            ca2=ca2,
            exam_score=exam_score,
            status=status,
        )

    def test_preview_uses_published_results_and_reports_missing_subjects(self):
        response = self.client.get(
            reverse(
                'reportcards:student-preview',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
            },
        )

        self.assertEqual(response.status_code, 200)
        card = response.data
        self.assertEqual(card['school']['name'], 'North School')
        self.assertEqual(card['student']['name'], 'Alex M. Student')
        self.assertEqual(card['class_room']['name'], 'SS 1')
        self.assertEqual(
            [row['subject'] for row in card['results']],
            ['Biology', 'Mathematics'],
        )
        self.assertEqual(card['total_marks_obtained'], Decimal('130.00'))
        self.assertEqual(card['total_possible_marks'], Decimal('200'))
        self.assertEqual(card['average_percentage'], Decimal('65.00'))
        self.assertEqual(card['number_of_subjects'], 2)
        self.assertEqual(
            [subject['name'] for subject in card['missing_required_subjects']],
            ['English Language'],
        )

    def test_student_downloads_only_published_report_as_pdf(self):
        url = reverse('reportcards:my-published-report-pdf')
        params = {
            'academic_session': self.session.pk,
            'term': self.term.pk,
        }
        self.client.force_authenticate(user=self.student_user)
        self.assertEqual(self.client.get(url, params).status_code, 404)

        for subject in (self.math, self.biology, self.english):
            result = SubjectResult.objects.get(
                student=self.student,
                subject=subject,
            )
            result.ca1 = Decimal('10')
            result.ca2 = Decimal('10')
            result.exam_score = Decimal('30')
            result.status = SubjectResult.Status.APPROVED
            result.save()

        now = timezone.now()
        ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.PUBLISHED,
            approved_by=self.admin_user,
            approved_at=now,
            published_by=self.admin_user,
            published_at=now,
        )
        response = self.client.get(
            url,
            params,
            HTTP_ACCEPT='application/pdf, application/json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'], 'application/pdf')
        self.assertIn('attachment;', response['Content-Disposition'])
        pdf = b''.join(response.streaming_content)
        self.assertTrue(pdf.startswith(b'%PDF-'))
        self.assertGreaterEqual(
            len(re.findall(rb'/Type\s*/Page\b', pdf)),
            1,
        )

        self.client.force_authenticate(user=self.admin_user)
        admin_response = self.client.get(
            reverse(
                'reportcards:published-report-pdf',
                kwargs={'student_id': self.student.pk},
            ),
            params,
            HTTP_ACCEPT='application/pdf, application/json',
        )
        self.assertEqual(admin_response.status_code, 200)
        self.assertEqual(admin_response['Content-Type'], 'application/pdf')

    def test_report_card_pdf_paginates_long_subject_lists(self):
        report = {
            'school': {
                'name': 'North School',
                'address': '1 Main Street',
                'email': 'north@example.com',
                'phone_number': '555-0100',
            },
            'student': {
                'name': 'Alex Student',
                'admission_number': 'A-100',
            },
            'academic_session': {'name': '2026/2027'},
            'term': {'name': 'First Term'},
            'class_room': {'name': 'SS 1'},
            'results': [
                {
                    'subject': f'Subject {index}',
                    'ca1': Decimal('15'),
                    'ca2': Decimal('18'),
                    'exam': Decimal('42'),
                    'total': Decimal('75'),
                    'grade': 'A',
                    'remark': 'Excellent',
                }
                for index in range(1, 41)
            ],
            'total_marks_obtained': Decimal('3000'),
            'total_possible_marks': Decimal('4000'),
            'average_percentage': Decimal('75.00'),
            'number_of_subjects': 40,
            'form_teacher_comment': 'Making good progress.',
            'principal_comment': 'Keep it up.',
        }

        pdf = create_report_card_pdf(report).getvalue()

        self.assertGreaterEqual(
            len(re.findall(rb'/Type\s*/Page\b', pdf)),
            2,
        )

    def test_period_list_and_comment_updates(self):
        list_response = self.client.get(
            reverse('reportcards:by-period'),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'class_room': self.class_room.pk,
            },
        )
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(len(list_response.data), 1)

        self.client.force_authenticate(user=self.admin_user)
        submitted_response = self.client.get(
            reverse('reportcards:submitted-results'),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'class_room': self.class_room.pk,
            },
        )
        self.assertEqual(submitted_response.status_code, 200)
        self.assertEqual(len(submitted_response.data), 1)

        missing_response = self.client.get(
            reverse('reportcards:missing-subject-scores'),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'class_room': self.class_room.pk,
            },
        )
        self.assertEqual(missing_response.status_code, 200)
        self.assertEqual(
            missing_response.data[0]['missing_required_subjects'][0]['name'],
            'English Language',
        )

        self.client.force_authenticate(user=self.user)
        comments_url = reverse(
            'reportcards:save-comments',
            kwargs={'student_id': self.student.pk},
        )
        teacher_response = self.client.patch(
            comments_url,
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'form_teacher_comment': 'Making good progress.',
            },
            format='json',
        )
        self.assertEqual(teacher_response.status_code, 200)
        self.assertEqual(
            teacher_response.data['form_teacher_comment'],
            'Making good progress.',
        )

        principal_response = self.client.patch(
            comments_url,
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'principal_comment': 'Keep it up.',
            },
            format='json',
        )
        self.assertEqual(principal_response.status_code, 403)

        staff_user = get_user_model().objects.create_user(
            username='principal',
            password='test-password',
            is_staff=True,
        )
        Teacher.objects.create(
            user=staff_user,
            school=self.school,
            first_name='Pat',
            last_name='Principal',
            email='pat@example.com',
            phone_number='555-0198',
            employee_number='P-100',
        )
        self.client.force_authenticate(user=staff_user)
        principal_response = self.client.patch(
            comments_url,
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'principal_comment': 'Keep it up.',
            },
            format='json',
        )
        self.assertEqual(principal_response.status_code, 200)
        self.assertEqual(
            principal_response.data['principal_comment'],
            'Keep it up.',
        )

    def test_unassigned_teacher_cannot_view_student_report(self):
        other_user = get_user_model().objects.create_user(
            username='otherteacher',
            password='test-password',
        )
        self.client.force_authenticate(user=other_user)
        response = self.client.get(
            reverse(
                'reportcards:student-preview',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
            },
        )
        self.assertEqual(response.status_code, 403)

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        KIVO_SITE_URL='https://kivo.example',
    )
    def test_admin_must_approve_all_required_results_before_publication(self):
        self.student.email = 'alex@example.com'
        self.student.save(update_fields=('email',))
        report_card = ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.SUBMITTED,
        )
        self.client.force_authenticate(user=self.admin_user)
        url = reverse(
            'reportcards:approve-report-card',
            kwargs={'student_id': self.student.pk},
        )
        payload = {
            'academic_session': self.session.pk,
            'term': self.term.pk,
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertTrue(response.data['unapproved_required_subjects'])
        self.client.force_authenticate(user=self.student_user)
        unpublished = self.client.get(
            reverse('reportcards:my-published-report'),
            payload,
        )
        self.assertEqual(unpublished.status_code, 404)
        self.client.force_authenticate(user=self.admin_user)

        for subject in (self.math, self.biology, self.english):
            result = SubjectResult.objects.get(
                student=self.student, subject=subject
            )
            if result.status == SubjectResult.Status.DRAFT:
                result.ca1 = Decimal('10')
                result.ca2 = Decimal('10')
                result.exam_score = Decimal('30')
            result.status = SubjectResult.Status.APPROVED
            result.save()

        approved = self.client.post(url, payload, format='json')
        self.assertEqual(approved.status_code, 200)
        report_card.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.APPROVED)
        self.assertEqual(report_card.approved_by, self.admin_user)
        self.assertIsNotNone(report_card.approved_at)

        publish_url = reverse(
            'reportcards:publish-report-card',
            kwargs={'student_id': self.student.pk},
        )
        published = self.client.post(
            publish_url, payload, format='json'
        )
        self.assertEqual(published.status_code, 200)
        report_card.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.PUBLISHED)
        self.assertEqual(report_card.published_by, self.admin_user)
        self.assertIsNotNone(report_card.published_at)

        self.client.force_authenticate(user=self.student_user)
        own_report = self.client.get(
            reverse('reportcards:my-published-report'),
            payload,
        )
        self.assertEqual(own_report.status_code, 200)
        self.assertEqual(own_report.data['student']['id'], self.student.pk)
        delivery = EmailDelivery.objects.get(report_card=report_card)
        self.assertEqual(delivery.status, EmailDelivery.Status.SENT)
        self.assertEqual(delivery.recipient_email, 'alex@example.com')

    @override_settings(EMAIL_BACKEND='notifications.tests.FailingEmailBackend')
    def test_email_failure_does_not_undo_report_publication(self):
        self.student.email = 'alex@example.com'
        self.student.save(update_fields=('email',))
        for result in SubjectResult.objects.filter(student=self.student):
            result.ca1 = Decimal('10')
            result.ca2 = Decimal('10')
            result.exam_score = Decimal('30')
            result.status = SubjectResult.Status.SUBMITTED
            result.save()
        for result in SubjectResult.objects.filter(student=self.student):
            result.status = SubjectResult.Status.APPROVED
            result.save()
        report_card = ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.APPROVED,
            approved_by=self.admin_user,
            approved_at=timezone.now(),
        )
        self.client.force_authenticate(user=self.admin_user)

        response = self.client.post(
            reverse(
                'reportcards:publish-report-card',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200, response.data)
        report_card.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.PUBLISHED)
        delivery = EmailDelivery.objects.get(report_card=report_card)
        self.assertEqual(delivery.status, EmailDelivery.Status.FAILED)

    def test_approving_report_approves_completed_submitted_subject_results(self):
        report_card = ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.SUBMITTED,
        )
        for subject in (self.math, self.biology, self.english):
            result = SubjectResult.objects.get(student=self.student, subject=subject)
            result.ca1 = Decimal('10')
            result.ca2 = Decimal('10')
            result.exam_score = Decimal('30')
            result.status = SubjectResult.Status.SUBMITTED
            result.save()

        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse(
                'reportcards:approve-report-card',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            SubjectResult.objects.filter(
                student=self.student,
                academic_session=self.session,
                term=self.term,
                status=SubjectResult.Status.APPROVED,
            ).count(),
            3,
        )
        report_card.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.APPROVED)

    def test_returning_report_resets_results_for_teacher_correction(self):
        report_card = ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.SUBMITTED,
        )
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse(
                'reportcards:return-report-card',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
                'reason': 'Please verify the scores.',
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        report_card.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.DRAFT)
        self.assertEqual(report_card.return_comment, 'Please verify the scores.')
        self.assertFalse(
            SubjectResult.objects.filter(
                student=self.student,
                status__in=(
                    SubjectResult.Status.SUBMITTED,
                    SubjectResult.Status.APPROVED,
                ),
            ).exists()
        )

    def test_score_change_after_publication_requires_report_approval_again(self):
        report_card = ReportCard.objects.create(
            student=self.student,
            academic_session=self.session,
            term=self.term,
            status=ReportCard.Status.APPROVED,
            approved_by=self.admin_user,
            approved_at=timezone.now(),
        )
        report_card.status = ReportCard.Status.PUBLISHED
        report_card.published_by = self.admin_user
        report_card.published_at = timezone.now()
        report_card.save()

        result = SubjectResult.objects.get(
            student=self.student, subject=self.biology
        )
        result.ca1 = Decimal('11')
        result.save()

        report_card.refresh_from_db()
        result.refresh_from_db()
        self.assertEqual(report_card.status, ReportCard.Status.SUBMITTED)
        self.assertIsNone(report_card.approved_by)
        self.assertIsNone(report_card.published_by)
        self.assertEqual(result.status, SubjectResult.Status.SUBMITTED)
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.post(
            reverse(
                'reportcards:publish-report-card',
                kwargs={'student_id': self.student.pk},
            ),
            {
                'academic_session': self.session.pk,
                'term': self.term.pk,
            },
            format='json',
        )
        self.assertEqual(response.status_code, 400)
