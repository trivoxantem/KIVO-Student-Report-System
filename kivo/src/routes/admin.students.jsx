import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { api, normalizeStudent } from "@/api/client";
import AccountStatusBadge from "@/components/AccountStatusBadge";
import FormDialog from "@/components/FormDialog";
import InvitationLinkDialog from "@/components/InvitationLinkDialog";
import PageHead from "@/components/PageHead";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import useCurrentSession from "@/hooks/useCurrentSession";

export const Route = createFileRoute("/admin/students")({
  head: () => ({ meta: [{ title: "Students — KIVO" }] }),
  component: AdminStudents,
});

function AdminStudents() {
  const queryClient = useQueryClient();
  const { sessionId, sessions, isLoading: sessionsLoading } = useCurrentSession();
  const [classFilter, setClassFilter] = useState("all");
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
  const classes = classesQ.data ?? [];
  const classOptions = classes.map((classRoom) => ({
    value: String(classRoom.id),
    label: `${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`,
  }));

  const studentsQ = useQuery({
    queryKey: ["Student", "admin", schoolId, sessionId, classFilter],
    queryFn: async () => (await api.students({
      school: schoolId,
      academic_session: sessionId,
      class_room: classFilter === "all" ? undefined : classFilter,
    })).map(normalizeStudent),
    enabled: Boolean(schoolId),
  });
  const students = studentsQ.data ?? [];

  const fields = [
    { name: "first_name", label: "First name", required: true, placeholder: "Adeola" },
    { name: "middle_name", label: "Middle name", placeholder: "Optional" },
    { name: "last_name", label: "Last name", required: true, placeholder: "Johnson" },
    { name: "admission_number", label: "Admission number", required: true, placeholder: "GF/2026/021" },
    {
      name: "class_room",
      label: "Class",
      type: "select",
      required: true,
      options: classOptions,
      placeholder: "Select class",
    },
    {
      name: "gender",
      label: "Gender",
      type: "select",
      required: true,
      options: ["Female", "Male", "Other"],
    },
    { name: "guardian_phone", label: "Guardian phone", required: true, placeholder: "+234 …" },
    { name: "email", label: "Email address (optional)", type: "email", placeholder: "student@example.com" },
  ];

  const save = async (values) => {
    const payload = {
      ...values,
      school: schoolId,
      academic_session: sessionId,
    };
    if (editing) {
      await api.updateStudent(editing.id, payload);
      toast.success("Student details updated");
    } else {
      const created = await api.createStudent(payload);
      setInvitation(created);
      toast.success("Student registered");
    }
    await queryClient.invalidateQueries({ queryKey: ["Student"] });
  };

  const shareInvitation = async (student) => {
    try {
      setInvitation(await api.studentInvitation(student.id));
    } catch (error) {
      toast.error(error.message || "Could not create an activation link.");
    }
  };

  const queryError = schoolsQ.error || classesQ.error || studentsQ.error;
  const canRegister = Boolean(schoolId && sessionId && classOptions.length);

  return (
    <div className="space-y-6">
      <PageHead
        title="Students"
        desc="Register learners, place them in a class, and share their account activation link."
      >
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          disabled={!canRegister}
          className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="mr-1 h-4 w-4" /> Add student
        </Button>
      </PageHead>

      {!sessionsLoading && !sessionId && (
        <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-[0.78rem] text-amber-200">
          Create an academic session in Academic Sessions before registering students.
        </p>
      )}
      {!sessionsLoading && sessionId && !classesQ.isLoading && classes.length === 0 && (
        <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-[0.78rem] text-amber-200">
          Create a class for this school before registering students.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", name: "All classes" },
          ...classes.map((classRoom) => ({
            id: String(classRoom.id),
            name: `${classRoom.name}${classRoom.section ? ` ${classRoom.section}` : ""}`,
          })),
        ].map((classRoom) => (
          <button
            key={classRoom.id}
            onClick={() => setClassFilter(classRoom.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[0.76rem] transition-colors",
              classFilter === classRoom.id
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground"
            )}
          >
            {classRoom.name}
          </button>
        ))}
        <span className="ml-auto num text-[0.72rem] text-muted-foreground">
          {students.length} students
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-[0.82rem]">
            <thead>
              <tr className="border-b border-white/[0.07] text-[0.6rem] uppercase tracking-[0.12em] text-muted-foreground/70">
                <th className="px-4 py-3 font-medium">Admission number</th>
                <th className="px-4 py-3 font-medium">Student name</th>
                <th className="px-4 py-3 font-medium">Class</th>
                <th className="px-4 py-3 font-medium">Gender</th>
                <th className="px-4 py-3 font-medium">Guardian phone</th>
                <th className="px-4 py-3 font-medium">Email address</th>
                <th className="px-4 py-3 font-medium">Account status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(studentsQ.isLoading || classesQ.isLoading) &&
                [0, 1, 2, 3].map((index) => (
                  <tr key={index} className="border-b border-white/[0.04]">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="h-5 animate-pulse rounded bg-white/[0.04]" />
                    </td>
                  </tr>
                ))}
              {students.map((student) => (
                <tr
                  key={student.id}
                  className="border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
                >
                  <td className="num px-4 py-3 text-[0.76rem] text-muted-foreground">
                    {student.admission_no}
                  </td>
                  <td className="px-4 py-3 font-medium">{student.full_name}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[0.72rem]">
                      {student.class_name || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{student.gender || "—"}</td>
                  <td className="num px-4 py-3 text-[0.76rem] text-muted-foreground">
                    {student.guardian_phone || "—"}
                  </td>
                  <td className="px-4 py-3 text-[0.76rem] text-muted-foreground">
                    {student.email || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <AccountStatusBadge status={student.account_status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditing(student);
                          setDialogOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-primary"
                        aria-label={`Edit ${student.full_name}`}
                        title="Edit student"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {student.account_status !== "Active" && (
                        <button
                          onClick={() => shareInvitation(student)}
                          className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                          aria-label={`Share activation link for ${student.full_name}`}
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
                studentsQ.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        )}
        {!studentsQ.isLoading && !queryError && students.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <Users className="h-6 w-6 text-muted-foreground/40" />
            <p className="text-[0.85rem] text-muted-foreground">
              No students are registered for this school yet.
            </p>
          </div>
        )}
      </div>

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit student" : "Add student"}
        description="The account will remain invitation pending until the student sets a password from their activation link."
        fields={fields}
        initial={editing
          ? { ...editing, class_room: editing.class_room_id }
          : { class_room: classFilter === "all" ? "" : classFilter }}
        onSubmit={save}
        submitLabel={editing ? "Save changes" : "Register student"}
      />
      <InvitationLinkDialog
        invitation={invitation}
        onOpenChange={(open) => !open && setInvitation(null)}
      />
    </div>
  );
}
