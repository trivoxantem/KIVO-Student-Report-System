import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, normalizeSubject } from "@/api/client";
import PageHead from "@/components/PageHead";
import FormDialog from "@/components/FormDialog";
import ConfirmDelete from "@/components/ConfirmDelete";
import { ApiErrorMessage } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/subjects")({
  head: () => ({ meta: [{ title: "Subjects — KIVO" }] }),
  component: AdminSubjects,
});

function AdminSubjects() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const subjectsQ = useQuery({
    queryKey: ["Subject", "admin"],
    queryFn: async () => (await api.subjects()).map(normalizeSubject),
  });
  const classesQ = useQuery({
    queryKey: ["SchoolClass", "admin"],
    queryFn: api.classes,
  });
  const schoolsQ = useQuery({
    queryKey: ["School", "all"],
    queryFn: api.schools,
  });
  const subjects = subjectsQ.data ?? [];

  const fields = [
    {
      name: "school",
      label: "School",
      type: "select",
      required: true,
      options: (schoolsQ.data ?? []).map((school) => ({
        value: String(school.id),
        label: school.name,
      })),
    },
    { name: "name", label: "Subject name", required: true, placeholder: "Mathematics" },
    {
      name: "classes",
      label: "Classes offering it",
      type: "multiselect",
      options: (classesQ.data ?? []).map((classRoom) => ({
        value: String(classRoom.id),
        label: `${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`,
      })),
      hint: "Select each class that offers this subject.",
    },
    { name: "subject_code", label: "Subject code", placeholder: "MTH" },
  ];

  const save = async (values) => {
    const payload = {
      school: Number(values.school),
      name: values.name.trim(),
      subject_code: values.subject_code.trim(),
      classes: values.classes.map(Number),
    };
    if (editing) {
      await api.updateSubject(editing.id, payload);
      toast.success("Subject updated");
    } else {
      await api.createSubject(payload);
      toast.success("Subject added");
    }
    await queryClient.invalidateQueries({ queryKey: ["Subject"] });
  };

  const remove = async () => {
    try {
      await api.deleteSubject(toDelete.id);
      toast.success("Subject removed");
      setToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["Subject"] });
    } catch (error) {
      toast.error(error.message || "Could not remove this subject.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Subjects"
        desc="Each subject is entered separately by its teacher, then combined into one report card."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-1 h-4 w-4" /> Add subject
        </Button>
      </PageHead>

      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/70">
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Subject</th>
                <th className="px-4 py-3 font-medium">Classes</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {subjectsQ.isLoading &&
                [0, 1, 2, 3].map((i) => (
                  <tr key={i} className="border-b border-white/[0.04]">
                    <td colSpan={4} className="px-4 py-3">
                      <div className="h-5 animate-pulse rounded bg-white/[0.04]" />
                    </td>
                  </tr>
                ))}
              {subjects.map((s) => (
                <tr
                  key={s.id}
                  className="group border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="num px-4 py-3 text-[0.74rem] text-primary/80">{s.subject_code || "—"}</td>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(s.classes || []).map((c, index) => (
                        <span
                          key={`${c}-${index}`}
                          className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[0.7rem] text-foreground/80"
                        >
                          {c}
                        </span>
                      ))}
                      {(s.classes || []).length === 0 && (
                        <span className="text-[0.72rem] text-muted-foreground">—</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditing(s);
                          setDialogOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-primary"
                        aria-label="Edit subject"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => setToDelete(s)}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive-foreground"
                        aria-label="Delete subject"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!subjectsQ.isLoading && subjects.length === 0 && (
          <div className="px-4 py-14 text-center text-[0.85rem] text-muted-foreground">
            No subjects yet. Add the first one.
          </div>
        )}
      </div>

      <ApiErrorMessage error={subjectsQ.error || classesQ.error || schoolsQ.error} />

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit subject" : "Add subject"}
        fields={fields}
        initial={editing ? { ...editing, classes: editing.class_ids } : {}}
        onSubmit={save}
        submitLabel={editing ? "Save changes" : "Add subject"}
      />

      <ConfirmDelete
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        onConfirm={remove}
        title={`Remove ${toDelete?.name || "this subject"}?`}
        description="Existing scores stay in the records."
      />
    </div>
  );
}