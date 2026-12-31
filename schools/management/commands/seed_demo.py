from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import get_random_string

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


class Command(BaseCommand):
    help = 'Create or update fictional KIVO demo data and demo accounts.'

    password_length = 20

    student_names = (
        ('Amina', 'Adeyemi'),
        ('Tunde', 'Okafor'),
        ('Chiamaka', 'Bello'),
        ('Daniel', 'Eze'),
        ('Zainab', 'Ibrahim'),
        ('David', 'Olawale'),
        ('Ngozi', 'Afolayan'),
        ('Samuel', 'Nwosu'),
        ('Fatima', 'Yusuf'),
        ('Emeka', 'Balogun'),
        ('Grace', 'Udo'),
        ('Joshua', 'Obi'),
        ('Mariam', 'Ojo'),
        ('Michael', 'Danladi'),
        ('Ada', 'Sule'),
        ('Peter', 'Onyeka'),
        ('Khadija', 'Adewale'),
        ('Joseph', 'Ibe'),
        ('Esther', 'Garba'),
        ('Ifeanyi', 'Akinola'),
        ('Ruth', 'Abubakar'),
        ('Oluwaseun', 'Nwachukwu'),
        ('Hauwa', 'Ogunleye'),
        ('Kelechi', 'Musa'),
        ('Deborah', 'Umeh'),
        ('Ibrahim', 'Oni'),
        ('Victoria', 'Chukwu'),
        ('Yusuf', 'Adebayo'),
        ('Blessing', 'Nnamdi'),
        ('Musa', 'Ekanem'),
    )

    teacher_names = (
        ('Ada', 'Okafor'),
        ('Kunle', 'Bello'),
        ('Ngozi', 'Eze'),
        ('Ibrahim', 'Yusuf'),
        ('Tomiwa', 'Adebayo'),
        ('Grace', 'Nwosu'),
    )

    subject_data = (
        ('Mathematics', 'MTH'),
        ('English Language', 'ENG'),
        ('Biology', 'BIO'),
        ('Government', 'GOV'),
        ('Physics', 'PHY'),
        ('Chemistry', 'CHM'),
    )

    term_data = (
        ('First Term', date(2026, 9, 1), date(2026, 12, 18), True),
        ('Second Term', date(2027, 1, 5), date(2027, 4, 2), False),
        ('Third Term', date(2027, 4, 20), date(2027, 7, 15), False),
    )

    @transaction.atomic
    def handle(self, *args, **options):
        school = self._school()
        admin_user, admin_password = self._user(
            username='demo_admin',
            email='demo.admin@greenfield.example',
            first_name='Greenfield',
            last_name='Administrator',
            is_staff=True,
        )
        if school.admin_user_id in (None, admin_user.pk):
            school.admin_user = admin_user
        school.is_approved = True
        school.save(update_fields=('admin_user', 'is_approved'))
        teacher_user, teacher_password = self._user(
            username='demo_teacher',
            email='demo.teacher@greenfield.example',
            first_name=self.teacher_names[0][0],
            last_name=self.teacher_names[0][1],
        )
        student_user, student_password = self._user(
            username='demo_student',
            email='demo.student@greenfield.example',
            first_name=self.student_names[0][0],
            last_name=self.student_names[0][1],
        )

        session = self._session(school)
        terms = [self._term(session, *term_values) for term_values in self.term_data]
        classrooms = [
            self._classroom(school, name)
            for name in ('JSS 1', 'JSS 2', 'SS 1')
        ]
        subjects = [self._subject(school, *values) for values in self.subject_data]
        teachers = self._teachers(school, teacher_user)

        for classroom in classrooms:
            for subject_index, subject in enumerate(subjects):
                ClassSubject.objects.update_or_create(
                    class_room=classroom,
                    subject=subject,
                )
                TeacherAssignment.objects.update_or_create(
                    teacher=teachers[subject_index],
                    class_room=classroom,
                    subject=subject,
                    academic_session=session,
                )

        students = self._students(school, student_user)
        first_term = terms[0]
        for student_index, student in enumerate(students):
            classroom = classrooms[student_index // 10]
            StudentEnrollment.objects.update_or_create(
                student=student,
                academic_session=session,
                defaults={'class_room': classroom},
            )
            self._results_for_student(
                student_index,
                student,
                classroom,
                subjects,
                teachers,
                session,
                first_term,
                admin_user,
            )

        self.stdout.write(self.style.SUCCESS(
            'Seeded Greenfield Academy: 3 classes, 30 students, 6 teachers, '
            '6 subjects, 3 terms, assignments, enrollments, results, and report cards.'
        ))
        self._write_account('School Admin', 'demo_admin', admin_password)
        self._write_account('Teacher', 'demo_teacher', teacher_password)
        self._write_account('Student', 'demo_student', student_password)
        self.stdout.write(
            'Demo dashboard URLs: /admin, /teacher, and /student. '
            'The demo student has a published First Term report card.'
        )

    def _school(self):
        school, _ = School.objects.get_or_create(
            name='Greenfield Academy',
            defaults={
                'address': '12 Cedar Grove, Ikeja, Lagos',
                'email': 'office@greenfield.example',
                'phone_number': '+234 800 000 0000',
                'is_approved': True,
            },
        )
        school.address = '12 Cedar Grove, Ikeja, Lagos'
        school.email = 'office@greenfield.example'
        school.phone_number = '+234 800 000 0000'
        school.is_approved = True
        school.save()
        return school

    def _user(
        self,
        *,
        username,
        email,
        first_name,
        last_name,
        is_staff=False,
    ):
        user_model = get_user_model()
        user, created = user_model.objects.get_or_create(
            username=username,
            defaults={
                'email': email,
                'first_name': first_name,
                'last_name': last_name,
                'is_active': True,
                'is_staff': is_staff,
                'is_superuser': False,
            },
        )
        password = None
        if created or not user.has_usable_password():
            password = get_random_string(self.password_length)
            user.set_password(password)
        user.email = email
        user.first_name = first_name
        user.last_name = last_name
        user.is_active = True
        user.is_staff = is_staff
        user.is_superuser = False
        user.save()
        return user, password

    def _session(self, school):
        session, _ = AcademicSession.objects.update_or_create(
            school=school,
            name='2026/2027',
            defaults={
                'start_date': date(2026, 9, 1),
                'end_date': date(2027, 7, 15),
                'is_active': True,
            },
        )
        return session

    def _term(self, session, name, start_date, end_date, is_active):
        term, _ = Term.objects.update_or_create(
            academic_session=session,
            name=name,
            defaults={
                'start_date': start_date,
                'end_date': end_date,
                'is_active': is_active,
            },
        )
        return term

    def _classroom(self, school, name):
        classroom, _ = ClassRoom.objects.update_or_create(
            school=school,
            name=name,
            section='',
        )
        return classroom

    def _subject(self, school, name, subject_code):
        subject, _ = Subject.objects.update_or_create(
            school=school,
            subject_code=subject_code,
            defaults={'name': name},
        )
        return subject

    def _teachers(self, school, demo_teacher_user):
        teachers = []
        for index, (first_name, last_name) in enumerate(self.teacher_names):
            employee_number = f'GFA-T-{index + 1:03d}'
            email = f'{first_name.lower()}.{last_name.lower()}@greenfield.example'
            teacher = Teacher.objects.filter(
                school=school,
                employee_number=employee_number,
            ).first()
            if teacher is None and index == 0:
                teacher = Teacher.objects.filter(user=demo_teacher_user).first()
            if teacher is None:
                teacher = Teacher()
            teacher.school = school
            teacher.first_name = first_name
            teacher.last_name = last_name
            teacher.email = email
            teacher.phone_number = f'+234 801 000 {index + 1:04d}'
            teacher.employee_number = employee_number
            if index == 0:
                teacher.user = demo_teacher_user
            teacher.save()
            teachers.append(teacher)
        return teachers

    def _students(self, school, demo_student_user):
        students = []
        for index, (first_name, last_name) in enumerate(self.student_names):
            admission_number = f'GFA/2026/{index + 1:04d}'
            student = Student.objects.filter(
                school=school,
                admission_number=admission_number,
            ).first()
            if student is None and index == 0:
                student = Student.objects.filter(user=demo_student_user).first()
            if student is None:
                student = Student()
            student.school = school
            student.first_name = first_name
            student.middle_name = ''
            student.last_name = last_name
            student.admission_number = admission_number
            student.gender = 'Female' if index % 2 == 0 else 'Male'
            student.date_of_birth = date(
                2011 + index % 4,
                index % 12 + 1,
                index % 27 + 1,
            )
            if index == 0:
                student.user = demo_student_user
            student.save()
            students.append(student)
        return students

    def _results_for_student(
        self,
        student_index,
        student,
        classroom,
        subjects,
        teachers,
        session,
        term,
        admin_user,
    ):
        if student_index < 10:
            result_status = SubjectResult.Status.APPROVED
            report_status = ReportCard.Status.PUBLISHED
        elif student_index < 20:
            result_status = SubjectResult.Status.SUBMITTED
            report_status = ReportCard.Status.SUBMITTED
        else:
            result_status = SubjectResult.Status.DRAFT
            report_status = ReportCard.Status.DRAFT

        for subject_index, subject in enumerate(subjects):
            if result_status == SubjectResult.Status.DRAFT and subject_index >= 2:
                continue
            ca1 = Decimal(8 + (student_index + subject_index) % 13)
            ca2 = Decimal(9 + (student_index * 2 + subject_index) % 12)
            exam = Decimal(35 + (student_index + subject_index * 3) % 26)
            if result_status == SubjectResult.Status.DRAFT:
                ca2 = None
                exam = None
            self._result(
                student=student,
                subject=subject,
                classroom=classroom,
                teacher=teachers[subject_index],
                session=session,
                term=term,
                status=result_status,
                ca1=ca1,
                ca2=ca2,
                exam=exam,
            )

        report_card = ReportCard.objects.filter(
            student=student,
            academic_session=session,
            term=term,
        ).first()
        now = timezone.now()
        defaults = {
            'status': report_status,
            'form_teacher_comment': (
                'A positive and focused term. Keep building on this progress.'
                if report_status == ReportCard.Status.PUBLISHED
                else ''
            ),
            'principal_comment': (
                'Well done. Continue to work diligently.'
                if report_status == ReportCard.Status.PUBLISHED
                else ''
            ),
            'approved_by': (
                admin_user
                if report_status == ReportCard.Status.PUBLISHED
                else None
            ),
            'approved_at': (
                (report_card.approved_at if report_card else None) or now
                if report_status == ReportCard.Status.PUBLISHED
                else None
            ),
            'published_by': (
                admin_user
                if report_status == ReportCard.Status.PUBLISHED
                else None
            ),
            'published_at': (
                (report_card.published_at if report_card else None) or now
                if report_status == ReportCard.Status.PUBLISHED
                else None
            ),
        }
        if report_card is None:
            ReportCard.objects.create(
                student=student,
                academic_session=session,
                term=term,
                **defaults,
            )
        else:
            for field, value in defaults.items():
                setattr(report_card, field, value)
            report_card.save()

    def _result(
        self,
        *,
        student,
        subject,
        classroom,
        teacher,
        session,
        term,
        status,
        ca1,
        ca2,
        exam,
    ):
        result = SubjectResult.objects.filter(
            student=student,
            subject=subject,
            academic_session=session,
            term=term,
        ).first()
        if result is None:
            result = SubjectResult()
        result.student = student
        result.subject = subject
        result.class_room = classroom
        result.academic_session = session
        result.term = term
        result.teacher = teacher
        result.ca1 = ca1
        result.ca2 = ca2
        result.exam_score = exam
        result.status = status
        result.save()
        if result.status != status:
            result.status = status
            result.save()

    def _write_account(self, label, username, password):
        message = f'{label}: {username}'
        if password:
            message += f' (generated password: {password})'
        else:
            message += ' (existing password preserved)'
        self.stdout.write(message)
