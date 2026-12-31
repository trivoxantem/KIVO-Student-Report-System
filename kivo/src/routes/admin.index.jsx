import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  School,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import StatCard from "@/components/StatCard";
import StatusPill from "@/components/StatusPill";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import { fmt, timeAgo } from "@/lib/demo";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Overview — KIVO" }] }),
  component: AdminOverview,
});

function AdminOverview() {
  const sessionsQ = useQuery({ queryKey: ["AcademicSession", "all"], queryFn: api.sessions });
  const schoolsQ = useQuery({ queryKey: ["School", "all"], queryFn: api.schools });
  const school = schoolsQ.data?.[0];
  const session = sessionsQ.data?.find((item) => item.is_active) || sessionsQ.data?.[0];
  const term = session?.terms?.find((item) => item.is_active) || session?.terms?.[0];
  const classesQ = useQuery({ queryKey: ["SchoolClass", "all"], queryFn: api.classes });
  const studentsQ = useQuery({ queryKey: ["Student", "all"], queryFn: api.students });
  const teachersQ = useQuery({ queryKey: ["Teacher", "all"], queryFn: () => api.teachers() });
  const subjectsQ = useQuery({ queryKey: ["Subject", "all"], queryFn: api.subjects });
  const cardsQ = useQuery({
    queryKey: ["ReportCard", "dashboard", session?.id, term?.id],
    queryFn: () => api.reportCards({ academic_session: session.id, term: term.id }),
    enabled: Boolean(session && term),
  });
  const emailDeliveryQ = useQuery({
    queryKey: ["EmailDelivery", "dashboard", school?.id],
    queryFn: () => api.emailDeliveryStatus(school.id),
    enabled: Boolean(school?.id),
  });
  const cards = cardsQ.data ?? [];
  const students = studentsQ.data ?? [];
  const classes = classesQ.data ?? [];
  const subjects = subjectsQ.data ?? [];
  const submitted = cards.filter((card) => ["submitted", "approved", "published"].includes(card.status));
  const resultRows = submitted.flatMap((card) => card.results || []);
  const subjectProgress = subjects.map((subject) => {
    const count = resultRows.filter((result) => String(result.subject_id) === String(subject.id)).length;
    const offeredClasses = new Set((subject.class_rooms || []).map((room) =>
      `${room.name}${room.section ? ` ${room.section}` : ""}`
    ));
    const expected = classes
      .filter((classRoom) =>
        offeredClasses.has(`${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`)
      )
      .reduce((total, classRoom) => total + Number(classRoom.student_count || 0), 0);
    return { ...subject, count, expected, percent: expected ? Math.min(100, Math.round(count / expected * 100)) : 0 };
  });
  const recentActivity = cards
    .flatMap((card) =>
      (card.results || []).map((result) => ({
        id: `${card.student_id}-${result.id}`,
        student: card.student_name,
        className: card.class_name,
        subject: result.subject,
        status: result.status,
        updatedAt: result.updated_at || card.updated_date,
      }))
    )
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .slice(0, 8);
  const classPerformance = classes
    .map((classRoom) => {
      const name = `${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`;
      const publishedCards = cards.filter(
        (card) => card.status === "published" && card.class_name === name && card.average != null
      );
      return {
        name,
        average: publishedCards.length
          ? publishedCards.reduce((sum, card) => sum + Number(card.average), 0) / publishedCards.length
          : null,
      };
    })
    .filter((item) => item.average !== null);
  const isLoading =
    sessionsQ.isLoading ||
    schoolsQ.isLoading ||
    classesQ.isLoading ||
    studentsQ.isLoading ||
    teachersQ.isLoading ||
    subjectsQ.isLoading ||
    cardsQ.isLoading ||
    emailDeliveryQ.isLoading;

  return (
    <div className="space-y-6">
      <PageHead
        title="Overview"
        desc={session ? `${session.name}${term ? ` · ${term.name}` : ""} · Live school data` : "Live school data"}
      >
        <Button asChild variant="outline" className="rounded-full border-white/10 bg-white/[0.03]">
          <Link to="/admin/results">Review results <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
        </Button>
      </PageHead>

      {isLoading && <ApiLoading label="Loading school dashboard…" />}
      <ApiErrorMessage error={sessionsQ.error || schoolsQ.error || classesQ.error || studentsQ.error || teachersQ.error || subjectsQ.error || cardsQ.error || emailDeliveryQ.error} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total students" value={students.length} icon={Users} loading={studentsQ.isLoading} />
        <StatCard label="Total teachers" value={(teachersQ.data ?? []).length} icon={GraduationCap} loading={teachersQ.isLoading} />
        <StatCard label="Total classes" value={classes.length} icon={School} loading={classesQ.isLoading} />
        <StatCard
          label="Pending results"
          value={resultRows.filter((result) => result.status === "submitted").length}
          icon={ClipboardCheck}
          loading={cardsQ.isLoading}
          hint="Submitted, awaiting approval"
        />
        <StatCard
          label="Published report cards"
          value={cards.filter((card) => card.status === "published").length}
          icon={CheckCircle2}
          loading={cardsQ.isLoading}
        />
        <StatCard label="Subjects" value={subjects.length} icon={BookOpen} loading={subjectsQ.isLoading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-2xl border border-white/[0.07] bg-card/70 p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-[0.98rem] font-semibold">Score submission progress</h2>
              <p className="text-[0.74rem] text-muted-foreground">
                {term && session ? `${term.name} · ${session.name}` : "Select an active academic period"}
              </p>
            </div>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground/60" />
          </div>
          <div className="mt-5 space-y-4">
            {subjectProgress.map((subject) => (
              <div key={subject.id}>
                <div className="flex items-center justify-between text-[0.76rem]">
                  <span className="truncate text-foreground/90">{subject.name}</span>
                  <span className="num ml-2 shrink-0 text-muted-foreground">
                    {subject.count}/{subject.expected} submitted
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${subject.percent}%` }} />
                </div>
              </div>
            ))}
            {!subjects.length && !subjectsQ.isLoading && (
              <p className="py-8 text-center text-[0.8rem] text-muted-foreground">No subjects have been configured.</p>
            )}
            {subjects.length > 0 && !resultRows.length && !cardsQ.isLoading && (
              <p className="py-6 text-center text-[0.76rem] text-muted-foreground">
                No submitted scores are available for this period yet.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-card/70 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-[0.98rem] font-semibold">Report card status</h2>
              <p className="text-[0.74rem] text-muted-foreground">Current session and term</p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-primary/70" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[
              ["Pending results", "submitted", "text-sky-300"],
              ["Approved", "approved", "text-amber-300"],
              ["Published", "published", "text-primary"],
              ["Awaiting submission", "draft", "text-muted-foreground"],
            ].map(([label, status, tone]) => (
              <div key={status} className="rounded-xl border border-white/[0.06] bg-black/15 p-3">
                <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
                <p className={`num mt-1 font-heading text-2xl font-semibold ${tone}`}>
                  {cards.filter((card) => card.status === status).length}
                </p>
              </div>
            ))}
          </div>
          <Button asChild className="mt-4 w-full rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
            <Link to="/admin/results">Open approval queue <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
          </Button>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-heading text-[0.98rem] font-semibold">Email delivery status</h2>
            <p className="text-[0.74rem] text-muted-foreground">
              {school?.name || "School notifications"} · SMTP acceptance status
            </p>
          </div>
          <Button asChild variant="outline" className="rounded-full border-white/10 bg-white/[0.03]">
            <Link to="/admin/announcements">Send announcement <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {[
            ["Sent", "sent", "text-primary"],
            ["Failed", "failed", "text-rose-300"],
            ["Pending", "pending", "text-amber-300"],
            ["Skipped", "skipped", "text-muted-foreground"],
          ].map(([label, key, tone]) => (
            <div key={key} className="rounded-xl border border-white/[0.06] bg-black/15 p-3">
              <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
              <p className={`num mt-1 font-heading text-2xl font-semibold ${tone}`}>
                {emailDeliveryQ.data?.counts?.[key] ?? 0}
              </p>
            </div>
          ))}
        </div>
        <div className="divide-y divide-white/[0.04] border-t border-white/[0.06]">
          {(emailDeliveryQ.data?.recent || []).map((delivery) => (
            <div key={delivery.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[0.8rem] font-medium">
                  {delivery.subject} · {delivery.recipient_name || delivery.recipient_email || "No email address"}
                </p>
                <p className="text-[0.68rem] text-muted-foreground">
                  {delivery.recipient_email || "No recipient email"} · {timeAgo(delivery.sent_at || delivery.created_at) || "Recently"}
                </p>
                {delivery.error_message && (
                  <p className="mt-1 break-words text-[0.68rem] text-rose-300">{delivery.error_message}</p>
                )}
              </div>
              <StatusPill status={delivery.status} />
            </div>
          ))}
          {!emailDeliveryQ.isLoading && !(emailDeliveryQ.data?.recent || []).length && (
            <p className="py-8 text-center text-[0.78rem] text-muted-foreground">
              No email notifications have been recorded yet.
            </p>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-heading text-[0.98rem] font-semibold">Class performance</h2>
            <p className="text-[0.74rem] text-muted-foreground">Average on published report cards · {term?.name || "No active term"}</p>
          </div>
          <Link to="/admin/report-cards" className="text-[0.72rem] text-primary hover:underline">View reports</Link>
        </div>
        {classPerformance.length ? (
          <div className="h-[280px] px-3 py-4 sm:px-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classPerformance} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.07)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#9CA3AF", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: "#9CA3AF", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{ background: "#0F1512", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
                  formatter={(value) => [`${fmt(value)}%`, "Average"]}
                />
                <Bar dataKey="average" fill="#8BD3A4" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="px-5 py-12 text-center text-[0.8rem] text-muted-foreground">
            {cardsQ.isLoading ? "Loading class performance…" : "Published report cards will appear here once available."}
          </p>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <div>
            <h2 className="font-heading text-[0.98rem] font-semibold">Recent activity</h2>
            <p className="text-[0.74rem] text-muted-foreground">Latest submitted or approved student scores</p>
          </div>
          <Link to="/admin/results" className="text-[0.72rem] text-primary hover:underline">Review results</Link>
        </div>
        <div className="divide-y divide-white/[0.04]">
          {recentActivity.map((activity) => (
            <div key={activity.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="text-[0.82rem] font-medium">{activity.student} · {activity.subject}</p>
                <p className="text-[0.68rem] text-muted-foreground">{activity.className} · {timeAgo(activity.updatedAt) || "Recently updated"}</p>
              </div>
              <StatusPill status={activity.status} />
            </div>
          ))}
          {!recentActivity.length && !cardsQ.isLoading && (
            <p className="py-10 text-center text-[0.8rem] text-muted-foreground">
              No score activity for this period yet.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
