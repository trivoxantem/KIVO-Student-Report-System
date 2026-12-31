import { createFileRoute, Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Printer,
  School,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import Logo from "@/components/brand/Logo";
import AnimatedCounter from "@/components/AnimatedCounter";
import ReportPreview from "@/components/landing/ReportPreview";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "KIVO — School Results, Simplified." },
      {
        name: "description",
        content:
          "KIVO turns a term of scores into signed, printable report cards: teachers enter marks, admins review and publish, students see their results.",
      },
    ],
  }),
  component: LandingPage,
});

const navLinks = [
  { href: "#roles", label: "Dashboards" },
  { href: "#workflow", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#grading", label: "Grading" },
];

const roles = [
  {
    to: "/admin",
    icon: ShieldCheck,
    title: "School Admin",
    tagline: "Run the school",
    points: ["Students, teachers & classes", "Review every submission", "Approve and publish results"],
    cta: "Open admin dashboard",
  },
  {
    to: "/teacher",
    icon: ClipboardList,
    title: "Teacher",
    tagline: "Enter the scores",
    points: ["Assigned classes & subjects", "Spreadsheet entry, live totals", "Save drafts, import Excel"],
    cta: "Open teacher dashboard",
  },
  {
    to: "/student",
    icon: GraduationCap,
    title: "Student",
    tagline: "See the result",
    points: ["Latest published term", "Average and subject breakdown", "Printable report card"],
    cta: "Open student dashboard",
  },
];

const steps = [
  {
    n: "01",
    title: "Enter scores",
    body: "Pick a session, term, class and subject. Type marks straight into the grid.",
  },
  {
    n: "02",
    title: "Auto grading",
    body: "CA 1, CA 2 and Exam roll into a total, grade and remark as you type.",
  },
  {
    n: "03",
    title: "Review & approve",
    body: "The admin previews each student's report card and approves the submission.",
  },
  {
    n: "04",
    title: "Publish",
    body: "One click publishes the term. The student's report card updates instantly.",
  },
];

const features = [
  {
    icon: FileSpreadsheet,
    title: "Spreadsheet entry",
    body: "Keyboard-first score grid with range checks, missing-score flags and live totals.",
  },
  {
    icon: ArrowUpRight,
    title: "Excel in, Excel out",
    body: "Download a template for the class, fill it offline, upload it back with a preview.",
  },
  {
    icon: Settings2,
    title: "Configurable grading",
    body: "Set your own grade bands and remarks; every total follows the school's scale.",
  },
  {
    icon: Printer,
    title: "Printable report cards",
    body: "A clean white sheet with comments, signatures and a PDF download.",
  },
  {
    icon: BarChart3,
    title: "Term history",
    body: "Every session and term is kept, so past results stay a click away.",
  },
  {
    icon: Users,
    title: "Three roles, one truth",
    body: "Admin, teacher and student views of the same live school data.",
  },
];

const grades = [
  { grade: "A", range: "70 – 100", remark: "Excellent" },
  { grade: "B", range: "60 – 69", remark: "Very good" },
  { grade: "C", range: "50 – 59", remark: "Good" },
  { grade: "D", range: "40 – 49", remark: "Pass" },
  { grade: "F", range: "0 – 39", remark: "Fail" },
];

const stats = [
  { value: 11, label: "Students" },
  { value: 6, label: "Teachers" },
  { value: 7, label: "Subjects" },
  { value: 3, label: "Classes" },
];

const fadeUp = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0 },
};

