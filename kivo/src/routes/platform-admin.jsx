import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import DashboardShell from "@/components/DashboardShell";

const nav = [
  { to: "/platform-admin", label: "School applications", icon: Building2, exact: true },
];

export const Route = createFileRoute("/platform-admin")({
  head: () => ({ meta: [{ title: "KIVO Platform Admin" }] }),
  component: PlatformAdminLayout,
});

function PlatformAdminLayout() {
  return (
    <DashboardShell
      role="platform-admin"
      nav={nav}
      title="KIVO Platform Admin"
      subtitle="Review school registration applications"
    >
      <Outlet />
    </DashboardShell>
  );
}
