import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FileText, LayoutDashboard } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import DashboardShell from "@/components/DashboardShell";
import { api } from "@/api/client";
import useCurrentSession from "@/hooks/useCurrentSession";

const nav = [
  { to: "/student", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/student/report-card", label: "Report card", icon: FileText },
];

export const Route = createFileRoute("/student")({
  head: () => ({ meta: [{ title: "Student dashboard — KIVO" }] }),
  component: StudentLayout,
});

function StudentLayout() {
  const { session } = useCurrentSession();
  const schoolsQ = useQuery({ queryKey: ["School", "all"], queryFn: api.schools });
  return (
    <DashboardShell
      role="student"
      nav={nav}
      title={schoolsQ.data?.[0]?.name || "KIVO"}
      subtitle={session ? `Student portal · ${session} session` : "Student portal"}
    >
      <Outlet />
    </DashboardShell>
  );
}