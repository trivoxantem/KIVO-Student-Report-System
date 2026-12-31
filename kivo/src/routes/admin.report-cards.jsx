import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Printer } from "lucide-react";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import StatusPill from "@/components/StatusPill";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useCurrentSession from "@/hooks/useCurrentSession";
import { fmt } from "@/lib/demo";

export const Route = createFileRoute("/admin/report-cards")({
  head: () => ({ meta: [{ title: "Report cards — KIVO" }] }),
  component: AdminReportCards,
});

function AdminReportCards() {
  const { sessionId: currentSessionId, termId: currentTermId } = useCurrentSession();
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [status, setStatus] = useState("published");

  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });
  const sessions = sessionsQ.data ?? [];
  const session = sessions.find((item) => String(item.id) === String(sessionId));
  const terms = session?.terms ?? [];

  useEffect(() => {
    if (!sessionId && sessions.length) {
      const active = sessions.find((item) => String(item.id) === String(currentSessionId));
      setSessionId(String(active?.id || sessions[0].id));
    }
  }, [currentSessionId, sessionId, sessions]);
  useEffect(() => {
    if (terms.length && !terms.some((item) => String(item.id) === String(termId))) {
      const active = terms.find((item) => String(item.id) === String(currentTermId)) ||
        terms.find((item) => item.is_active) || terms[0];
      setTermId(String(active.id));
    }
  }, [currentTermId, termId, terms]);

  const cardsQ = useQuery({
    queryKey: ["ReportCard", "list", sessionId, termId],
    queryFn: () => api.reportCards({ academic_session: sessionId, term: termId }),
    enabled: Boolean(sessionId && termId),
  });
  const allCards = cardsQ.data ?? [];
  const cards = status === "all" ? allCards : allCards.filter((card) => card.status === status);

  return (
    <div className="space-y-6">
      <PageHead
        title="Report cards"
        desc="Preview, print, and download generated student report cards."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={sessionId} onValueChange={(value) => { setSessionId(value); setTermId(""); }}>
          <SelectTrigger className="h-9 w-[170px] rounded-full border-white/10 bg-white/[0.03] text-[0.78rem]">
            <SelectValue placeholder="Academic session" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#111715]">
            {sessions.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={termId} onValueChange={setTermId}>
          <SelectTrigger className="h-9 w-[150px] rounded-full border-white/10 bg-white/[0.03] text-[0.78rem]">
            <SelectValue placeholder="Term" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#111715]">
            {terms.map((item) => <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-[140px] rounded-full border-white/10 bg-white/[0.03] text-[0.78rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#111715]">
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="submitted">Submitted</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
          </SelectContent>
        </Select>
        <span className="num ml-auto text-[0.72rem] text-muted-foreground">{cards.length} cards</span>
      </div>

      {(sessionsQ.isLoading || cardsQ.isLoading) && <ApiLoading label="Loading report cards…" />}
      <ApiErrorMessage error={sessionsQ.error || cardsQ.error} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <div
            key={`${card.student_id}-${card.session_id}-${card.term_id}`}
            className="flex flex-col rounded-2xl border border-white/[0.07] bg-card/70 p-5 transition-all hover:-translate-y-0.5 hover:border-primary/25"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-heading text-[0.94rem] font-semibold">{card.student_name}</p>
                <p className="num text-[0.68rem] text-muted-foreground">
                  {card.admission_no} · {card.class_name}
                </p>
              </div>
              <StatusPill status={card.status} />
            </div>
            <div className="mt-3 flex items-end justify-between border-t border-white/[0.06] pt-3">
              <div>
                <p className="text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/60">
                  {card.term} · {card.session}
                </p>
                <p className="num mt-0.5 font-heading text-xl font-semibold text-primary">
                  {card.average != null ? `${fmt(card.average)}%` : "—"}
                </p>
              </div>
              <Link
                to="/report-card/$studentId"
                params={{ studentId: card.student_id }}
                search={{ session: card.session, term: card.term }}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[0.72rem] text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
              >
                <Printer className="h-3.5 w-3.5" /> Open
              </Link>
            </div>
          </div>
        ))}
      </div>

      {!cardsQ.isLoading && cards.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-white/10 py-14 text-center">
          <FileText className="h-6 w-6 text-muted-foreground/40" />
          <p className="text-[0.85rem] text-muted-foreground">No {status === "all" ? "" : status} report cards for this period.</p>
        </div>
      )}
    </div>
  );
}
