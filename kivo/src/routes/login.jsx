import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronsUpDown,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { toast } from "sonner";
import Logo from "@/components/brand/Logo";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ApiErrorMessage } from "@/components/ApiFeedback";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in — KIVO" }] }),
  component: LoginPage,
});

function LoginPage() {
  const [role, setRole] = useState("student");
  const [schoolId, setSchoolId] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const schoolsQ = useQuery({
    queryKey: ["LoginSchool", "public"],
    queryFn: api.publicSchools,
    staleTime: 5 * 60 * 1000,
  });

  const submit = async (event) => {
    event.preventDefault();
    if (role !== "admin" && !schoolId) {
      toast.error("Select your school to continue.");
      return;
    }
    setBusy(true);
    try {
      const credentials = role === "admin"
        ? { username: username.trim(), password }
        : {
            role,
            school: schoolId,
            identifier: identifier.trim(),
            password,
          };
      await api.login(credentials);
      const user = await api.currentUser();
      if (!user.authenticated) {
        throw new Error("The sign-in session could not be verified. Please try again.");
      }
      await queryClient.invalidateQueries();
      const destination = user.is_platform_admin
        ? "/platform-admin"
        : user.is_staff
          ? "/admin"
        : user.teacher_id
          ? "/teacher"
          : user.student_id
            ? "/student"
            : null;
      if (!destination) {
        await api.logout();
        throw new Error("This account is not linked to a KIVO school role.");
      }
      toast.success(`Welcome, ${user.username}`);
      await navigate({ to: destination });
    } catch (error) {
      toast.error(error.message || "Sign in failed. Check your credentials.");
    } finally {
      setBusy(false);
    }
  };

  const studentOrTeacher = role !== "admin";
  const roleLabel = role === "student" ? "Student" : role === "teacher" ? "Teacher" : "School Admin";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,211,164,0.11),transparent_55%)]" />
      <div className="relative w-full max-w-[420px]">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-[0.78rem] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to KIVO
        </Link>
        <div className="rounded-2xl border border-white/[0.08] bg-card/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <Logo size={34} />
          <div className="mt-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <LockKeyhole className="h-4 w-4" />
            </div>
            <h1 className="mt-4 font-heading text-2xl font-semibold tracking-tight">Sign in to KIVO</h1>
            <p className="mt-1 text-[0.82rem] text-muted-foreground">
              Use your school account to access your dashboard.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1" role="tablist" aria-label="Sign-in role">
            {[
              ["student", "Student"],
              ["teacher", "Teacher"],
              ["admin", "School Admin"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={role === value}
                onClick={() => {
                  setRole(value);
                  setIdentifier("");
                  setUsername("");
                }}
                className={cn(
                  "rounded-lg px-2 py-2 text-[0.68rem] font-medium transition-colors sm:text-[0.73rem]",
                  role === value
                    ? "border border-primary/20 bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-4 space-y-4">
            {studentOrTeacher ? (
              <>
                <SchoolPicker
                  schools={schoolsQ.data || []}
                  value={schoolId}
                  onChange={setSchoolId}
                  loading={schoolsQ.isLoading}
                  disabled={schoolsQ.isError || !schoolsQ.data?.length}
                />
                <ApiErrorMessage error={schoolsQ.error} />
                {!schoolsQ.isLoading && !schoolsQ.isError && !schoolsQ.data?.length && (
                  <p className="rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[0.72rem] text-amber-200">
                    No schools are available yet. Ask your school administrator to set up KIVO.
                  </p>
                )}
                <label className="block">
                  <span className="mb-1.5 block text-[0.72rem] font-medium text-foreground/80">
                    {role === "student" ? "Admission Number" : "Employee Number"}
                  </span>
                  <input
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-[0.84rem] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                  />
                </label>
              </>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-[0.72rem] font-medium text-foreground/80">Username</span>
                <input
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-[0.84rem] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[0.72rem] font-medium text-foreground/80">Password</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-[0.84rem] outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/10"
              />
            </label>
            <Button
              type="submit"
              disabled={busy || (studentOrTeacher && (schoolsQ.isLoading || !schoolsQ.data?.length))}
              className="h-11 w-full rounded-xl font-semibold"
            >
              {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {busy ? "Signing in…" : `Sign in as ${roleLabel}`}
            </Button>
          </form>
          <p className="mt-5 text-[0.68rem] leading-relaxed text-muted-foreground/70">
            {role === "admin"
              ? "Use the username and password provided for your school administrator account."
              : "Your school administrator shares a one-time activation link. Set your password with that link, then sign in using your school and admission or employee number."}
          </p>
        </div>
      </div>
    </main>
  );
}

function SchoolPicker({ schools, value, onChange, loading, disabled }) {
  const [open, setOpen] = useState(false);
  const selectedSchool = schools.find((school) => String(school.id) === value);

  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.72rem] font-medium text-foreground/80">School Name</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="h-11 w-full justify-between rounded-xl border-white/10 bg-black/20 px-3 text-left text-[0.84rem] font-normal hover:bg-black/30"
          >
            <span className={cn("truncate", !selectedSchool && "text-muted-foreground")}>
              {loading ? "Loading schools…" : selectedSchool?.name || "Choose your school"}
            </span>
            {loading
              ? <LoaderCircle className="ml-2 h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
              : <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[var(--radix-popover-trigger-width)] border-white/10 bg-card p-0"
        >
          <Command>
            <CommandInput placeholder="Search school name…" />
            <CommandList>
              <CommandEmpty>No school found.</CommandEmpty>
              <CommandGroup>
                {schools.map((school) => (
                  <CommandItem
                    key={school.id}
                    value={`${school.name} ${school.id}`}
                    onSelect={() => {
                      onChange(String(school.id));
                      setOpen(false);
                    }}
                  >
                    <span className="truncate">{school.name}</span>
                    <Check
                      className={cn(
                        "ml-auto h-4 w-4 text-primary",
                        value === String(school.id) ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </label>
  );
}
