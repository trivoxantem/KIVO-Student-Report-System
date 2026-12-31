import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, LogOut, Menu, X } from "lucide-react";
import { toast } from "sonner";
import Logo from "@/components/brand/Logo";
import { api } from "@/api/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function SidebarContent({ nav, role, onNavigate }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (item) =>
    item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(item.to + "/");

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pb-6 pr-10 pt-5 lg:pr-5">
        <Link to="/" className="flex items-center" onClick={onNavigate}>
          <Logo size={32} />
        </Link>
      </div>

      <p className="px-5 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
        {role === "platform-admin"
          ? "KIVO Platform admin"
          : role === "admin"
            ? "School admin"
            : role === "teacher"
              ? "Teacher"
              : "Student"}
      </p>

      <nav className="mt-3 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {nav.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.83rem] transition-all duration-200",
                active
                  ? "bg-primary/[0.12] text-primary"
                  : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId={`nav-${role}`}
                  className="absolute inset-0 -z-10 rounded-xl border border-primary/20 bg-primary/[0.08]"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-primary" : "text-muted-foreground/70 group-hover:text-foreground")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/5 p-3">
        <Link
          to="/"
          onClick={onNavigate}
          className="mt-2 flex items-center gap-2 rounded-lg px-2 py-2 text-[0.72rem] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to website
        </Link>
      </div>
    </div>
  );
}

export default function DashboardShell({ nav, role = "admin", title, subtitle, actions, children }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const userQ = useQuery({
    queryKey: ["auth", "me"],
    queryFn: api.currentUser,
    retry: false,
    staleTime: 60_000,
  });
  const currentUser = userQ.data?.authenticated ? userQ.data : null;

  useEffect(() => {
    const refreshAuth = () => queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    window.addEventListener("kivo-auth-expired", refreshAuth);
    return () => window.removeEventListener("kivo-auth-expired", refreshAuth);
  }, [queryClient]);

  const signOut = async () => {
    try {
      await api.logout();
      toast.success("Signed out");
    } catch (error) {
      toast.error(error.message || "Could not sign out cleanly.");
    } finally {
      queryClient.clear();
    }
  };

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-white/5 bg-[#0A0E0C]/90 backdrop-blur-xl lg:block">
        <SidebarContent nav={nav} role={role} />
      </aside>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-[268px] border-r border-white/10 bg-[#0A0E0C] lg:hidden"
            >
              <button
                onClick={() => setOpen(false)}
                className="absolute right-3 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-white/5 hover:text-foreground"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
              <SidebarContent
                nav={nav}
                role={role}
                onNavigate={() => setOpen(false)}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 border-b border-white/5 bg-[#0B0F0D]/85 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <button
              onClick={() => setOpen(true)}
              className="rounded-lg border border-white/10 p-2 text-muted-foreground transition-colors hover:text-foreground lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-heading text-[1.02rem] font-semibold tracking-[-0.02em]">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-[0.72rem] text-muted-foreground">{subtitle}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {currentUser ? (
                <div className="hidden items-center gap-2 sm:flex">
                  <span className="max-w-[150px] truncate text-[0.7rem] text-muted-foreground">
                    {currentUser.username}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={signOut}
                    className="h-8 rounded-full border-white/10 bg-white/[0.03] text-[0.7rem]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </Button>
                </div>
              ) : (
                <Button asChild variant="outline" size="sm" className="h-8 rounded-full border-primary/20 bg-primary/10 text-[0.7rem] text-primary">
                  <Link to="/login">Sign in</Link>
                </Button>
              )}
              {actions}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] px-4 pb-20 pt-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}