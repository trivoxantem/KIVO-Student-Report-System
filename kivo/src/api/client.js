const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");
const SERVER_API_ORIGIN = (
  import.meta.env.VITE_DJANGO_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
const TOKEN_KEY = "kivo-api-token";

export class ApiError extends Error {
  constructor(message, statusCode = 0, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = statusCode;
    this.data = data;
  }
}

function readToken() {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(TOKEN_KEY) || "";
}

function errorMessage(data, fallback) {
  if (typeof data === "string" && data.trim() && !data.trimStart().startsWith("<")) {
    return data;
  }
  if (data?.detail) return String(data.detail);
  if (data && typeof data === "object") {
    const messages = Object.entries(data).flatMap(([field, errors]) => {
      const values = Array.isArray(errors) ? errors : [errors];
      return values.map((value) =>
        field === "non_field_errors" ? String(value) : `${field}: ${value}`
      );
    });
    if (messages.length) return messages.join(" ");
  }
  return fallback;
}

function makeUrl(path, params) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(
    `${API_BASE_URL}${normalizedPath}`,
    import.meta.env.SSR ? SERVER_API_ORIGIN : window.location.origin
  );
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
}

async function request(path, options = {}) {
  const {
    method = "GET",
    params,
    body,
    headers = {},
    signal,
    responseType = "json",
  } = options;
  const requestHeaders = new Headers(headers);
  requestHeaders.set(
    "Accept",
    responseType === "blob" ? "application/pdf, application/json" : "application/json"
  );
  const token = readToken();
  if (token) requestHeaders.set("Authorization", `Token ${token}`);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    requestHeaders.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(makeUrl(path, params), {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      credentials: "include",
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(
      "Could not reach Django. Check that the backend is running and the API URL is correct."
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const data = response.status === 204
    ? null
    : response.ok && responseType === "blob"
      ? await response.blob()
    : contentType.includes("application/json")
      ? await response.json()
      : await response.text();
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.sessionStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("kivo-auth-expired"));
    }
    throw new ApiError(
      `HTTP ${response.status}: ${errorMessage(data, "Request failed.")}`,
      response.status,
      data
    );
  }
  return data;
}

function queryStringParams(params) {
  return Object.fromEntries(
    Object.entries(params || {}).filter(([, value]) =>
      value !== undefined && value !== null && value !== ""
    )
  );
}

export function normalizeReportCard(card) {
  const studentName = card.student?.name || "";
  const sessionName = card.academic_session?.name || "";
  const termName = card.term?.name || "";
  return {
    ...card,
    id: card.report_card_id || `${card.student?.id}-${card.academic_session?.id}-${card.term?.id}`,
    student_id: String(card.student?.id || ""),
    student_name: studentName,
    full_name: studentName,
    admission_no: card.student?.admission_number || "",
    class_name: [card.class_room?.name, card.class_room?.section]
      .filter(Boolean)
      .join(" "),
    session: sessionName,
    session_id: card.academic_session?.id,
    term: termName,
    term_id: card.term?.id,
    average: card.average_percentage,
    total_score: card.total_marks_obtained,
    total_possible_marks: card.total_possible_marks,
    subject_count: card.number_of_subjects,
    status: card.report_card_status,
    updated_date: card.updated_at,
    teacher_comment: card.form_teacher_comment,
    results: (card.results || []).map((result, index) => ({
      ...result,
      id: result.id || `${card.student?.id}-${result.subject_id || index}`,
      subject: result.subject,
      exam: result.exam,
      total: result.total,
    })),
  };
}

function normalizeStudent(student) {
  return {
    ...student,
    id: String(student.id),
    full_name: student.full_name,
    admission_no: student.admission_no,
    class_room_id: student.class_room_id == null ? "" : String(student.class_room_id),
  };
}

function normalizeClass(classRoom) {
  return {
    ...classRoom,
    id: String(classRoom.id),
    class_teacher: "",
    room: classRoom.section || "",
  };
}

