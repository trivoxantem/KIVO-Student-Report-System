import { formatDistanceToNow } from "date-fns";

export const SCHOOL = {
  name: "Greenfield Academy",
  motto: "Knowledge · Integrity · Vision",
  address: "12 Cedar Grove, Ikeja, Lagos",
  phone: "+234 802 145 7788",
  email: "results@greenfieldacademy.ng",
};

export const DEMO_ADMIN = { name: "Mrs. Folake Adebayo", title: "School Administrator" };
export const DEMO_TEACHER = "Mrs. Ngozi Eze";
export const DEMO_STUDENT_ADMISSION = "GF/2022/021";

export const TERMS = ["First Term", "Second Term", "Third Term"];

export const CURRENT = { session: "2025/2026", term: "First Term" };
export const PREVIOUS = { session: "2024/2025", term: "Third Term" };

export const DEFAULT_GRADING = [
  { min: 70, max: 100, grade: "A", remark: "Excellent" },
  { min: 60, max: 69, grade: "B", remark: "Very good" },
  { min: 50, max: 59, grade: "C", remark: "Good" },
  { min: 40, max: 49, grade: "D", remark: "Pass" },
  { min: 0, max: 39, grade: "F", remark: "Fail" },
];

export const gradeFor = (total, grading = DEFAULT_GRADING) => {
  if (total === "" || total === null || total === undefined || Number.isNaN(Number(total))) {
    return { grade: "—", remark: "—" };
  }
  const value = Number(total);
  const bands = [...(grading?.length ? grading : DEFAULT_GRADING)].sort((a, b) => b.min - a.min);
  const hit = bands.find((b) => value >= Number(b.min) && value <= Number(b.max));
  return hit
    ? { grade: hit.grade, remark: hit.remark }
    : { grade: "—", remark: "—" };
};

export const totalOf = (r) =>
  Number(r.ca1 || 0) + Number(r.ca2 || 0) + Number(r.exam || 0);

export const averageOf = (results = []) =>
  results.length
    ? results.reduce((sum, r) => sum + Number(r.total || 0), 0) / results.length
    : 0;

export const fmt = (n, digits = 1) => Number(n || 0).toFixed(digits);

export const termIndex = (term) => TERMS.indexOf(term);

export const sortCards = (cards = []) =>
  [...cards].sort((a, b) => {
    if (a.session !== b.session) return a.session < b.session ? 1 : -1;
    return termIndex(b.term) - termIndex(a.term);
  });

export const timeAgo = (iso) => {
  if (!iso) return "";
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
};

export const initialsOf = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

export const teacherCommentFor = (avg) => {
  if (avg >= 80) return "An outstanding term. Consistent effort across every subject — keep this standard.";
  if (avg >= 70) return "A very good result. With a little more attention to weaker subjects, the top band is within reach.";
  if (avg >= 60) return "A steady performance this term. More revision before tests will lift the average.";
  if (avg >= 50) return "A fair result. Effort in class needs to be matched with consistent home study.";
  return "Below expectation this term. A structured study plan and extra lessons are recommended.";
};

export const principalCommentFor = (avg) => {
  if (avg >= 80) return "Excellent result — promoted to the next class. The school is proud of this performance.";
  if (avg >= 70) return "Very good result. Promoted to the next class; keep up the diligence.";
  if (avg >= 60) return "A good result. Promoted to the next class with a recommendation to strengthen weaker subjects.";
  if (avg >= 50) return "Satisfactory result. Promoted to the next class on the condition of improved study habits.";
  if (avg >= 40) return "A pass. Promoted on probation — the next term must show clear improvement.";
  return "Result does not meet promotion requirements. Please see the principal with a guardian.";
};

export const STATUS_ORDER = ["draft", "submitted", "approved", "published"];

export const scoreIsValid = (field, value) => {
  if (value === "" || value === null || value === undefined) return true;
  const n = Number(value);
  const max = field === "exam" ? 60 : 20;
  return !Number.isNaN(n) && n >= 0 && n <= max;
};