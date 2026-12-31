import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, FileText, Send, ShieldCheck, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import ReportCard from "@/components/ReportCard";
import StatusPill from "@/components/StatusPill";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import useCurrentSession from "@/hooks/useCurrentSession";
import { fmt } from "@/lib/demo";

export const Route = createFileRoute("/admin/results")({
  head: () => ({ meta: [{ title: "Results — KIVO" }] }),
  component: AdminResults,
});

function AdminResults() {
  const queryClient = useQueryClient();
  const { sessionId: currentSessionId, termId: currentTermId } = useCurrentSession();
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [classRoomId, setClassRoomId] = useState("all");
  const [reviewing, setReviewing] = useState(null);

  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });
  const sessions = sessionsQ.data ?? [];
  const session = sessions.find((item) => String(item.id) === String(sessionId));
  const terms = session?.terms ?? [];
  const classesQ = useQuery({
    queryKey: ["SchoolClass", "all"],
    queryFn: api.classes,
  });

  useEffect(() => {
    if (!sessionId && sessions.length) {
      const active = sessions.find((item) => String(item.id) === String(currentSessionId));
      setSessionId(String(active?.id || sessions[0].id));
    }
  }, [currentSessionId, sessionId, sessions]);

  useEffect(() => {
    if (terms.length && !terms.some((item) => String(item.id) === String(termId))) {
      const active = terms.find((item) => item.is_active) || terms[0];
      setTermId(String(active.id));
    }
  }, [currentTermId, termId, terms]);

  const filters = {
    academic_session: sessionId,
    term: termId,
    ...(classRoomId !== "all" ? { class_room: classRoomId } : {}),
  };
  const cardsQ = useQuery({
    queryKey: ["ReportCard", "admin", filters],
    queryFn: () => api.reportCards(filters),
    enabled: Boolean(sessionId && termId),
  });
  const missingQ = useQuery({
    queryKey: ["ReportCard", "missing", filters],
    queryFn: () => api.missingScores(filters),
    enabled: Boolean(sessionId && termId),
  });
  const cards = cardsQ.data ?? [];
  const reviewQ = useQuery({
    queryKey: ["ReportCard", "preview", reviewing?.student_id, sessionId, termId],
    queryFn: () => api.reportCardPreview(reviewing.student_id, sessionId, termId),
    enabled: Boolean(reviewing && sessionId && termId),
  });
  const preview = reviewQ.data;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["ReportCard"] });
    await queryClient.invalidateQueries({ queryKey: ["Result"] });
  };

  const approve = async (card) => {
    try {
      await api.approveReport(card.student_id, sessionId, termId);
      toast.success(`${card.student_name}'s report approved`);
      await refresh();
      setReviewing((current) => current ? { ...current, status: "approved" } : current);
    } catch (error) {
      toast.error(error.message || "Could not approve this report.");
    }
  };

  const publish = async (card) => {
    try {
      await api.publishReport(card.student_id, sessionId, termId);
      toast.success(`${card.student_name}'s report published`);
      await refresh();
      setReviewing((current) => current ? { ...current, status: "published" } : current);
    } catch (error) {
      toast.error(error.message || "Could not publish this report.");
    }
  };

  const returnForCorrection = async (card) => {
    const reason = window.prompt("Enter the correction reason for the teacher:");
    if (!reason?.trim()) return;
    try {
      await api.returnReport(card.student_id, sessionId, termId, reason);
      toast.success(`${card.student_name}'s report returned for correction`);
      await refresh();
      setReviewing((current) => current ? { ...current, status: "draft" } : current);
    } catch (error) {
      toast.error(error.message || "Could not return this report.");
    }
  };

  const publishApproved = async () => {
    const approved = cards.filter((card) => card.status === "approved");
    if (!approved.length) {
      toast.error("There are no approved reports to publish.");
      return;
    }
    let publishedCount = 0;
    for (const card of approved) {
      try {
        await api.publishReport(card.student_id, sessionId, termId);
        publishedCount += 1;
      } catch (error) {
        toast.error(`${card.student_name}: ${error.message}`);
      }
    }
    if (publishedCount) toast.success(`${publishedCount} report card(s) published`);
    await refresh();
  };

  const count = (status) => cards.filter((card) => card.status === status).length;

  return (
    <div className="space-y-6">
      <PageHead
        title="Results"
        desc="Review submitted scores, approve completed reports, and publish them for students."
      >
        <Button
          onClick={publishApproved}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <CheckCircle2 className="mr-1 h-4 w-4" /> Publish approved
        </Button>
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Draft", status: "draft", tone: "text-muted-foreground" },
          { label: "Submitted", status: "submitted", tone: "text-sky-300" },
          { label: "Approved", status: "approved", tone: "text-amber-300" },
          { label: "Published", status: "published", tone: "text-primary" },
        ].map((item) => (
          <div key={item.status} className="rounded-2xl border border-white/[0.07] bg-card/70 p-4">
            <p className="text-[0.64rem] uppercase tracking-[0.14em] text-muted-foreground">{item.label}</p>
            <p className={`num mt-2 font-heading text-2xl font-semibold ${item.tone}`}>{count(item.status)}</p>
          </div>
        ))}
      </div>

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
        <Select value={classRoomId} onValueChange={setClassRoomId}>
          <SelectTrigger className="h-9 w-[150px] rounded-full border-white/10 bg-white/[0.03] text-[0.78rem]">
            <SelectValue placeholder="All classes" />
          </SelectTrigger>
          <SelectContent className="border-white/10 bg-[#111715]">
            <SelectItem value="all">All classes</SelectItem>
            {(classesQ.data ?? []).map((item) => (
              <SelectItem key={item.id} value={String(item.id)}>
                {item.name}{item.section ? ` ${item.section}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="num ml-auto text-[0.72rem] text-muted-foreground">{cards.length} report cards</span>
      </div>

      {(sessionsQ.isLoading || cardsQ.isLoading) && <ApiLoading label="Loading report cards…" />}
      <ApiErrorMessage error={sessionsQ.error || classesQ.error || cardsQ.error || missingQ.error} />

      {missingQ.data?.length > 0 && (
        <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-[0.78rem] text-amber-100">
          {missingQ.data.length} student(s) have missing or unapproved required subject scores. Open a report to review the gaps.
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/70">
                <th className="px-4 py-3 font-medium">Student</th>
                <th className="px-4 py-3 font-medium">Class</th>
                <th className="px-4 py-3 text-center font-medium">Subjects</th>
                <th className="px-4 py-3 text-center font-medium">Average</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Review</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((card) => (
                <tr key={`${card.student_id}-${card.session_id}-${card.term_id}`} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.025]">
                  <td className="px-4 py-3">
                    <p className="font-medium">{card.student_name}</p>
                    <p className="num text-[0.68rem] text-muted-foreground">{card.admission_no}</p>
                  </td>
                  <td className="px-4 py-3">{card.class_name}</td>
                  <td className="num px-4 py-3 text-center text-muted-foreground">{card.subject_count ?? 0}</td>
                  <td className="num px-4 py-3 text-center font-semibold">{card.average != null ? `${fmt(card.average)}%` : "—"}</td>
                  <td className="px-4 py-3"><StatusPill status={card.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setReviewing(card)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1 text-[0.72rem] text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
                    >
                      <Eye className="h-3.5 w-3.5" /> Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!cardsQ.isLoading && cards.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <FileText className="h-6 w-6 text-muted-foreground/40" />
            <p className="text-[0.85rem] text-muted-foreground">No report cards for this period.</p>
          </div>
        )}
      </div>

      <Dialog open={!!reviewing} onOpenChange={(open) => !open && setReviewing(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto border-white/10 bg-[#0B0F0D] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">Review report card</DialogTitle>
            <DialogDescription className="text-[0.8rem] text-muted-foreground">
              {reviewing?.student_name} · {reviewing?.class_name} · {reviewing?.term} {reviewing?.session}
            </DialogDescription>
          </DialogHeader>
          {reviewQ.isLoading && <ApiLoading label="Loading report preview…" />}
          <ApiErrorMessage error={reviewQ.error} />
          {preview && (
            <>
              <ReportCard
                student={{
                  full_name: preview.full_name,
                  admission_no: preview.admission_no,
                  class_name: preview.class_name,
                }}
                results={preview.results}
                card={preview}
              />
              {(preview.missing_required_subjects?.length > 0 || preview.unapproved_required_subjects?.length > 0) && (
                <div className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-[0.76rem] text-amber-100">
                  <p className="font-semibold">Required subject scores need attention</p>
                  {[...preview.missing_required_subjects || [], ...preview.unapproved_required_subjects || []]
                    .map((item) => item.name)
                    .filter((name, index, names) => names.indexOf(name) === index)
                    .join(", ")}
                </div>
              )}
            </>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {reviewing?.status === "published" && (
              <span className="mr-auto inline-flex items-center gap-1.5 text-[0.76rem] text-primary">
                <CheckCircle2 className="h-4 w-4" /> Visible to the student
              </span>
            )}
            {reviewing?.status === "submitted" && (
              <Button
                variant="outline"
                onClick={() => approve(reviewing)}
                className="rounded-full border-amber-400/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20"
              >
                <ShieldCheck className="mr-1 h-4 w-4" /> Approve
              </Button>
            )}
            {reviewing?.status === "approved" && (
              <Button onClick={() => publish(reviewing)} className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
                <Send className="mr-1 h-4 w-4" /> Publish report card
              </Button>
            )}
            {["submitted", "approved", "published"].includes(reviewing?.status) && (
              <Button
                variant="outline"
                onClick={() => returnForCorrection(reviewing)}
                className="rounded-full border-white/10"
              >
                <Undo2 className="mr-1 h-4 w-4" /> Return for correction
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
