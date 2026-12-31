import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api, normalizeClass } from "@/api/client";
import PageHead from "@/components/PageHead";
import FormDialog from "@/components/FormDialog";
import ConfirmDelete from "@/components/ConfirmDelete";
import { ApiErrorMessage } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/classes")({
  head: () => ({ meta: [{ title: "Classes — KIVO" }] }),
  component: AdminClasses,
});

function AdminClasses() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const classesQ = useQuery({
    queryKey: ["SchoolClass", "admin"],
    queryFn: async () => (await api.classes()).map(normalizeClass),
  });
  const schoolsQ = useQuery({
    queryKey: ["School", "all"],
    queryFn: api.schools,
  });

  const classes = classesQ.data ?? [];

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
    { name: "name", label: "Class name", required: true, placeholder: "JSS 1" },
    { name: "section", label: "Section (optional)", placeholder: "A" },
  ];

  const save = async (values) => {
    const payload = {
      school: Number(values.school),
      name: values.name.trim(),
      section: values.section.trim(),
    };
    if (editing) {
      await api.updateClass(editing.id, payload);
      toast.success("Class updated");
    } else {
      await api.createClass(payload);
      toast.success("Class added");
    }
    await queryClient.invalidateQueries({ queryKey: ["SchoolClass"] });
  };

  const remove = async () => {
    try {
      await api.deleteClass(toDelete.id);
      toast.success("Class removed");
      setToDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["SchoolClass"] });
    } catch (error) {
      toast.error(error.message || "Could not remove this class.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Classes"
        desc="The classes results are entered and reported against."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-1 h-4 w-4" /> Add class
        </Button>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {classesQ.isLoading &&
          [0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-white/[0.06] bg-card/60" />
          ))}

        {classes.map((c) => {
          const count = c.student_count ?? 0;
          return (
            <div
              key={c.id}
              className="group rounded-2xl border border-white/[0.07] bg-card/70 p-5 transition-all hover:-translate-y-0.5 hover:border-primary/25"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-heading text-lg font-semibold tracking-[-0.02em]">{c.name}</p>
                  <p className="text-[0.74rem] text-muted-foreground">{c.school_name || "School class"}</p>
                </div>
                <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    onClick={() => {
                      setEditing(c);
                      setDialogOpen(true);
                    }}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/5 hover:text-primary"
                    aria-label="Edit class"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setToDelete(c)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive-foreground"
                    aria-label="Delete class"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <span className="flex items-center gap-1.5 text-[0.76rem] text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> {count} students
                </span>
                <span className="text-[0.72rem] text-muted-foreground/60">
                  {c.section ? `Section ${c.section}` : "No section"}
                </span>
              </div>

              <ApiErrorMessage error={classesQ.error || schoolsQ.error} />
            </div>
          );
        })}
      </div>

      {!classesQ.isLoading && classes.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-[0.85rem] text-muted-foreground">
          No classes yet.
        </div>
      )}

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit class" : "Add class"}
        fields={fields}
        initial={editing || {}}
        onSubmit={save}
        submitLabel={editing ? "Save changes" : "Add class"}
      />

      <ConfirmDelete
        open={!!toDelete}
        onOpenChange={(v) => !v && setToDelete(null)}
        onConfirm={remove}
        title={`Remove ${toDelete?.name || "this class"}?`}
        description="Students keep their records; the class is removed from lists and dropdowns."
      />
    </div>
  );
}