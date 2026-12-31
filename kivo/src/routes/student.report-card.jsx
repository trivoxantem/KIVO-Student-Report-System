import { createFileRoute } from "@tanstack/react-router";
import ReportCardView from "@/components/ReportCardView";

export const Route = createFileRoute("/student/report-card")({
  validateSearch: (s) => ({
    student: s.student || undefined,
    session: s.session || undefined,
    term: s.term || undefined,
  }),
  head: () => ({ meta: [{ title: "Report card — KIVO" }] }),
  component: StudentReportCard,
});

function StudentReportCard() {
  const search = Route.useSearch();
  return (
    <ReportCardView
      admissionNo={search.student}
      session={search.session}
      term={search.term}
      backTo="/student"
      backLabel="Back to my results"
    />
  );
}