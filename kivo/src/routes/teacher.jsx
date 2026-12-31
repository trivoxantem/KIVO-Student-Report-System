import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, LayoutDashboard } from "lucide-react";
import DashboardShell from "@/components/DashboardShell";
import { api } from "@/api/client";
import useCurrentSession from "@/hooks/useCurrentSession";

const nav = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/teacher/entry", label: "Result entry", icon: ClipboardList },
];

export const Route = createFileRoute("/teacher")({
  head: () => ({ meta: [{ title: "Teacher dashboard — KIVO" }] }),
  component: TeacherLayout,
});

function TeacherLayout() {
  const { session } = useCurrentSession();
  const teacherQ = useQuery({
    queryKey: ["Teacher", "me"],
    queryFn: api.teacher,
  });
  const teacher = teacherQ.data;

  return (
    <DashboardShell
      role="teacher"
      nav={nav}
      title={teacher?.full_name || "Teacher"}
      subtitle={session ? `Subject teacher · ${session} session` : "Subject teacher"}
    >
      <Outlet />
    </DashboardShell>
  );
}