function Reveal({ children, delay = 0, className = "" }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={fadeUp}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function LandingPage() {
  const reduced = useReducedMotion();

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-[720px] kivo-grid" />
        <div className="absolute -left-24 top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl animate-float-slow" />
        <div className="absolute right-0 top-[420px] h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl animate-float" />
      </div>

      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#0B0F0D]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link to="/" className="flex items-center">
            <Logo glow />
          </Link>
          <nav className="hidden items-center gap-7 md:flex">
            {navLinks.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-[0.82rem] text-muted-foreground transition-colors hover:text-foreground"
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button
              asChild
              variant="ghost"
              className="hidden rounded-full text-[0.82rem] text-primary hover:bg-primary/10 hover:text-primary md:inline-flex"
            >
              <Link to="/register-school">Register your school</Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="hidden rounded-full text-[0.82rem] text-muted-foreground hover:bg-white/5 hover:text-foreground sm:inline-flex"
            >
              <Link to="/admin">View dashboard</Link>
            </Button>
            <Button
              asChild
              className="rounded-full bg-primary px-4 text-[0.82rem] font-semibold text-primary-foreground shadow-[0_0_30px_-8px_rgba(163,255,143,0.7)] transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-[0_0_36px_-6px_rgba(163,255,143,0.85)]"
            >
              <a href="#roles">
                Explore demo <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-14 sm:pt-20">
          <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
            <div>
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/[0.07] px-3 py-1.5 text-[0.7rem] font-medium tracking-wide text-primary"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary" />
                </span>
                Greenfield Academy · live demo
              </motion.div>

              <motion.h1
                initial={reduced ? false : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="mt-6 font-heading text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.2rem]"
              >
                School Results,
                <br />
                <span className="relative inline-block text-primary">
                  Simplified.
                  <span className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-primary/30" />
                </span>
              </motion.h1>

              <motion.p
                initial={reduced ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.2 }}
                className="mt-6 max-w-lg text-[0.98rem] leading-relaxed text-muted-foreground"
              >
                KIVO carries a term of marks from the teacher's spreadsheet to a signed, printable
                report card. One place for admins to publish, teachers to enter, and students to see
                their results.
              </motion.p>

              <motion.div
                initial={reduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.3 }}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Button
                  asChild
                  size="lg"
                  className="group rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_40px_-10px_rgba(163,255,143,0.8)] transition-all hover:-translate-y-0.5 hover:bg-primary hover:shadow-[0_0_50px_-8px_rgba(163,255,143,0.9)]"
                >
                  <a href="#roles">
                    Explore demo
                    <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </a>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-full border-white/12 bg-white/[0.03] px-6 font-medium text-foreground transition-all hover:-translate-y-0.5 hover:bg-white/[0.07]"
                >
                  <Link to="/admin">View dashboard</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="ghost"
                  className="rounded-full px-5 font-medium text-primary hover:bg-primary/10 hover:text-primary"
                >
                  <Link to="/register-school">
                    Register your school <School className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              </motion.div>

              <p className="mt-5 text-[0.72rem] text-muted-foreground/70">
                No sign-in needed — explore all three dashboards with fictional demo data.
              </p>

              <div className="mt-10 grid max-w-md grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                {stats.map((s) => (
                  <div key={s.label}>
                    <p className="num font-heading text-2xl font-semibold text-foreground">
                      <AnimatedCounter value={s.value} />
                    </p>
                    <p className="mt-0.5 text-[0.68rem] uppercase tracking-[0.14em] text-muted-foreground/70">
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:pl-4">
              <ReportPreview />
            </div>
          </div>
        </section>

        <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <Reveal>
            <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Dashboards</p>
            <h2 className="mt-3 max-w-xl font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Three views of one result cycle.
            </h2>
            <p className="mt-3 max-w-xl text-[0.92rem] leading-relaxed text-muted-foreground">
              Start anywhere. Everything you change in one dashboard shows up in the others.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {roles.map((role, i) => (
              <Reveal key={role.title} delay={i * 0.08}>
                <Link
                  to={role.to}
                  className="group flex h-full flex-col rounded-2xl border border-white/[0.07] bg-card/80 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-[0_24px_60px_-30px_rgba(163,255,143,0.5)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                      <role.icon className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground/50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </div>
                  <h3 className="mt-5 font-heading text-lg font-semibold tracking-[-0.01em]">
                    {role.title}
                  </h3>
                  <p className="text-[0.78rem] text-primary/80">{role.tagline}</p>
                  <ul className="mt-4 space-y-2">
                    {role.points.map((p) => (
                      <li
                        key={p}
                        className="flex items-start gap-2 text-[0.82rem] leading-snug text-muted-foreground"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-foreground">
                    {role.cta}
                    <ArrowRight className="h-3.5 w-3.5 text-primary transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="workflow" className="scroll-mt-20 border-y border-white/5 bg-[#0E1310] py-20">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">The flow</p>
              <h2 className="mt-3 max-w-2xl font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                From a blank cell to a published report card.
              </h2>
            </Reveal>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <Reveal key={s.n} delay={i * 0.07}>
                  <div className="relative h-full rounded-2xl border border-white/[0.06] bg-card/60 p-5">
                    <span className="num font-heading text-xs font-semibold text-primary/70">
                      {s.n}
                    </span>
                    <h3 className="mt-3 font-heading text-[0.95rem] font-semibold">{s.title}</h3>
                    <p className="mt-2 text-[0.8rem] leading-relaxed text-muted-foreground">
                      {s.body}
                    </p>
                    {i < steps.length - 1 && (
                      <span className="absolute -right-3 top-1/2 hidden h-px w-6 bg-primary/25 lg:block" />
                    )}
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal delay={0.1}>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  asChild
                  className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Link to="/teacher/entry">
                    Enter a score <ArrowRight className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="rounded-full border-white/12 bg-white/[0.03] hover:bg-white/[0.07]"
                >
                  <Link to="/admin/results">
                    Review &amp; publish <FileText className="ml-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <Reveal>
            <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Built in</p>
            <h2 className="mt-3 max-w-2xl font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Everything a result office actually needs.
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.05}>
                <div className="h-full rounded-2xl border border-white/[0.06] bg-card/70 p-5 transition-colors hover:border-primary/20">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <f.icon className="h-4 w-4" />
                  </span>
                  <h3 className="mt-4 font-heading text-[0.92rem] font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-[0.8rem] leading-relaxed text-muted-foreground">
                    {f.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="grading" className="scroll-mt-20 px-5 pb-20">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-[#14201A] via-[#111815] to-[#0D1310] p-7 sm:p-10">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
              <Reveal>
                <p className="text-[0.7rem] uppercase tracking-[0.2em] text-primary/80">Grading</p>
                <h2 className="mt-3 font-heading text-3xl font-semibold tracking-[-0.03em]">
                  The school sets the scale.
                </h2>
                <p className="mt-3 max-w-sm text-[0.88rem] leading-relaxed text-muted-foreground">
                  Every total is graded against bands the admin controls — change a range and every
                  report card follows. Greenfield Academy's current scale:
                </p>
                <Button
                  asChild
                  className="mt-6 rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Link to="/admin/results">
                    Configure grading <Settings2 className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </Reveal>

              <Reveal delay={0.1}>
                <div className="space-y-2">
                  {grades.map((g) => (
                    <div
                      key={g.grade}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3"
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 font-heading text-sm font-semibold text-primary">
                          {g.grade}
                        </span>
                        <span className="num text-[0.85rem] text-foreground/90">{g.range}</span>
                      </span>
                      <span className="text-[0.78rem] text-muted-foreground">{g.remark}</span>
                    </div>
                  ))}
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="px-5 pb-24">
          <Reveal>
            <div className="mx-auto max-w-4xl rounded-3xl border border-white/[0.07] bg-card/70 px-6 py-12 text-center sm:px-12">
              <h2 className="font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                Run the whole cycle yourself.
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-[0.9rem] leading-relaxed text-muted-foreground">
                Enter a score for SS 1 Mathematics, submit it, publish it as the admin, then open the
                student's report card. It takes about a minute.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_40px_-10px_rgba(163,255,143,0.8)] transition-all hover:-translate-y-0.5 hover:bg-primary/90"
                >
                  <Link to="/teacher/entry">
                    Enter scores <ArrowRight className="ml-1 h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="rounded-full border-white/12 bg-white/[0.03] hover:bg-white/[0.07]"
                >
                  <Link to="/student">View a report card</Link>
                </Button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-white/5 bg-[#0A0E0C]">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-[0.82rem] leading-relaxed text-muted-foreground">
              A school result and report card management system. Demo school: Greenfield Academy,
              Lagos.
            </p>
          </div>
          <div>
            <p className="text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground/70">
              Dashboards
            </p>
            <ul className="mt-3 space-y-2 text-[0.82rem] text-muted-foreground">
              <li>
                <Link to="/admin" className="transition-colors hover:text-primary">
                  School admin
                </Link>
              </li>
              <li>
                <Link to="/teacher" className="transition-colors hover:text-primary">
                  Teacher
                </Link>
              </li>
              <li>
                <Link to="/student" className="transition-colors hover:text-primary">
                  Student
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground/70">
              Result flow
            </p>
            <ul className="mt-3 space-y-2 text-[0.82rem] text-muted-foreground">
              <li>
                <Link to="/teacher/entry" className="transition-colors hover:text-primary">
                  Score entry
                </Link>
              </li>
              <li>
                <Link to="/admin/results" className="transition-colors hover:text-primary">
                  Review results
                </Link>
              </li>
              <li>
                <Link to="/admin/report-cards" className="transition-colors hover:text-primary">
                  Report cards
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/5 px-5 py-5">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-[0.72rem] text-muted-foreground/60 sm:flex-row">
            <span>© 2026 KIVO. Demo data is fictional.</span>
            <span className="num">Greenfield Academy · 2025/2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}