import { motion } from "framer-motion";
import { AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { gradeFor, scoreIsValid } from "@/lib/demo";

function ScoreInput({ field, value, onChange, invalid, disabled }) {
  return (
    <input
      inputMode="numeric"
      value={value ?? ""}
      onChange={(e) => onChange(field, e.target.value)}
      disabled={disabled}
      placeholder="–"
      aria-label={field}
      className={cn(
        "num h-9 w-full rounded-lg border bg-black/30 text-center text-[0.82rem] text-foreground outline-none transition-all duration-150",
        "focus:border-primary/60 focus:bg-black/50 focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
        invalid
          ? "border-destructive/60 text-destructive-foreground"
          : "border-white/10 hover:border-white/20"
      )}
    />
  );
}

export default function ScoreEntryTable({ students = [], scores = {}, onScore, grading }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-y-1.5 text-left">
        <thead>
          <tr className="text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/70">
            <th className="px-2 pb-1 font-medium">#</th>
            <th className="px-2 pb-1 font-medium">Admission no.</th>
            <th className="px-2 pb-1 font-medium">Student name</th>
            <th className="w-20 px-1 pb-1 text-center font-medium">CA 1 /20</th>
            <th className="w-20 px-1 pb-1 text-center font-medium">CA 2 /20</th>
            <th className="w-20 px-1 pb-1 text-center font-medium">Exam /60</th>
            <th className="w-20 px-2 pb-1 text-center font-medium">Total</th>
            <th className="w-14 px-2 pb-1 text-center font-medium">Grade</th>
            <th className="w-24 px-2 pb-1 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {students.map((student, i) => {
            const s = scores[student.id] || {};
            const filled = [s.ca1, s.ca2, s.exam].filter((v) => v !== "" && v != null);
            const total =
              filled.length === 0
                ? null
                : Number(s.ca1 || 0) + Number(s.ca2 || 0) + Number(s.exam || 0);
            const { grade } = gradeFor(total, grading);
            const invalid =
              !scoreIsValid("ca1", s.ca1) ||
              !scoreIsValid("ca2", s.ca2) ||
              !scoreIsValid("exam", s.exam);
            const missing = ["ca1", "ca2", "exam"].some((f) => s[f] === "" || s[f] == null);
            const locked = ["submitted", "approved"].includes(s.status);

            return (
              <tr
                key={student.id}
                className={cn(
                  "rounded-xl transition-colors",
                  invalid ? "bg-destructive/[0.07]" : "bg-white/[0.025] hover:bg-white/[0.05]"
                )}
              >
                <td className="num rounded-l-xl px-2 py-1.5 text-[0.72rem] text-muted-foreground/60">
                  {String(i + 1).padStart(2, "0")}
                </td>
                <td className="num px-2 py-1.5 text-[0.72rem] text-muted-foreground">
                  {student.admission_no}
                </td>
                <td className="px-2 py-1.5 text-[0.82rem] font-medium">{student.full_name}</td>
                <td className="px-1 py-1.5">
                  <ScoreInput
                    field="ca1"
                    value={s.ca1}
                    invalid={!scoreIsValid("ca1", s.ca1)}
                    disabled={locked}
                    onChange={(f, v) => onScore(student.id, f, v)}
                  />
                </td>
                <td className="px-1 py-1.5">
                  <ScoreInput
                    field="ca2"
                    value={s.ca2}
                    invalid={!scoreIsValid("ca2", s.ca2)}
                    disabled={locked}
                    onChange={(f, v) => onScore(student.id, f, v)}
                  />
                </td>
                <td className="px-1 py-1.5">
                  <ScoreInput
                    field="exam"
                    value={s.exam}
                    invalid={!scoreIsValid("exam", s.exam)}
                    disabled={locked}
                    onChange={(f, v) => onScore(student.id, f, v)}
                  />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <motion.span
                    key={String(total)}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="num inline-block text-[0.9rem] font-semibold"
                  >
                    {total === null ? "—" : total}
                  </motion.span>
                </td>
                <td className="px-2 py-1.5 text-center">
                  <span
                    className={cn(
                      "num inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-heading text-[0.74rem] font-semibold",
                      grade === "A" && "bg-primary/15 text-primary",
                      grade === "B" && "bg-emerald-400/15 text-emerald-300",
                      grade === "C" && "bg-sky-400/15 text-sky-300",
                      grade === "D" && "bg-amber-400/15 text-amber-300",
                      grade === "F" && "bg-rose-500/15 text-rose-300",
                      grade === "—" && "bg-white/5 text-muted-foreground/50"
                    )}
                  >
                    {grade}
                  </span>
                </td>
                <td className="rounded-r-xl px-2 py-1.5">
                  {locked ? (
                    <span className="text-[0.66rem] font-medium capitalize text-sky-300">{s.status}</span>
                  ) : invalid ? (
                    <span className="inline-flex items-center gap-1 text-[0.66rem] font-medium text-rose-300">
                      <AlertCircle className="h-3 w-3" /> Out of range
                    </span>
                  ) : missing ? (
                    <span className="inline-flex items-center gap-1 text-[0.66rem] font-medium text-amber-300">
                      <AlertCircle className="h-3 w-3" /> Missing
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[0.66rem] font-medium text-primary/80">
                      <Check className="h-3 w-3" /> Complete
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {students.length === 0 && (
        <div className="rounded-xl border border-dashed border-white/10 py-12 text-center text-[0.82rem] text-muted-foreground">
          No students in this class yet.
        </div>
      )}
    </div>
  );
}