function normalizeSubject(subject) {
  return {
    ...subject,
    id: String(subject.id),
    code: subject.subject_code,
    classes: (subject.class_rooms || []).map((item) =>
      `${item.name}${item.section ? ` ${item.section}` : ""}`
    ),
    class_ids: (subject.class_rooms || []).map((item) => String(item.id)),
  };
}

function normalizeTeacher(teacher) {
  return {
    ...teacher,
    id: String(teacher.id),
    full_name: teacher.full_name,
    classes: teacher.assigned_classes || [],
    subjects: teacher.assigned_subjects || [],
    class_ids: (teacher.assigned_class_ids || []).map(String),
    subject_ids: (teacher.assigned_subject_ids || []).map(String),
  };
}

function normalizeResult(result, subjectName = "") {
  return {
    ...result,
    id: String(result.id),
    student_id: String(result.student),
    subject_id: String(result.subject),
    subject: subjectName,
    ca1: result.ca1,
    ca2: result.ca2,
    exam: result.exam_score,
    total: result.total_score,
    updated_date: result.updated_at,
  };
}

export const api = {
  login: async (credentials, password) => {
    const body = typeof credentials === "string"
      ? { username: credentials, password }
      : credentials;
    const result = await request("/auth/token/", {
      method: "POST",
      body,
    });
    window.sessionStorage.setItem(TOKEN_KEY, result.token);
    return result;
  },
  logout: async () => {
    try {
      await request("/auth/logout/", { method: "POST", body: {} });
    } finally {
      window.sessionStorage.removeItem(TOKEN_KEY);
    }
  },
  currentUser: () => request("/auth/me/"),
  emailDeliveryStatus: (school) =>
    request("/notifications/email-status/", { params: { school } }),
  createAnnouncement: (values) =>
    request("/notifications/announcements/", { method: "POST", body: values }),
  activateAccount: (uid, token, password) =>
    request("/auth/activate/", {
      method: "POST",
      body: { uid, token, password },
    }),
  schools: () => request("/schools/"),
  updateSchoolLogo: (schoolId, formData) =>
    request(`/schools/${schoolId}/logo/`, {
      method: "PATCH",
      body: formData,
    }),
  publicSchools: () => request("/auth/schools/"),
  submitSchoolApplication: (values) =>
    request("/school-applications/", { method: "POST", body: values }),
  platformSchoolApplications: (status) =>
    request("/platform/school-applications/", { params: { status } }),
  approveSchoolApplication: (id) =>
    request(`/platform/school-applications/${id}/approve/`, {
      method: "POST",
      body: {},
    }),
  rejectSchoolApplication: (id, reason) =>
    request(`/platform/school-applications/${id}/reject/`, {
      method: "POST",
      body: { reason },
    }),
  schoolAdminActivationLink: (id) =>
    request(`/platform/school-applications/${id}/activation-link/`, {
      method: "POST",
      body: {},
    }),
  sessions: () => request("/sessions/"),
  createSession: (values) =>
    request("/sessions/", { method: "POST", body: values }),
  updateSession: (id, values) =>
    request(`/sessions/${id}/`, { method: "PATCH", body: values }),
  deleteSession: (id) =>
    request(`/sessions/${id}/`, { method: "DELETE" }),
  createTerm: (sessionId, values) =>
    request(`/sessions/${sessionId}/terms/`, { method: "POST", body: values }),
  updateTerm: (sessionId, termId, values) =>
    request(`/sessions/${sessionId}/terms/${termId}/`, {
      method: "PATCH",
      body: values,
    }),
  students: (params = {}) => request("/students/", { params }),
  createStudent: (values) =>
    request("/students/", { method: "POST", body: values }),
  updateStudent: (id, values) =>
    request(`/students/${id}/`, { method: "PATCH", body: values }),
  studentInvitation: (id) =>
    request(`/students/${id}/invitation/`, { method: "POST", body: {} }),
  teachers: (params = {}) => request("/teachers/", { params }),
  createTeacher: (values) =>
    request("/teachers/", { method: "POST", body: values }),
  updateTeacher: (id, values) =>
    request(`/teachers/${id}/`, { method: "PATCH", body: values }),
  teacherInvitation: (id) =>
    request(`/teachers/${id}/invitation/`, { method: "POST", body: {} }),
  teacher: () => request("/teachers/me/"),
  teacherAssignments: (academicSession) =>
    request("/teachers/me/assignments/", {
      params: { academic_session: academicSession },
    }),
  teacherResults: (params = {}) => request("/results/teacher/", { params }),
  classes: (params = {}) => request("/classes/", { params }),
  createClass: (values) =>
    request("/classes/create/", { method: "POST", body: values }),
  updateClass: (id, values) =>
    request(`/classes/${id}/`, { method: "PATCH", body: values }),
  deleteClass: (id) => request(`/classes/${id}/`, { method: "DELETE" }),
  subjects: (params = {}) => request("/subjects/", { params }),
  createSubject: (values) =>
    request("/subjects/create/", { method: "POST", body: values }),
  updateSubject: (id, values) =>
    request(`/subjects/${id}/`, { method: "PATCH", body: values }),
  deleteSubject: (id) => request(`/subjects/${id}/`, { method: "DELETE" }),
  classStudents: (classRoomId, subjectId, academicSession) =>
    request(`/results/classes/${classRoomId}/students/`, {
      params: { subject: subjectId, academic_session: academicSession },
    }),
  scores: async ({ classRoom, subject, academicSession, term }, subjectName = "") => {
    const data = await request("/results/scores/", {
      params: {
        class_room: classRoom,
        subject,
        academic_session: academicSession,
        term,
      },
    });
    return data.map((result) => normalizeResult(result, subjectName));
  },
  saveDrafts: (scope, scores) =>
    request("/results/drafts/", {
      method: "POST",
      body: {
        class_room: scope.classRoom,
        subject: scope.subject,
        academic_session: scope.academicSession,
        term: scope.term,
        scores,
      },
    }),
  submitResults: (scope, studentIds) =>
    request("/results/submit/", {
      method: "POST",
      body: {
        class_room: scope.classRoom,
        subject: scope.subject,
        academic_session: scope.academicSession,
        term: scope.term,
        student_ids: studentIds,
      },
    }),
  reportCards: async (params) => {
    const data = await request("/report-cards/", { params });
    return data.map(normalizeReportCard);
  },
  reportCardPreview: async (studentId, academicSession, term) => {
    const data = await request(`/report-cards/students/${studentId}/preview/`, {
      params: { academic_session: academicSession, term },
    });
    return normalizeReportCard(data);
  },
  myPublishedReports: async (params = {}) => {
    const data = await request("/report-cards/students/me/", { params });
    return Array.isArray(data) ? data.map(normalizeReportCard) : normalizeReportCard(data);
  },
  myPublishedReportPdf: (academicSession, term) =>
    request("/report-cards/students/me/pdf/", {
      params: { academic_session: academicSession, term },
      responseType: "blob",
    }),
  reportCardPdf: (studentId, academicSession, term) =>
    request(`/report-cards/students/${studentId}/pdf/`, {
      params: { academic_session: academicSession, term },
      responseType: "blob",
    }),
  submittedResults: (params) =>
    request("/report-cards/submitted-results/", { params }),
  missingScores: (params) =>
    request("/report-cards/missing-subject-scores/", { params }),
  saveComments: (studentId, values) =>
    request(`/report-cards/students/${studentId}/comments/`, {
      method: "PATCH",
      body: values,
    }),
  approveReport: (studentId, academicSession, term) =>
    request(`/report-cards/students/${studentId}/approve/`, {
      method: "POST",
      body: { academic_session: academicSession, term },
    }),
  publishReport: (studentId, academicSession, term) =>
    request(`/report-cards/students/${studentId}/publish/`, {
      method: "POST",
      body: { academic_session: academicSession, term },
    }),
  returnReport: (studentId, academicSession, term, reason) =>
    request(`/report-cards/students/${studentId}/return/`, {
      method: "POST",
      body: { academic_session: academicSession, term, reason },
    }),
  reportCardsByPeriod: (params) =>
    request("/report-cards/", { params: queryStringParams(params) }),
};

export {
  normalizeClass,
  normalizeResult,
  normalizeStudent,
  normalizeSubject,
  normalizeTeacher,
};
