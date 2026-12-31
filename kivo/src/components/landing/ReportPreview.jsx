import { motion, useReducedMotion } from "framer-motion";
import { LogoMark } from "@/components/brand/Logo";

const rows = [
  { subject: "Mathematics", total: 92, grade: "A" },
  { subject: "English Language", total: 86, grade: "A" },
  { subject: "Biology", total: 79, grade: "B" },
];

export default function ReportPreview() {
  const reduced = useReducedMotion();

  return (
    <div className="relative mx-auto w-full max-w-[420px]">
      <div className="absolute -inset-10 rounded-[3rem] bg-primary/15 blur-3xl" />
      <div className="absolute inset-x-10 -bottom-6 h-24 rounded-full bg-primary/20 blur-2xl" />

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 34, rotate: -4 }}
        animate={{ opacity: 1, y: 0, rotate: -2.5 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        whileHover={reduced ? undefined : { rotate: 0, y: -6 }}
        className="relative rounded-[1.4rem] bg-white p-5 text-[#0B0F0D] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.95)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-black/10 pb-3">
          <div className="flex items-center gap-2.5">
            <LogoMark size={30} className="text-[#12A150]" strokeWidth={2.4} />
            <div className="leading-tight">
              <p className="font-heading text-[0.82rem] font-semibold">Greenfield Academy</p>
              <p className="text-[0.6rem] uppercase tracking-[0.16em] text-black/45">
                First Term · 2025/2026
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EAFBEC] px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-[#0F7A3E]">
            Published
          </span>
        </div>

        <div className="flex items-end justify-between pt-3">
          <div>
            <p className="text-[0.6rem] uppercase tracking-[0.14em] text-black/40">Student</p>
            <p className="font-heading text-sm font-semibold">Adeola Johnson</p>
            <p className="num text-[0.65rem] text-black/50">GF/2022/021 · SS 1</p>
          </div>
          <div className="text-right">
            <p className="text-[0.6rem] uppercase tracking-[0.14em] text-black/40">Average</p>
            <p className="num font-heading text-2xl font-semibold leading-none text-[#0F7A3E]">
              84.3
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-1">
          <div className="flex justify-between text-[0.55rem] uppercase tracking-[0.14em] text-black/35">
            <span>Subject</span>
            <span className="flex gap-5">
              <span>Total</span>
              <span className="w-4 text-right">Gr</span>
            </span>
          </div>
          {rows.map((r) => (
            <div
              key={r.subject}
              className="flex items-center justify-between rounded-lg bg-black/[0.035] px-2.5 py-1.5 text-[0.72rem]"
            >
              <span className="font-medium">{r.subject}</span>
              <span className="flex items-center gap-5">
                <span className="num font-semibold">{r.total}</span>
                <span className="w-4 text-right font-heading font-semibold text-[#0F7A3E]">
                  {r.grade}
                </span>
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between rounded-lg bg-[#0B0F0D] px-3 py-2 text-white">
          <span className="text-[0.6rem] uppercase tracking-[0.16em] text-white/50">
            7 subjects
          </span>
          <span className="num text-[0.7rem] font-medium text-[#A3FF8F]">2nd in class</span>
        </div>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.7, duration: 0.6 }}
        className="absolute -left-4 top-16 hidden animate-float rounded-xl border border-white/10 bg-[#151B17]/95 px-3 py-2 shadow-xl backdrop-blur sm:block"
      >
        <p className="text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">Graded</p>
        <p className="num font-heading text-sm font-semibold text-primary">A · 92</p>
      </motion.div>

      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.9, duration: 0.6 }}
        className="absolute -right-3 bottom-14 hidden animate-float-slow rounded-xl border border-white/10 bg-[#151B17]/95 px-3 py-2 shadow-xl backdrop-blur sm:block"
      >
        <p className="text-[0.58rem] uppercase tracking-[0.14em] text-muted-foreground">Average</p>
        <p className="num font-heading text-sm font-semibold text-primary">84.3%</p>
      </motion.div>
    </div>
  );
}