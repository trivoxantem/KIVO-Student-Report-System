from decimal import Decimal

from academics.models import ClassSubject, StudentEnrollment
from results.models import SubjectResult
from .models import ReportCard


def get_required_subject_gaps(student, academic_session, term):
    enrollment = StudentEnrollment.objects.get(
        student=student, academic_session=academic_session
    )
    required_subjects = list(
        ClassSubject.objects.filter(class_room=enrollment.class_room)
        .select_related('subject')
        .order_by('subject__name')
    )
    results_by_subject = {
        result.subject_id: result
        for result in SubjectResult.objects.filter(
            student=student,
            class_room=enrollment.class_room,
            academic_session=academic_session,
            term=term,
        )
    }
    missing = []
    unapproved = []
    for class_subject in required_subjects:
        subject = class_subject.subject
        result = results_by_subject.get(subject.pk)
        details = {
            'id': subject.pk,
            'name': subject.name,
            'subject_code': subject.subject_code,
        }
        if result is None or result.status == SubjectResult.Status.DRAFT:
            missing.append(details)
        if result is None or result.status != SubjectResult.Status.APPROVED or any(
            score is None for score in (
                result.ca1,
                result.ca2,
                result.exam_score,
                result.total_score,
            )
        ):
            unapproved.append(details)
    return missing, unapproved


def build_report_card(student, academic_session, term):
    enrollment = StudentEnrollment.objects.select_related(
        'class_room', 'class_room__school'
    ).get(student=student, academic_session=academic_session)
    class_room = enrollment.class_room
    results = list(
        SubjectResult.objects.filter(
            student=student,
            class_room=class_room,
            academic_session=academic_session,
            term=term,
            status__in=(
                SubjectResult.Status.SUBMITTED,
                SubjectResult.Status.APPROVED,
            ),
        ).select_related('subject').order_by('subject__name')
    )
    missing_subjects, unapproved_subjects = get_required_subject_gaps(
        student, academic_session, term
    )
    marks_obtained = sum(
        (result.total_score or Decimal('0') for result in results),
        Decimal('0'),
    )
    possible_marks = Decimal(100 * len(results))
    average = (
        (marks_obtained / possible_marks * Decimal(100)).quantize(
            Decimal('0.01')
        )
        if possible_marks
        else None
    )
    report_card = ReportCard.objects.filter(
        student=student,
        academic_session=academic_session,
        term=term,
    ).first()
    school = student.school

    return {
        'report_card_id': report_card.pk if report_card else None,
        'report_card_status': (
            report_card.status if report_card else ReportCard.Status.DRAFT
        ),
        'updated_at': report_card.updated_at if report_card else None,
        'school': {
            'name': school.name,
            'logo': school.logo.url if school.logo else None,
            'address': school.address,
            'email': school.email,
            'phone_number': school.phone_number,
        },
        'student': {
            'id': student.pk,
            'name': ' '.join(
                part for part in (
                    student.first_name,
                    student.middle_name,
                    student.last_name,
                ) if part
            ),
            'admission_number': student.admission_number,
        },
        'class_room': {
            'id': class_room.pk,
            'name': class_room.name,
            'section': class_room.section,
        },
        'academic_session': {
            'id': academic_session.pk,
            'name': academic_session.name,
        },
        'term': {
            'id': term.pk,
            'name': term.name,
        },
        'results': [
            {
                'id': result.pk,
                'subject_id': result.subject_id,
                'subject': result.subject.name,
                'subject_code': result.subject.subject_code,
                'ca1': result.ca1,
                'ca2': result.ca2,
                'exam': result.exam_score,
                'total': result.total_score,
                'grade': result.grade,
                'remark': result.remark,
                'status': result.status,
                'updated_at': result.updated_at,
            }
            for result in results
        ],
        'total_marks_obtained': marks_obtained,
        'total_possible_marks': possible_marks,
        'average_percentage': average,
        'number_of_subjects': len(results),
        'required_subjects_count': ClassSubject.objects.filter(
            class_room=class_room
        ).count(),
        'missing_required_subjects': missing_subjects,
        'unapproved_required_subjects': unapproved_subjects,
        'form_teacher_comment': (
            report_card.form_teacher_comment if report_card else ''
        ),
        'principal_comment': report_card.principal_comment if report_card else '',
        'return_comment': report_card.return_comment if report_card else '',
    }
