import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import FormDialog from "@/components/FormDialog";
import ConfirmDelete from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/sessions")({
  head: () => ({ meta: [{ title: "Academic sessions — KIVO" }] }),
  component: AdminSessions,
});

const prettyDate = (value) => {
  if (!value) return "—";
  try {
    return format(new Date(`${value}T00:00:00`), "d MMM yyyy");
  } catch {
    return value;
  }
};

const TERM_NAMES = ["First Term", "Second Term", "Third Term"];

function AdminSessions() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [termSession, setTermSession] = useState(null);
  const [editingTerm, setEditingTerm] = useState(null);
  const [termDialogOpen, setTermDialogOpen] = useState(false);
  const schoolsQ = useQuery({
    queryKey: ["School", "all"],
    queryFn: api.schools,
  });
  const schoolId = schoolsQ.data?.[0]?.id;
  const sessionsQ = useQuery({
    queryKey: ["AcademicSession", "all"],
    queryFn: api.sessions,
  });
  const sessions = sessionsQ.data ?? [];

  const fields = [
    { name: "name", label: "Session", required: true, placeholder: "2026/2027" },
    { name: "start_date", label: "Start date", type: "date", required: true },
    { name: "end_date", label: "End date", type: "date", required: true },
  ];
  const existingTermNames = new Set((termSession?.terms || []).map((term) => term.name));
  const termNameOptions = TERM_NAMES
    .filter((name) => !existingTermNames.has(name) || name === editingTerm?.name)
    .map((name) => ({ value: name, label: name }));
  const termFields = [
    {
      name: "name",
      label: "Term",
      type: "select",
      required: true,
      options: termNameOptions,
    },
    { name: "start_date", label: "Start date", type: "date", required: true },
    { name: "end_date", label: "End date", type: "date", required: true },
  ];

  const save = async (values) => {
    if (editing) {
      await api.updateSession(editing.id, values);
      toast.success("Session updated");
    } else {
      await api.createSession({
        ...values,
        school: schoolId,
        is_active: true,
      });
      toast.success("Session added and set as current");
    }
    await queryClient.invalidateQueries({ queryKey: ["AcademicSession"] });
  };

  const setCurrent = async (session) => {
    try {
      await api.updateSession(session.id, { is_active: true });
      toast.success(`${session.name} is now the current session`);
      await queryClient.invalidateQueries({ queryKey: ["AcademicSession"] });
    } catch (error) {
      toast.error(error.message || "Could not change the current session.");
    }
  };

  const openTermDialog = (session, term = null) => {
    setTermSession(session);
    setEditingTerm(term);
    setTermDialogOpen(true);
  };

  const saveTerm = async (values) => {
    if (!termSession) return;
    const payload = {
      ...values,
      is_active: editingTerm
        ? editingTerm.is_active
        : !(termSession.terms || []).some((term) => term.is_active),
    };
    if (editingTerm) {
      await api.updateTerm(termSession.id, editingTerm.id, payload);
      toast.success("Term updated");
    } else {
      await api.createTerm(termSession.id, payload);
      toast.success("Term added");
    }
    await queryClient.invalidateQueries({ queryKey: ["AcademicSession"] });
  };

  const setCurrentTerm = async (session, term) => {
    try {
      await api.updateTerm(session.id, term.id, { is_active: true });
      toast.success(`${term.name} is now the current term`);
      await queryClient.invalidateQueries({ queryKey: ["AcademicSession"] });
    } catch (error) {
      toast.error(error.message || "Could not change the current term.");
    }
  };

  const remove = async () => {
    try {
      await api.deleteSession(toDelete.id);
      toast.success("Session removed");
      setToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["AcademicSession"] });
    } catch (error) {
      toast.error(error.message || "Could not remove this session.");
    }
  };

  const queryError = schoolsQ.error || sessionsQ.error;
  const loading = schoolsQ.isLoading || sessionsQ.isLoading;

  return (
    <div className="space-y-6">
      <PageHead
        title="Academic sessions"
        desc="Sessions group every result. Each session runs its terms, so past results stay on file."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          disabled={!schoolId}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-1 h-4 w-4" /> Add session
        </Button>
      </PageHead>

      {loading && <ApiLoading label="Loading sessions from Django…" />}
      <ApiErrorMessage error={queryError} />

      <div className="grid gap-3 sm:grid-cols-2">
        {sessions.map((session) => (
          <div
            key={session.id}
            className={cn(
              "group rounded-2xl border bg-card/70 p-5 transition-all",
              session.is_active ? "border-primary/30" : "border-white/[0.07] hover:border-white/15"
            )}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary/70" />
                  <p className="font-heading text-lg font-semibold tracking-[-0.02em]">
                    {session.name}
                  </p>
                  {session.is_active && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-primary">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[0.76rem] text-muted-foreground">
                  {prettyDate(session.start_date)} → {prettyDate(session.end_date)}
                </p>
              </div>
              <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => {
                    setEditing(session);
                    setDialogOpen(true);
                  }}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/5 hover:text-primary"
                  aria-label={`Edit ${session.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setToDelete(session)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive-foreground"
                  aria-label={`Delete ${session.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
              {(session.terms || []).map((term) => (
                <div key={term.id} className="flex items-center gap-1">
                  <button
                    onClick={() => openTermDialog(session, term)}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[0.7rem]",
                      term.is_active
                        ? "bg-primary/10 text-primary"
                        : "bg-white/[0.04] text-muted-foreground"
                    )}
                    title={`${prettyDate(term.start_date)} – ${prettyDate(term.end_date)} · Edit term`}
                  >
                    {term.name}
                  </button>
                  {!term.is_active && (
                    <button
                      onClick={() => setCurrentTerm(session, term)}
                      className="rounded p-1 text-muted-foreground hover:text-primary"
                      aria-label={`Set ${term.name} as current`}
                      title="Set as current term"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
              {!session.terms?.length && (
                <span className="text-[0.7rem] text-muted-foreground">
                  Add terms before teachers can enter results.
                </span>
              )}
              {termNameOptions.length > 0 && (
                <button
                  onClick={() => openTermDialog(session)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[0.68rem] text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
                >
                  <Plus className="h-3 w-3" /> Add term
                </button>
              )}
              {!session.is_active && (
                <button
                  onClick={() => setCurrent(session)}
                  className="ml-auto inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-[0.68rem] text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary"
                >
                  <Check className="h-3 w-3" /> Set current
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!loading && !queryError && sessions.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-[0.85rem] text-muted-foreground">
          No academic sessions exist for this school. Add one here to enable student enrollment.
        </div>
      )}

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit session" : "Add session"}
        description="New sessions are saved to this school's Django records and set as the current session."
        fields={fields}
        initial={editing || {}}
        onSubmit={save}
        submitLabel={editing ? "Save changes" : "Add session"}
      />

      <FormDialog
        open={termDialogOpen}
        onOpenChange={setTermDialogOpen}
        title={editingTerm ? "Edit term" : `Add term${termSession ? ` · ${termSession.name}` : ""}`}
        description="Term dates must fall within the academic session and cannot overlap another term."
        fields={termFields}
        initial={editingTerm || {}}
        onSubmit={saveTerm}
        submitLabel={editingTerm ? "Save term" : "Add term"}
      />

      <ConfirmDelete
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        onConfirm={remove}
        title={`Remove ${toDelete?.name || "this session"}?`}
        description="Enrollments, terms, and results linked to this session will be removed."
      />
    </div>
  );
}
