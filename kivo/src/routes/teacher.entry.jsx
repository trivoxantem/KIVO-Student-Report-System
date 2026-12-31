import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Save,
  Send,
  Upload,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { api, normalizeStudent } from "@/api/client";
import PageHead from "@/components/PageHead";
import ScoreEntryTable from "@/components/ScoreEntryTable";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_GRADING } from "@/lib/demo";
import useCurrentSession from "@/hooks/useCurrentSession";

export const Route = createFileRoute("/teacher/entry")({
  validateSearch: (s) => ({
    class: s.class || undefined,
    subject: s.subject || undefined,
  }),
  head: () => ({ meta: [{ title: "Result entry — KIVO" }] }),
  component: ResultEntry,
});

const digits = (value, max) => String(value ?? "").replace(/[^0-9]/g, "").slice(0, max);

function ResultEntry() {
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  const fileRef = useRef(null);

  const { sessionId: currentSessionId } = useCurrentSession();
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [classRoomId, setClassRoomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [scores, setScores] = useState({});
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(null);
  const [importPreview, setImportPreview] = useState(null);

  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });
  const sessionRecord = sessionsQ.data?.find((item) => String(item.id) === String(sessionId));
  const terms = sessionRecord?.terms ?? [];
  const classesQ = useQuery({
    queryKey: ["TeacherAssignment", "entry", sessionId],
    queryFn: () => api.teacherAssignments(sessionId),
    enabled: Boolean(sessionId),
  });
  const assignments = classesQ.data ?? [];
  const assignedClasses = [...new Map(assignments.map((item) => [String(item.class_room), item])).values()];
  const classAssignment = assignedClasses.find((item) => String(item.class_room) === String(classRoomId));
  const assignedSubjects = assignments.filter(
    (item) => String(item.class_room) === String(classRoomId)
  );
  const subjectAssignment = assignedSubjects.find(
    (item) => String(item.subject) === String(subjectId)
  );
  const session = sessionRecord?.name || "";
  const term = terms.find((item) => String(item.id) === String(termId))?.name || "";
  const className = classAssignment
    ? `${classAssignment.class_name}${classAssignment.section ? ` ${classAssignment.section}` : ""}`
    : "";
  const subject = subjectAssignment?.subject_name || "";
  const teacherQ = useQuery({
    queryKey: ["Teacher", "me"],
    queryFn: api.teacher,
  });
  const teacherName = teacherQ.data?.full_name || "";

  const studentsQ = useQuery({
    queryKey: ["Student", "entry", classRoomId, subjectId, sessionId],
    queryFn: async () =>
      (await api.classStudents(classRoomId, subjectId, sessionId)).map(normalizeStudent),
    enabled: Boolean(classRoomId && subjectId && sessionId),
  });
  const resultsQ = useQuery({
    queryKey: ["Result", "entry", sessionId, termId, classRoomId, subjectId],
    queryFn: () => api.scores(
      { classRoom: classRoomId, subject: subjectId, academicSession: sessionId, term: termId },
      subject
    ),
    enabled: Boolean(classRoomId && subjectId && sessionId && termId),
  });

  const students = studentsQ.data ?? [];
  const grading = DEFAULT_GRADING;

  useEffect(() => {
    const sessions = sessionsQ.data ?? [];
    const picked = sessions.find((item) => String(item.id) === String(currentSessionId)) || sessions[0];
    if (!sessionId && picked) setSessionId(String(picked.id));
  }, [currentSessionId, sessionsQ.data, sessionId]);

  useEffect(() => {
    const match = search.class && assignedClasses.find(
      (item) => item.class_name === search.class ||
        `${item.class_name}${item.section ? ` ${item.section}` : ""}` === search.class
    );
    if ((!classRoomId || !assignedClasses.some((item) => String(item.class_room) === String(classRoomId))) && assignedClasses.length) {
      setClassRoomId(String(match?.class_room || assignedClasses[0].class_room));
      setSubjectId("");
    }
  }, [assignedClasses, classRoomId, search.class]);

  useEffect(() => {
    const match = search.subject && assignedSubjects.find(
      (item) => item.subject_name === search.subject
    );
    if ((!subjectId || !assignedSubjects.some((item) => String(item.subject) === String(subjectId))) && assignedSubjects.length) {
      setSubjectId(String(match?.subject || assignedSubjects[0].subject));
    }
  }, [assignedSubjects, subjectId, search.subject]);

  useEffect(() => {
    if (!terms.some((item) => String(item.id) === String(termId)) && terms.length) {
      const activeTerm = terms.find((item) => item.is_active) || terms[0];
      setTermId(String(activeTerm.id));
    }
  }, [termId, terms]);

  useEffect(() => {
    const next = {};
    (studentsQ.data ?? []).forEach((s) => {
      const r = (resultsQ.data ?? []).find((x) => x.student_id === s.id);
      next[s.id] = {
        ca1: r?.ca1 ?? "",
        ca2: r?.ca2 ?? "",
        exam: r?.exam ?? "",
        status: r?.status,
      };
    });
    setScores(next);
  }, [studentsQ.data, resultsQ.data]);

  const setScore = (studentId, field, raw) => {
    setSuccess(null);
    setScores((prev) => ({
      ...prev,
      [studentId]: { ...(prev[studentId] || {}), [field]: digits(raw, 2) },
    }));
  };

  const rows = students.map((s) => ({ student: s, sc: scores[s.id] || {} }));
  const complete = rows.filter(
    ({ sc }) =>
      sc.ca1 !== "" &&
      sc.ca2 !== "" &&
      sc.exam !== "" &&
      Number(sc.ca1) <= 20 &&
      Number(sc.ca2) <= 20 &&
      Number(sc.exam) <= 60
  ).length;
  const invalid = rows.filter(
    ({ sc }) => Number(sc.ca1 || 0) > 20 || Number(sc.ca2 || 0) > 20 || Number(sc.exam || 0) > 60
  ).length;
  const missing = rows.length - complete;
  const pct = rows.length ? Math.round((complete / rows.length) * 100) : 0;

  const persist = async (status) => {
    const touched = students.filter((s) => {
      const sc = scores[s.id] || {};
      return ["ca1", "ca2", "exam"].some((f) => sc[f] !== "" && sc[f] != null);
    });

    if (!touched.length) {
      toast.error("Enter at least one score first.");
      return;
    }
    if (status === "submitted" && invalid > 0) {
      toast.error(`${invalid} score(s) are outside the allowed range.`);
      return;
    }
    if (status === "submitted" && missing > 0) {
      toast.warning(`${missing} student(s) still have missing scores.`);
      return;
    }

    setBusy(true);
    try {
      const scope = {
        classRoom: Number(classRoomId),
        subject: Number(subjectId),
        academicSession: Number(sessionId),
        term: Number(termId),
      };
      const draftScores = touched
        .filter((student) => !["submitted", "approved"].includes(scores[student.id]?.status))
        .map((student) => {
          const score = scores[student.id] || {};
          const numberOrNull = (value) => value === "" || value == null ? null : Number(value);
          return {
            student: Number(student.id),
            ca1: numberOrNull(score.ca1),
            ca2: numberOrNull(score.ca2),
            exam_score: numberOrNull(score.exam),
          };
        });
      if (draftScores.length) await api.saveDrafts(scope, draftScores);
      if (status === "submitted") {
        await api.submitResults(
          scope,
          rows.filter(({ sc }) => sc.ca1 !== "" && sc.ca2 !== "" && sc.exam !== "")
            .map(({ student }) => Number(student.id))
        );
      }
      setSuccess({ status, count: touched.length, at: Date.now() });
      toast.success(
        status === "submitted"
          ? `Result submitted for ${touched.length} students`
          : `Draft saved for ${touched.length} students`
      );
      await queryClient.invalidateQueries({ queryKey: ["Result"] });
      await queryClient.invalidateQueries({ queryKey: ["ReportCard"] });
      await resultsQ.refetch();
    } catch (error) {
      toast.error(error.message || "Could not save the scores. Try again.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!success) return;
    const timer = setTimeout(() => setSuccess(null), 4500);
    return () => clearTimeout(timer);
  }, [success]);

  const downloadTemplate = () => {
    const header = "Admission Number,Student Name,CA 1 (20),CA 2 (20),Exam (60)";
    const lines = students.map((s) => {
      const sc = scores[s.id] || {};
      return `${s.admission_no},"${s.full_name}",${sc.ca1 ?? ""},${sc.ca2 ?? ""},${sc.exam ?? ""}`;
    });
    const csv = [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `KIVO-${subject}-${className}-${term}.csv`.replace(/\s+/g, "-");
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Template downloaded — open it in Excel.");
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const parsed = lines
      .slice(1)
      .map((line) => {
        const cells =
          line.match(/("([^"]*)"|[^,]+)/g)?.map((c) => c.replace(/^"|"$/g, "").trim()) ?? [];
        return {
          admission_no: cells[0] || "",
          name: cells[1] || "",
          ca1: cells[2] ?? "",
          ca2: cells[3] ?? "",
          exam: cells[4] ?? "",
        };
      })
      .filter((r) => r.admission_no)
      .map((r) => ({
        ...r,
        student: students.find(
          (s) => String(s.admission_no).toLowerCase() === r.admission_no.toLowerCase()
        ),
      }));
    event.target.value = "";
    if (!parsed.length) {
      toast.error("No rows found in that file.");
      return;
    }
    setImportPreview({ rows: parsed, fileName: file.name });
  };

  const applyImport = () => {
    const next = { ...scores };
    let skipped = 0;
    importPreview.rows
      .filter((r) => r.student)
      .forEach((r) => {
        if (["submitted", "approved"].includes(scores[r.student.id]?.status)) {
          skipped += 1;
          return;
        }
        next[r.student.id] = {
          ca1: digits(r.ca1, 2),
          ca2: digits(r.ca2, 2),
          exam: digits(r.exam, 2),
          status: scores[r.student.id]?.status,
        };
      });
    setScores(next);
    setImportPreview(null);
    toast.success(
      skipped
        ? `Imported scores added. ${skipped} submitted result(s) were left unchanged.`
        : "Imported scores added to the grid — review, then save or submit."
    );
  };

  const selection = [
    {
      label: "Academic session",
      value: sessionId,
      onChange: (value) => {
        setSessionId(value);
        setTermId("");
        setClassRoomId("");
        setSubjectId("");
      },
      options: (sessionsQ.data ?? []).map((item) => ({ value: String(item.id), label: item.name })),
    },
    {
      label: "Term",
      value: termId,
      onChange: setTermId,
      options: terms.map((item) => ({ value: String(item.id), label: item.name })),
    },
    {
      label: "Class",
      value: classRoomId,
      onChange: (value) => {
        setClassRoomId(value);
        setSubjectId("");
      },
      options: assignedClasses.map((item) => ({
        value: String(item.class_room),
        label: `${item.class_name}${item.section ? ` ${item.section}` : ""}`,
      })),
    },
    {
      label: "Subject",
      value: subjectId,
      onChange: setSubjectId,
      options: assignedSubjects.map((item) => ({
        value: String(item.subject),
        label: item.subject_name,
      })),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHead
        title="Result entry"
        desc="Scores are saved against each student, subject, session and term — then combined into one report card."
      >
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-[0.7rem] text-muted-foreground">
          Teacher: {teacherName || "Unassigned"}
        </span>
      </PageHead>

      <div className="rounded-2xl border border-white/[0.07] bg-card/70 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {selection.map((field) => (
            <div key={field.label}>
              <Label className="text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">
                {field.label}
              </Label>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={!field.options.length}
              >
                <SelectTrigger className="mt-1.5 h-10 rounded-xl border-white/10 bg-black/25 text-[0.82rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-white/10 bg-[#111715]">
                  {field.options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
        </div>

        <ApiErrorMessage error={sessionsQ.error || classesQ.error || teacherQ.error || studentsQ.error || resultsQ.error} />
        {(sessionsQ.isLoading || (sessionId && classesQ.isLoading)) && (
          <ApiLoading label="Loading assigned sessions and classes…" />
        )}
        {sessionRecord && terms.length === 0 && (
          <p className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-[0.78rem] text-amber-200">
            No terms are configured for {sessionRecord.name}. Ask your school administrator to add
            terms under Academic Sessions before saving or submitting scores.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/[0.06] pt-4">
          <div className="min-w-[180px] flex-1">
            <div className="flex items-center justify-between text-[0.72rem]">
              <span className="text-muted-foreground">Students scored</span>
              <span className="num text-foreground/85">
                {complete}/{rows.length}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-primary"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[0.72rem]">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" /> {missing} missing
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" /> {invalid} out of range
            </span>
            <span className="text-muted-foreground/70">
              CA 1 &amp; CA 2 out of 20 · Exam out of 60
            </span>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[0.08] px-4 py-3"
          >
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <CheckCircle2 className="h-4 w-4" />
            </motion.span>
            <div>
              <p className="text-[0.85rem] font-medium text-primary">
                {success.status === "submitted"
                  ? "Result submitted to the admin"
                  : "Draft saved"}
              </p>
              <p className="text-[0.72rem] text-muted-foreground">
                {success.count} students · {subject} · {className} · {term}
                {success.status === "submitted" ? " — awaiting review" : ""}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="rounded-2xl border border-white/[0.07] bg-card/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-[0.95rem] font-semibold">
              {subject} · {className}
            </h3>
            <p className="text-[0.74rem] text-muted-foreground">
              {term}, {session} · type straight into the cells
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!students.length || !subjectId}
              onClick={downloadTemplate}
              className="rounded-full border-white/10 bg-white/[0.03] text-[0.76rem] hover:bg-white/[0.07]"
            >
              <Download className="mr-1 h-3.5 w-3.5" /> Excel template
            </Button>
            <Button
              variant="outline"
              disabled={!students.length || !subjectId}
              onClick={() => fileRef.current?.click()}
              className="rounded-full border-white/10 bg-white/[0.03] text-[0.76rem] hover:bg-white/[0.07]"
            >
              <Upload className="mr-1 h-3.5 w-3.5" /> Upload Excel
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={handleFile}
            />
          </div>
        </div>

        <div className="mt-4">
          <ScoreEntryTable
            students={students}
            scores={scores}
            onScore={setScore}
            grading={grading}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
          <p className="max-w-md text-[0.7rem] leading-relaxed text-muted-foreground/70">
            Excel template downloads as CSV, which opens directly in Excel. Upload the same file
            back and preview the scores before they are saved.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy || !students.length || !subjectId || !termId}
              onClick={() => persist("draft")}
              className="rounded-full border-white/10 bg-white/[0.03] text-[0.78rem] hover:bg-white/[0.07]"
            >
              <Save className="mr-1 h-3.5 w-3.5" /> Save draft
            </Button>
            <Button
              disabled={busy || !students.length || !subjectId || !termId}
              onClick={() => persist("submitted")}
              className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Send className="mr-1 h-3.5 w-3.5" /> {busy ? "Submitting…" : "Submit result"}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={!!importPreview} onOpenChange={(v) => !v && setImportPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border-white/10 bg-[#111715] text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-heading text-lg">
              <FileSpreadsheet className="h-4 w-4 text-primary" /> Import preview
            </DialogTitle>
            <DialogDescription className="text-[0.8rem] text-muted-foreground">
              {importPreview?.fileName} ·{" "}
              {importPreview?.rows.filter((r) => r.student).length ?? 0} matched,{" "}
              {importPreview?.rows.filter((r) => !r.student).length ?? 0} unmatched
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[0.78rem]">
              <thead>
                <tr className="text-[0.58rem] uppercase tracking-[0.12em] text-muted-foreground/70">
                  <th className="px-2 py-2 font-medium">Admission no.</th>
                  <th className="px-2 py-2 font-medium">Student</th>
                  <th className="px-2 py-2 text-center font-medium">CA 1</th>
                  <th className="px-2 py-2 text-center font-medium">CA 2</th>
                  <th className="px-2 py-2 text-center font-medium">Exam</th>
                  <th className="px-2 py-2 font-medium">Match</th>
                </tr>
              </thead>
              <tbody>
                {importPreview?.rows.map((r, i) => (
                  <tr key={i} className="border-t border-white/[0.05]">
                    <td className="num px-2 py-2 text-muted-foreground">{r.admission_no}</td>
                    <td className="px-2 py-2">{r.student?.full_name || r.name || "—"}</td>
                    <td className="num px-2 py-2 text-center">{r.ca1 || "—"}</td>
                    <td className="num px-2 py-2 text-center">{r.ca2 || "—"}</td>
                    <td className="num px-2 py-2 text-center">{r.exam || "—"}</td>
                    <td className="px-2 py-2">
                      {r.student ? (
                        <span className="text-[0.7rem] text-primary">Matched</span>
                      ) : (
                        <span className="text-[0.7rem] text-amber-300">Not in class</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => setImportPreview(null)}
              className="rounded-full text-muted-foreground hover:bg-white/5 hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              onClick={applyImport}
              className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Apply to grid
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}