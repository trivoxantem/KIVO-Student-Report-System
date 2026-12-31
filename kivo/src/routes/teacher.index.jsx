import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, ClipboardList, Clock, PenLine, Users } from "lucide-react";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import StatCard from "@/components/StatCard";
import StatusPill from "@/components/StatusPill";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import useCurrentSession from "@/hooks/useCurrentSession";

export const Route = createFileRoute("/teacher/")({
  head: () => ({ meta: [{ title: "Teacher dashboard — KIVO" }] }),
  component: TeacherDashboard,
});

function TeacherDashboard() {
  const { sessionId, session, termId, term } = useCurrentSession();
  const teacherQ = useQuery({ queryKey: ["Teacher", "me"], queryFn: api.teacher });
  const assignmentsQ = useQuery({
    queryKey: ["TeacherAssignment", "me", sessionId],
    queryFn: () => api.teacherAssignments(sessionId),
    enabled: Boolean(sessionId),
  });
  const studentsQ = useQuery({
    queryKey: ["Student", "teacher", sessionId],
    queryFn: () => api.students({ academic_session: sessionId }),
    enabled: Boolean(sessionId),
  });
  const resultsQ = useQuery({
    queryKey: ["Result", "teacher", sessionId, termId],
    queryFn: () => api.teacherResults({ academic_session: sessionId, term: termId }),
    enabled: Boolean(sessionId && termId),
  });
  const assignments = assignmentsQ.data ?? [];
  const results = resultsQ.data ?? [];
  const classes = [...new Map(assignments.map((item) => [String(item.class_room), item])).values()];
  const assignedClassIds = new Set(assignments.map((item) => String(item.class_room)));
  const rosterStudents = (studentsQ.data ?? []).filter((student) =>
    assignedClassIds.has(String(student.class_room_id))
  );
  const pendingScoreEntries = assignments.reduce((pending, assignment) => {
    const rosterSize = rosterStudents.filter(
      (student) => String(student.class_room_id) === String(assignment.class_room)
    ).length;
    const resolved = results.filter(
      (result) =>
        String(result.class_room) === String(assignment.class_room) &&
        String(result.subject) === String(assignment.subject) &&
        ["submitted", "approved"].includes(result.status)
    ).length;
    return pending + Math.max(0, rosterSize - resolved);
  }, 0);
  const submitted = results.filter((item) => item.status === "submitted");
  const error = teacherQ.error || assignmentsQ.error || studentsQ.error || resultsQ.error;
  const isLoading =
    teacherQ.isLoading || assignmentsQ.isLoading || studentsQ.isLoading || resultsQ.isLoading;

  return (
    <div className="space-y-6">
      <PageHead
        title={`Welcome${teacherQ.data?.first_name ? `, ${teacherQ.data.first_name}` : ""}`}
        desc={`${term || "No active term"} · ${session || "No active session"} · Your assigned classes and subjects`}
      >
        <Button asChild className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
          <Link to="/teacher/entry">Enter scores <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
        </Button>
      </PageHead>

      {isLoading && <ApiLoading label="Loading teacher dashboard…" />}
      <ApiErrorMessage error={error} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Students in my classes" value={rosterStudents.length} icon={Users} loading={isLoading} />
        <StatCard label="Assigned classes" value={classes.length} icon={ClipboardList} loading={isLoading} />
        <StatCard label="Assigned subjects" value={assignments.length} icon={BookOpen} loading={isLoading} />
        <StatCard label="Pending score entries" value={pendingScoreEntries} icon={PenLine} loading={isLoading} />
        <StatCard label="Submitted results" value={submitted.length} icon={Clock} loading={isLoading} />
      </div>

      <section className="rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-heading text-[0.98rem] font-semibold">My teaching assignments</h2>
            <p className="text-[0.74rem] text-muted-foreground">Choose a class and subject to enter results.</p>
          </div>
          <PenLine className="h-4 w-4 text-primary/70" />
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {assignments.map((assignment) => (
            <div key={assignment.id} className="rounded-xl border border-white/[0.06] bg-black/15 p-4">
              <p className="font-heading text-[0.9rem] font-semibold">
                {assignment.class_name}{assignment.section ? ` ${assignment.section}` : ""}
              </p>
              <p className="mt-1 text-[0.76rem] text-muted-foreground">{assignment.subject_name}</p>
              <p className="mt-1 text-[0.66rem] text-muted-foreground/60">{assignment.session_name}</p>
              <Button asChild variant="outline" size="sm" className="mt-4 h-8 rounded-full border-white/10">
                <Link
                  to="/teacher/entry"
                  search={{
                    class: `${assignment.class_name}${assignment.section ? ` ${assignment.section}` : ""}`,
                    subject: assignment.subject_name,
                  }}
                >
                  Enter scores <ArrowRight className="ml-1 h-3 w-3" />
                </Link>
              </Button>
            </div>
          ))}
          {!assignmentsQ.isLoading && assignments.length === 0 && (
            <p className="col-span-full py-10 text-center text-[0.82rem] text-muted-foreground">
              No teaching assignments for this academic session.
            </p>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="border-b border-white/[0.06] px-5 py-4">
          <h2 className="font-heading text-[0.98rem] font-semibold">Recent scores</h2>
          <p className="text-[0.74rem] text-muted-foreground">Current term result entries and submission status</p>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {results.slice(0, 8).map((result) => (
            <div key={result.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="text-[0.8rem] font-medium">{result.student_name}</p>
                <p className="text-[0.68rem] text-muted-foreground">
                  {result.subject_name} · {result.class_name}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="num text-[0.76rem] text-muted-foreground">{result.total_score ?? "—"}/100</span>
                <StatusPill status={result.status} />
              </div>
            </div>
          ))}
          {!resultsQ.isLoading && results.length === 0 && (
            <p className="py-10 text-center text-[0.82rem] text-muted-foreground">
              {assignments.length
                ? "No scores have been entered this term. Use Enter Scores to start an entry."
                : "Recent score activity will appear here after results are submitted."}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
