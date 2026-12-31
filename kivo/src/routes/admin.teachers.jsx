import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Mail, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, normalizeTeacher } from "@/api/client";
import AccountStatusBadge from "@/components/AccountStatusBadge";
import FormDialog from "@/components/FormDialog";
import InvitationLinkDialog from "@/components/InvitationLinkDialog";
import PageHead from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import useCurrentSession from "@/hooks/useCurrentSession";
import { initialsOf } from "@/lib/demo";

export const Route = createFileRoute("/admin/teachers")({
  head: () => ({ meta: [{ title: "Teachers — KIVO" }] }),
  component: AdminTeachers,
});

function AdminTeachers() {
  const queryClient = useQueryClient();
  const { sessionId, sessions, isLoading: sessionsLoading } = useCurrentSession();
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [invitation, setInvitation] = useState(null);

  const schoolsQ = useQuery({
    queryKey: ["School", "all"],
    queryFn: api.schools,
  });
  const schoolId =
    sessions.find((item) => String(item.id) === String(sessionId))?.school ||
    schoolsQ.data?.[0]?.id ||
    "";
  const classesQ = useQuery({
    queryKey: ["SchoolClass", "onboarding", schoolId],
    queryFn: () => api.classes({ school: schoolId }),
    enabled: Boolean(schoolId),
  });
  const subjectsQ = useQuery({
    queryKey: ["Subject", "onboarding", schoolId],
    queryFn: () => api.subjects({ school: schoolId }),
    enabled: Boolean(schoolId),
  });
  const teachersQ = useQuery({
    queryKey: ["Teacher", "admin", schoolId, sessionId],
    queryFn: async () => (await api.teachers({
      school: schoolId,
      academic_session: sessionId,
    })).map(normalizeTeacher),
    enabled: Boolean(schoolId),
  });
  const teachers = teachersQ.data ?? [];

  const fields = [
    { name: "first_name", label: "First name", required: true, placeholder: "Ngozi" },
    { name: "last_name", label: "Last name", required: true, placeholder: "Eze" },
    { name: "employee_number", label: "Employee number", required: true, placeholder: "GF/T/004" },
    { name: "email", label: "Email address (optional)", type: "email", placeholder: "teacher@school.edu" },
    { name: "phone_number", label: "Phone number", required: true, placeholder: "+234 …" },
    {
      name: "classes",
      label: "Assigned classes",
      type: "multiselect",
      required: true,
      full: true,
      options: (classesQ.data ?? []).map((classRoom) => ({
        value: String(classRoom.id),
        label: `${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`,
      })),
    },
    {
      name: "subjects",
      label: "Assigned subjects",
      type: "multiselect",
      required: true,
      full: true,
      hint: "Each selected subject must already be assigned to every selected class.",
      options: (subjectsQ.data ?? []).map((subject) => ({
        value: String(subject.id),
        label: subject.name,
      })),
    },
  ];

  const save = async (values) => {
    const payload = {
      ...values,
      school: schoolId,
      academic_session: sessionId,
    };
    if (editing) {
      await api.updateTeacher(editing.id, payload);
      toast.success("Teacher details updated");
    } else {
      const created = await api.createTeacher(payload);
      setInvitation(created);
      toast.success("Teacher registered");
    }
    await queryClient.invalidateQueries({ queryKey: ["Teacher"] });
  };

  const shareInvitation = async (teacher) => {
    try {
      setInvitation(await api.teacherInvitation(teacher.id));
    } catch (error) {
      toast.error(error.message || "Could not create an activation link.");
    }
  };

  const queryError = schoolsQ.error || classesQ.error || subjectsQ.error || teachersQ.error;
  const canRegister = Boolean(
    schoolId &&
    sessionId &&
    classesQ.data?.length &&
    subjectsQ.data?.length
  );

  return (
    <div className="space-y-6">
      <PageHead
        title="Teachers"
        desc="Register teachers, assign current-session classes and subjects, and share account activation links."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          disabled={!canRegister}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-1 h-4 w-4" /> Add teacher
        </Button>
      </PageHead>

      {!sessionsLoading && !sessionId && (
        <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-[0.78rem] text-amber-200">
          Create an academic session, classes, and subjects before registering teachers.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/70">
                <th className="px-4 py-3 font-medium">Teacher name</th>
                <th className="px-4 py-3 font-medium">Employee number</th>
                <th className="px-4 py-3 font-medium">Email address</th>
                <th className="px-4 py-3 font-medium">Assigned classes</th>
                <th className="px-4 py-3 font-medium">Assigned subjects</th>
                <th className="px-4 py-3 font-medium">Account status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(teachersQ.isLoading || classesQ.isLoading || subjectsQ.isLoading) &&
                [0, 1, 2, 3].map((index) => (
                  <tr key={index} className="border-b border-white/[0.04]">
                    <td colSpan={7} className="px-4 py-3">
                      <div className="h-6 animate-pulse rounded bg-white/[0.04]" />
                    </td>
                  </tr>
                ))}
              {teachers.map((teacher) => (
                <tr
                  key={teacher.id}
                  className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 font-heading text-[0.68rem] font-semibold text-primary">
                        {initialsOf(teacher.full_name)}
                      </span>
                      <span className="font-medium">{teacher.full_name}</span>
                    </div>
                  </td>
                  <td className="num px-4 py-3 text-[0.76rem] text-muted-foreground">
                    {teacher.employee_number}
                  </td>
                  <td className="px-4 py-3 text-[0.76rem] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3 w-3" />
                      {teacher.email || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <TagList items={teacher.classes} />
                  </td>
                  <td className="px-4 py-3">
                    <TagList items={teacher.subjects} subject />
                  </td>
                  <td className="px-4 py-3">
                    <AccountStatusBadge status={teacher.account_status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditing(teacher);
                          setDialogOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-primary"
                        aria-label={`Edit ${teacher.full_name}`}
                        title="Edit teacher"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {teacher.account_status !== "Active" && (
                        <button
                          onClick={() => shareInvitation(teacher)}
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                          aria-label={`Share activation link for ${teacher.full_name}`}
                          title="Create a fresh activation link"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {queryError && (
          <div className="px-4 py-10 text-center">
            <p className="text-[0.82rem] text-muted-foreground">
              Could not load school onboarding data.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                schoolsQ.refetch();
                classesQ.refetch();
                subjectsQ.refetch();
                teachersQ.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        )}
        {!teachersQ.isLoading && !queryError && teachers.length === 0 && (
          <div className="py-14 text-center text-[0.85rem] text-muted-foreground">
            No teachers are registered for this school yet.
          </div>
        )}
      </div>

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit teacher" : "Add teacher"}
        description="The account remains invitation pending until the teacher sets a password from their activation link."
        fields={fields}
        initial={editing
          ? { ...editing, classes: editing.class_ids, subjects: editing.subject_ids }
          : {}}
        onSubmit={save}
        submitLabel={editing ? "Save changes" : "Register teacher"}
      />
      <InvitationLinkDialog
        invitation={invitation}
        onOpenChange={(open) => !open && setInvitation(null)}
      />
    </div>
  );
}

function TagList({ items = [], subject = false }) {
  if (!items.length) {
    return <span className="text-[0.72rem] text-muted-foreground">—</span>;
  }
  return (
    <div className="flex max-w-[230px] flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className={subject
            ? "rounded-md bg-primary/[0.08] px-2 py-0.5 text-[0.68rem] text-primary/90"
            : "rounded-md bg-white/[0.05] px-2 py-0.5 text-[0.68rem] text-foreground/80"}
        >
          {item}
        </span>
      ))}
    </div>
  );
}
