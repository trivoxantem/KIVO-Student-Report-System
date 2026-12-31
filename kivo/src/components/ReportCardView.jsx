import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { api, normalizeStudent } from "@/api/client";
import ReportCard from "@/components/ReportCard";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import { sortCards } from "@/lib/demo";

export default function ReportCardView({
  studentId,
  admissionNo,
  session,
  term,
  backTo = "/student",
  backLabel = "Back to dashboard",
}) {
  const [downloading, setDownloading] = useState(false);
  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });
  const studentQ = useQuery({
    queryKey: ["Student", "me"],
    queryFn: async () => {
      const students = (await api.students()).map(normalizeStudent);
      return students.find((item) => !admissionNo || item.admission_no === admissionNo) || students[0] || null;
    },
    enabled: !studentId,
  });

  const cardQ = useQuery({
    queryKey: ["ReportCard", "view", studentId || admissionNo, session, term],
    queryFn: async () => {
      if (studentId) {
        const selectedSession = (sessionsQ.data ?? []).find(
          (item) => item.name === session || String(item.id) === String(session)
        );
        const selectedTerm = selectedSession?.terms?.find(
          (item) => item.name === term || String(item.id) === String(term)
        );
        if (!selectedSession || !selectedTerm) {
          throw new Error("The selected academic session or term could not be found.");
        }
        return api.reportCardPreview(studentId, selectedSession.id, selectedTerm.id);
      }
      const cards = sortCards(await api.myPublishedReports());
      return cards.find((item) => (!session || item.session === session) && (!term || item.term === term)) || cards[0] || null;
    },
    enabled: studentId
      ? Boolean(sessionsQ.data && session && term)
      : Boolean(studentQ.data) && !studentQ.error,
  });

  const card = cardQ.data || null;
  const student = studentId
    ? card
      ? {
          id: card.student_id,
          full_name: card.student_name,
          admission_no: card.admission_no,
          class_name: card.class_name,
        }
      : null
    : studentQ.data;
  const results = card?.results ?? [];

  const downloadPdf = async () => {
    if (!card || card.status !== "published") return;
    setDownloading(true);
    try {
      const pdf = studentId
        ? await api.reportCardPdf(studentId, card.session_id, card.term_id)
        : await api.myPublishedReportPdf(card.session_id, card.term_id);
      const filename = [
        "KIVO",
        student?.admission_no,
        card.session,
        card.term,
      ]
        .filter(Boolean)
        .join("-")
        .replace(/[^a-zA-Z0-9._-]+/g, "-");
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename || "KIVO-report-card"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("PDF downloaded");
    } catch (error) {
      toast.error(error.message || "Could not download the PDF.");
    } finally {
      setDownloading(false);
    }
  };

  const isPublished = card?.status === "published";
  const loading = sessionsQ.isLoading || studentQ.isLoading || cardQ.isLoading;
  const error = sessionsQ.error || studentQ.error || cardQ.error;

  return (
    <div className="mx-auto w-full max-w-[900px]">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-[0.8rem] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {backLabel}
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => window.print()}
            disabled={!isPublished}
            className="rounded-full border-white/10 bg-white/[0.03] text-[0.78rem] hover:bg-white/[0.07]"
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> Print Report Card
          </Button>
          <Button
            onClick={downloadPdf}
            disabled={downloading || !isPublished}
            className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Download className="mr-1 h-3.5 w-3.5" /> {downloading ? "Preparing…" : "Download PDF"}
          </Button>
        </div>
      </div>

      {loading ? (
        <ApiLoading label="Loading report card…" />
      ) : error ? (
        <ApiErrorMessage error={error} />
      ) : !student ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center text-[0.85rem] text-muted-foreground">
          {admissionNo || studentId ? "Student not found." : "Sign in to view your report card."}
        </div>
      ) : !card ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-20 text-center">
          <p className="text-[0.9rem] text-foreground/80">No published report card yet</p>
          <p className="mt-1 text-[0.78rem] text-muted-foreground">
            Published reports will appear here when they are available.
          </p>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <ReportCard student={student} results={results} card={card} />
        </motion.div>
      )}

      {card && (
        <p className="no-print mt-4 text-center text-[0.7rem] text-muted-foreground/60">
          {card.status === "published"
            ? "Published result — visible on the student dashboard."
            : `Preview only · status: ${card.status}. Printing and PDF download are enabled after publication.`}
        </p>
      )}
    </div>
  );
}
