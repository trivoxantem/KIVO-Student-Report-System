import { createFileRoute, Outlet } from "@tanstack/react-router";
import {
  BookOpen,
  Bell,
  Building2,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  School,
  Users,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import DashboardShell from "@/components/DashboardShell";
import { api } from "@/api/client";
import useCurrentSession from "@/hooks/useCurrentSession";

const nav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/teachers", label: "Teachers", icon: GraduationCap },
  { to: "/admin/classes", label: "Classes", icon: School },
  { to: "/admin/subjects", label: "Subjects", icon: BookOpen },
  { to: "/admin/sessions", label: "Academic Sessions", icon: CalendarDays },
  { to: "/admin/school-profile", label: "School Profile", icon: Building2 },
  { to: "/admin/results", label: "Results", icon: ClipboardCheck },
  { to: "/admin/report-cards", label: "Report Cards", icon: FileText },
  { to: "/admin/announcements", label: "Announcements", icon: Bell },
];

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "School admin — KIVO" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const { session } = useCurrentSession();
  const schoolsQ = useQuery({ queryKey: ["School", "all"], queryFn: api.schools });
  const schoolName = schoolsQ.data?.[0]?.name || "KIVO";
  return (
    <DashboardShell
      role="admin"
      nav={nav}
      title={schoolName}
      subtitle={session ? `School admin · ${session} session` : "School admin"}
    >
      <Outlet />
    </DashboardShell>
  );
}