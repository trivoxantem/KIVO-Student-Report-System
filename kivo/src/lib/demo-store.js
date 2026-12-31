import { DEFAULT_GRADING, gradeFor } from "@/lib/demo";

const session = "2025/2026";
const term = "First Term";
const teachers = [
  {
    id: "teacher-1",
    full_name: "Mrs. Ngozi Eze",
    email: "ngozi.eze@greenfieldacademy.ng",
    subjects: ["Mathematics", "Basic Science"],
    classes: ["JSS 1", "JSS 2"],
  },
  {
    id: "teacher-2",
    full_name: "Mr. Tunde Bello",
    email: "tunde.bello@greenfieldacademy.ng",
    subjects: ["English Language", "Social Studies"],
    classes: ["JSS 1", "SS 1"],
  },
];

const students = [
  { id: "student-1", full_name: "Amara Okafor", admission_no: "GF/2022/021", class_name: "JSS 1", gender: "Female", guardian_phone: "+234 802 111 0021" },
  { id: "student-2", full_name: "Chidi Eze", admission_no: "GF/2022/022", class_name: "JSS 1", gender: "Male", guardian_phone: "+234 802 111 0022" },
  { id: "student-3", full_name: "Zainab Yusuf", admission_no: "GF/2021/014", class_name: "JSS 2", gender: "Female", guardian_phone: "+234 802 111 0014" },
  { id: "student-4", full_name: "Emeka Nwosu", admission_no: "GF/2020/008", class_name: "SS 1", gender: "Male", guardian_phone: "+234 802 111 0008" },
];

const classes = [
  { id: "class-1", name: "JSS 1", class_teacher: "Mrs. Ngozi Eze", room: "Block A · Room 1" },
  { id: "class-2", name: "JSS 2", class_teacher: "Mrs. Ngozi Eze", room: "Block A · Room 2" },
  { id: "class-3", name: "SS 1", class_teacher: "Mr. Tunde Bello", room: "Block B · Room 1" },
];

const subjects = [
  { id: "subject-1", name: "Basic Science", code: "BSC", classes: ["JSS 1", "JSS 2"] },
  { id: "subject-2", name: "English Language", code: "ENG", classes: ["JSS 1", "JSS 2", "SS 1"] },
  { id: "subject-3", name: "Mathematics", code: "MTH", classes: ["JSS 1", "JSS 2", "SS 1"] },
  { id: "subject-4", name: "Social Studies", code: "SOS", classes: ["JSS 1", "JSS 2"] },
];

const sessions = [
  { id: "session-1", name: session, start_date: "2025-09-08", end_date: "2026-07-17", is_current: true },
  { id: "session-2", name: "2024/2025", start_date: "2024-09-09", end_date: "2025-07-18", is_current: false },
];

const results = students.flatMap((student, studentIndex) => {
  const status = ["published", "approved", "submitted", "draft"][studentIndex];
  const eligibleSubjects = subjects.filter((subjectRecord) => subjectRecord.classes.includes(student.class_name));
  return eligibleSubjects.map((subjectRecord, subjectIndex) => {
    const ca1 = 14 + ((studentIndex + subjectIndex) % 6);
    const ca2 = 13 + ((studentIndex * 2 + subjectIndex) % 7);
    const exam = 42 + ((studentIndex * 3 + subjectIndex * 2) % 17);
    const total = ca1 + ca2 + exam;
    const { grade, remark } = gradeFor(total);
    return {
      id: `result-${student.id}-${subjectRecord.id}`,
      student_id: student.id,
      student_name: student.full_name,
      admission_no: student.admission_no,
      class_name: student.class_name,
      subject: subjectRecord.name,
      session,
      term,
      ca1,
      ca2,
      exam,
      total,
      grade,
      remark,
      teacher_name: teachers.find((teacher) => teacher.subjects.includes(subjectRecord.name))?.full_name || teachers[0].full_name,
      status,
      updated_date: new Date(Date.UTC(2025, 8, 10 + studentIndex, 9, subjectIndex)).toISOString(),
    };
  });
});

