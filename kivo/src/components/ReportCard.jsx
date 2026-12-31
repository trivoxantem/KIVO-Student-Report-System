import { format } from "date-fns";
import { LogoMark } from "@/components/brand/Logo";
import { DEFAULT_GRADING, fmt, gradeFor } from "@/lib/demo";

const GRADE_TONE = {
  A: "text-[#0F7A3E]",
  B: "text-[#177A6B]",
  C: "text-[#1D6A9E]",
  D: "text-[#9A6B10]",
  F: "text-[#B03A3A]",
};

const STATUS_LABEL = {
  draft: "Draft",
  submitted: "Submitted",
  approved: "Approved",
  published: "Published",
};

export default function ReportCard({ student, results = [], card, grading = DEFAULT_GRADING, innerRef }) {
  const rows = [...results].sort((a, b) => String(a.subject).localeCompare(String(b.subject)));
  const totalScore = Number(card?.total_score ?? rows.reduce((sum, r) => sum + Number(r.total || 0), 0));
  const average = Number(card?.average ?? (rows.length ? totalScore / rows.length : 0));
  const totalPossible = Number(card?.total_possible_marks ?? rows.length * 100);
  const overall = gradeFor(Math.round(average), grading);
  const name = student?.full_name || card?.student_name || "Student";
  const admission = student?.admission_no || card?.admission_no || "—";
  const className = student?.class_name || card?.class_name || "—";
  const school = card?.school || {};

  const info = [
    { label: "Student name", value: name },
    { label: "Admission number", value: admission },
    { label: "Class", value: className },
    { label: "Session / Term", value: `${card?.session || "—"} · ${card?.term || "—"}` },
  ];

  return (
    <div
      ref={innerRef}
      className="print-area mx-auto w-full max-w-[820px] rounded-2xl bg-white p-5 text-[#111614] shadow-[0_40px_90px_-45px_rgba(0,0,0,0.95)] sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0F7A3E]/15 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F7A3E]/10">
            {school.logo ? (
              <img src={school.logo} alt="" className="h-10 w-10 rounded-lg object-contain" />
            ) : (
              <LogoMark size={32} className="text-[#0F7A3E]" strokeWidth={2.4} />
            )}
          </div>
          <div>
            <p className="font-heading text-base font-semibold leading-tight tracking-tight sm:text-lg">
              {school.name || "KIVO School"}
            </p>
            <p className="text-[0.66rem] text-black/50">{school.address || ""}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-heading text-[0.78rem] font-semibold uppercase tracking-[0.22em] text-[#0F7A3E]">
            Report Card
          </p>
          <p className="mt-1 text-[0.7rem] text-black/55">
            {card?.term || "—"} · {card?.session || "—"}
          </p>
          {card?.status && (
            <span className="mt-1.5 inline-block rounded-full bg-[#0F7A3E]/10 px-2 py-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.14em] text-[#0F7A3E]">
              {STATUS_LABEL[card.status] || card.status}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {info.map((i) => (
          <div key={i.label} className="rounded-lg bg-black/[0.035] px-2.5 py-2">
            <p className="text-[0.55rem] uppercase tracking-[0.12em] text-black/40">{i.label}</p>
            <p className="mt-0.5 truncate text-[0.76rem] font-medium">{i.value}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-black/15 px-4 py-10 text-center">
          <p className="text-[0.82rem] font-medium text-black/70">No results recorded yet</p>
          <p className="mt-1 text-[0.72rem] text-black/45">
            Subject scores will appear here once the teacher submits them.
          </p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-[0.76rem]">
            <thead>
              <tr className="bg-[#0F7A3E]/[0.07] text-left text-[0.55rem] uppercase tracking-[0.1em] text-black/50">
                <th className="rounded-l-md px-2.5 py-2 font-semibold">Subject</th>
                <th className="px-2 py-2 text-center font-semibold">CA 1 /20</th>
                <th className="px-2 py-2 text-center font-semibold">CA 2 /20</th>
                <th className="px-2 py-2 text-center font-semibold">Exam /60</th>
                <th className="px-2 py-2 text-center font-semibold">Total /100</th>
                <th className="px-2 py-2 text-center font-semibold">Grade</th>
                <th className="rounded-r-md px-2.5 py-2 font-semibold">Remark</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const g = r.grade
                  ? { grade: r.grade, remark: r.remark }
                  : gradeFor(Number(r.total || 0), grading);
                return (
                  <tr key={r.id || r.subject} className="border-b border-black/[0.06]">
                    <td className="px-2.5 py-2 font-medium">{r.subject}</td>
                    <td className="num px-2 py-2 text-center text-black/70">{r.ca1 ?? "—"}</td>
                    <td className="num px-2 py-2 text-center text-black/70">{r.ca2 ?? "—"}</td>
                    <td className="num px-2 py-2 text-center text-black/70">{r.exam ?? "—"}</td>
                    <td className="num px-2 py-2 text-center font-semibold">{r.total ?? "—"}</td>
                    <td
                      className={`num px-2 py-2 text-center font-heading font-semibold ${
                        GRADE_TONE[g.grade] || "text-black/60"
                      }`}
                    >
                      {g.grade}
                    </td>
                    <td className="px-2.5 py-2 text-[0.7rem] text-black/55">{g.remark}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Total score", value: `${totalScore} / ${totalPossible}` },
          { label: "Subjects", value: `${card?.subject_count ?? rows.length}` },
          { label: "Average", value: `${fmt(average)}%` },
          { label: "Overall grade", value: overall.grade },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-black/[0.08] px-2.5 py-2">
            <p className="text-[0.55rem] uppercase tracking-[0.12em] text-black/40">{s.label}</p>
            <p className="num mt-0.5 font-heading text-[0.95rem] font-semibold">{s.value}</p>
          </div>
        ))}
      </div>

      {(card?.missing_required_subjects?.length > 0 ||
        card?.unapproved_required_subjects?.length > 0) && (
        <div className="mt-3 rounded-xl border border-amber-700/20 bg-amber-50 px-3 py-2.5">
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-amber-900">
            Required subjects missing or awaiting approval
          </p>
          <p className="mt-1 text-[0.7rem] text-amber-900/80">
            {[
              ...(card.missing_required_subjects || []),
              ...(card.unapproved_required_subjects || []),
            ]
              .map((item) => item.name)
              .filter((name, index, names) => names.indexOf(name) === index)
              .join(", ")}
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          { label: "Class teacher's comment", text: card?.teacher_comment, sign: "Class teacher" },
          { label: "Principal's comment", text: card?.principal_comment, sign: "Principal" },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-black/[0.08] p-3">
            <p className="text-[0.55rem] uppercase tracking-[0.12em] text-black/40">{c.label}</p>
            <p className="mt-1 min-h-[2.5rem] text-[0.72rem] leading-relaxed text-black/70">
              {c.text || "—"}
            </p>
            <div className="mt-3 flex items-end justify-between border-t border-dashed border-black/15 pt-1.5">
              <span className="text-[0.6rem] text-black/40">{c.sign}</span>
              <span className="font-heading text-[0.66rem] italic text-black/45">signed</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl bg-[#0F7A3E]/[0.06] px-3 py-2.5">
        <p className="text-[0.55rem] uppercase tracking-[0.14em] text-black/45">Grading scale</p>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {(grading?.length ? grading : DEFAULT_GRADING).map((b) => (
            <span key={b.grade} className="text-[0.66rem] text-black/60">
              <span className="font-semibold text-black/80">{b.grade}</span> {b.min}–{b.max} ·{" "}
              {b.remark}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[0.58rem] text-black/35">
        <span>{[school.phone_number, school.email].filter(Boolean).join(" · ")}</span>
        <span>
          {card?.updated_date
            ? `Issued ${format(new Date(card.updated_date), "d MMM yyyy")}`
            : "KIVO report card"}
        </span>
      </div>
    </div>
  );
}