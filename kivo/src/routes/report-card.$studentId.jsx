import { createFileRoute, Link } from "@tanstack/react-router";
import Logo from "@/components/brand/Logo";
import ReportCardView from "@/components/ReportCardView";

export const Route = createFileRoute("/report-card/$studentId")({
  validateSearch: (s) => ({
    session: s.session || undefined,
    term: s.term || undefined,
  }),
  head: () => ({ meta: [{ title: "Report card — KIVO" }] }),
  component: ReportCardPage,
});

function ReportCardPage() {
  const { studentId } = Route.useParams();
  const search = Route.useSearch();

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="no-print mx-auto mb-6 flex max-w-[900px] items-center justify-between">
        <Link to="/admin/report-cards">
          <Logo size={30} />
        </Link>
        <span className="text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground/60">
          Greenfield Academy · report sheet
        </span>
      </div>

      <ReportCardView
        studentId={studentId}
        session={search.session}
        term={search.term}
        backTo="/admin/report-cards"
        backLabel="Back to report cards"
      />
    </div>
  );
}