const reportCards = students.map((student, studentIndex) => {
  const studentResults = results.filter((result) => result.student_id === student.id);
  const totalScore = studentResults.reduce((sum, result) => sum + result.total, 0);
  const average = studentResults.length ? Math.round((totalScore / studentResults.length) * 10) / 10 : 0;
  return {
    id: `report-card-${student.id}`,
    student_id: student.id,
    student_name: student.full_name,
    admission_no: student.admission_no,
    class_name: student.class_name,
    session,
    term,
    average,
    total_score: totalScore,
    subject_count: studentResults.length,
    status: ["published", "approved", "submitted", "draft"][studentIndex],
    teacher_comment: "A steady performance this term. Keep up the good work.",
    principal_comment: studentIndex === 0 ? "Very good result. Promoted to the next class." : "",
  };
});

const collections = {
  AcademicSession: sessions,
  GradingScale: [{ id: "grading-1", name: "School grading scale", ranges: DEFAULT_GRADING }],
  ReportCard: reportCards,
  Result: results,
  SchoolClass: classes,
  Student: students,
  Subject: subjects,
  Teacher: teachers,
};

let generatedId = 0;

function matches(record, query = {}) {
  return Object.entries(query).every(([key, expected]) => {
    if (expected && typeof expected === "object" && "$in" in expected) {
      return expected.$in.includes(record[key]);
    }
    return record[key] === expected;
  });
}

function makeEntity(name) {
  const records = collections[name];

  return {
    async filter(query = {}, options = {}) {
      let items = records.filter((record) => matches(record, query));
      if (options.sort) {
        const descending = options.sort.startsWith("-");
        const field = descending ? options.sort.slice(1) : options.sort;
        items = [...items].sort((left, right) => {
          const a = left[field] ?? "";
          const b = right[field] ?? "";
          const order = typeof a === "number" && typeof b === "number"
            ? a - b
            : String(a).localeCompare(String(b));
          return descending ? -order : order;
        });
      }
      return { items: items.slice(0, options.limit ?? items.length) };
    },
    async get(id) {
      return records.find((record) => record.id === id) ?? null;
    },
    async count(query = {}) {
      return records.filter((record) => matches(record, query)).length;
    },
    async aggregate({ query = {}, groupBy, avg = [] } = {}) {
      const groups = new Map();
      records.filter((record) => matches(record, query)).forEach((record) => {
        const key = record[groupBy] ?? "";
        const group = groups.get(key) ?? { [groupBy]: key, count: 0, records: [] };
        group.count += 1;
        group.records.push(record);
        groups.set(key, group);
      });
      const rows = [...groups.values()].map((group) => {
        const row = { [groupBy]: group[groupBy], count: group.count };
        avg.forEach((field) => {
          row[`avg_${field}`] =
            group.records.reduce((sum, record) => sum + Number(record[field] || 0), 0) / group.count;
        });
        return row;
      });
      return { rows };
    },
    async create(values) {
      const record = { ...values, id: `${name.toLowerCase()}-${Date.now()}-${++generatedId}` };
      records.push(record);
      return record;
    },
    async update(id, values) {
      const index = records.findIndex((record) => record.id === id);
      if (index < 0) throw new Error(`${name} record not found: ${id}`);
      records[index] = { ...records[index], ...values };
      return records[index];
    },
    async updateMany(query, update) {
      const values = update.$set ?? update;
      return Promise.all(
        records.filter((record) => matches(record, query)).map((record) => this.update(record.id, values))
      );
    },
    async delete(id) {
      const index = records.findIndex((record) => record.id === id);
      if (index < 0) throw new Error(`${name} record not found: ${id}`);
      return records.splice(index, 1)[0];
    },
    async bulkCreate(valuesList) {
      return Promise.all(valuesList.map((values) => this.create(values)));
    },
    async bulkUpdate(valuesList) {
      return Promise.all(valuesList.map(({ id, ...values }) => this.update(id, values)));
    },
  };
}

export const demoStore = Object.fromEntries(
  Object.keys(collections).map((name) => [name, makeEntity(name)])
);
