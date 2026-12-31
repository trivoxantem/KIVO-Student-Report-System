import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, GraduationCap, Quote, Sparkles } from "lucide-react";
import { api, normalizeStudent } from "@/api/client";
import PageHead from "@/components/PageHead";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { fmt, gradeFor, sortCards } from "@/lib/demo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/student/")({
  head: () => ({ meta: [{ title: "Student dashboard — KIVO" }] }),
  component: StudentDashboard,
});

const GRADE_TONE = {
  A: "text-primary",
  B: "text-emerald-300",
  C: "text-sky-300",
  D: "text-amber-300",
  F: "text-rose-300",
};

function StudentDashboard() {
  const [studentId, setStudentId] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);

  const studentsQ = useQuery({
    queryKey: ["Student", "portal"],
    queryFn: async () => (await api.students()).map(normalizeStudent),
  });
  const students = studentsQ.data ?? [];
  const student = students.find((s) => s.id === studentId) || students[0];

  const cardsQ = useQuery({
    queryKey: ["ReportCard", "portal", "published"],
    queryFn: () => api.myPublishedReports(),
    enabled: Boolean(student),
  });

  const cards = sortCards(cardsQ.data ?? []);
  const published = cards.filter((c) => c.status === "published");
  const card = published.find((c) => `${c.session}|${c.term}` === selectedKey) || published[0];
  const results = card?.results ?? [];
  const average = card?.average;
  const overall = card
    ? gradeFor(Math.round(Number(average || 0)))
    : { grade: "—", remark: "No published results" };
  const subjectCount = card?.subject_count ?? results.length;

  return (
    <div className="space-y-6">
      <PageHead
        title="My results"
        desc="Your latest published term, subject by subject. Earlier terms stay available below."
      >
        <Select value={student?.id || ""} onValueChange={(v) => { setStudentId(v); setSelectedKey(null); }}>
          <SelectTrigger className="h-9 w-[190px] rounded-full border-white/10 bg-white/[0.03] text-[0.78rem]">
            <SelectValue placeholder="Select student" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#111715]">
            {students.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.full_name} · {s.class_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHead>

      <ApiErrorMessage error={studentsQ.error || cardsQ.error} />
      {(studentsQ.isLoading || cardsQ.isLoading) && <ApiLoading label="Loading your published results…" />}

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#14251B] via-[#111A15] to-[#0D1310] p-5 sm:p-7"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
          <div>
            <p className="text-[0.64rem] uppercase tracking-[0.16em] text-primary/80">
              {card ? `${card.term} · ${card.session}` : "No published term yet"}
            </p>
            <h2 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.025em] sm:text-[1.9rem]">
              {student?.full_name || "Student"}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.76rem]">
              <span className="num rounded-md bg-white/[0.06] px-2 py-0.5 text-muted-foreground">
                {student?.admission_no || "—"}
              </span>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-muted-foreground">
                {student?.class_name || "—"}
              </span>
              <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-muted-foreground">
                {subjectCount} subjects
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {card ? (
                <Button
                  asChild
                  className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Link
                    to="/student/report-card"
                    search={{
                      student: student?.admission_no,
                      session: card.session,
                      term: card.term,
                    }}
                  >
                    View report card <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : (
                <Button disabled className="rounded-full">
                  No report card yet
                </Button>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[0.72rem] text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary/70" />
                {card?.status === "published" ? "Published by the school" : "Awaiting publication"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-black/25 p-4">
              <p className="text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                Average
              </p>
              <p className="num mt-1 font-heading text-3xl font-semibold text-primary">
                {average == null ? "—" : fmt(average)}
                {average != null && <span className="text-base text-primary/60">%</span>}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-4">
              <p className="text-[0.6rem] uppercase tracking-[0.14em] text-muted-foreground">
                Overall grade
              </p>
              <p className="mt-1 font-heading text-3xl font-semibold text-foreground">
                {overall.grade}
              </p>
              <p className="text-[0.66rem] text-muted-foreground">{overall.remark}</p>
            </div>
          </div>
        </div>
      </motion.div>

      {published.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[0.66rem] uppercase tracking-[0.14em] text-muted-foreground/60">
            Published terms
          </span>
          {published.map((c) => {
            const key = `${c.session}|${c.term}`;
            const active = card && `${card.session}|${card.term}` === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedKey(key)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[0.74rem] transition-colors",
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground"
                )}
              >
                {c.term} · {c.session}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-[0.78rem] text-muted-foreground">
          Previous term reports will be listed here after the school publishes them.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/[0.07] bg-card/70 p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-heading text-[0.98rem] font-semibold">Subject breakdown</h3>
              <p className="text-[0.74rem] text-muted-foreground">
                {card ? `${card.term} · ${card.session}` : "No term selected"}
              </p>
            </div>
            <BookOpen className="h-4 w-4 text-muted-foreground/60" />
          </div>

          <div className="mt-4 space-y-3">
            {results.map((r) => {
              const g = r.grade
                ? { grade: r.grade, remark: r.remark }
                : gradeFor(Number(r.total || 0));
              return (
                <div key={r.id}>
                  <div className="flex items-center justify-between text-[0.8rem]">
                    <span className="truncate text-foreground/90">{r.subject}</span>
                    <span className="ml-2 flex shrink-0 items-center gap-3">
                      <span className="num text-muted-foreground">{r.total ?? "—"}/100</span>
                      <span
                        className={cn(
                          "num w-5 text-right font-heading font-semibold",
                          GRADE_TONE[g.grade] || "text-muted-foreground"
                        )}
                      >
                        {g.grade}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, Number(r.total || 0))}%` }}
                      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-primary/80"
                    />
                  </div>
                </div>
              );
            })}
            {results.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/10 py-10 text-center">
                <GraduationCap className="mx-auto h-6 w-6 text-muted-foreground/40" />
                <p className="mt-2 text-[0.82rem] text-muted-foreground">
                  {card
                    ? "No subject scores recorded for this term."
                    : "Results appear here once the school publishes your term."}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-white/[0.07] bg-card/70 p-5">
            <div className="flex items-center gap-2">
              <Quote className="h-4 w-4 text-primary/70" />
              <h3 className="font-heading text-[0.92rem] font-semibold">Teacher's comment</h3>
            </div>
            <p className="mt-3 text-[0.82rem] leading-relaxed text-muted-foreground">
              {card?.teacher_comment || "A comment appears once your term result is published."}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-card/70 p-5">
            <h3 className="font-heading text-[0.92rem] font-semibold">Principal's comment</h3>
            <p className="mt-3 text-[0.82rem] leading-relaxed text-muted-foreground">
              {card?.principal_comment || "Awaiting the principal's signature."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}