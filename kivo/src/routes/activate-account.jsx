import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, LoaderCircle, LockKeyhole } from "lucide-react";
import { api } from "@/api/client";
import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/activate-account")({
  validateSearch: (search) => ({
    uid: typeof search.uid === "string" ? search.uid : "",
    token: typeof search.token === "string" ? search.token : "",
  }),
  head: () => ({ meta: [{ title: "Activate account — KIVO" }] }),
  component: ActivateAccountPage,
});

function ActivateAccountPage() {
  const { uid, token } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!uid || !token) {
      setError("This activation link is incomplete.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const result = await api.activateAccount(uid, token, password);
      setAccount(result);
    } catch (activationError) {
      setError(activationError.message || "Could not activate this account.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,211,164,0.11),transparent_55%)]" />
      <div className="relative w-full max-w-[440px]">
        <Link to="/" className="mb-8 inline-flex items-center text-[0.78rem] text-muted-foreground hover:text-foreground">
          Back to KIVO
        </Link>
        <div className="rounded-2xl border border-white/[0.08] bg-card/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <Logo size={34} />
          {account ? (
            <div className="mt-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <h1 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
                Account activated
              </h1>
              <p className="mt-2 text-[0.82rem] leading-relaxed text-muted-foreground">
                Your account is active.{" "}
                {account.role === "student" ? (
                  <>
                    Sign in by selecting <span className="font-semibold text-foreground">{account.school_name}</span>
                    {" "}and entering admission number{" "}
                    <span className="font-semibold text-foreground">{account.login_identifier}</span>
                    {" "}with the password you just created.
                  </>
                ) : account.role === "teacher" ? (
                  <>
                    Sign in by selecting <span className="font-semibold text-foreground">{account.school_name}</span>
                    {" "}and entering employee number{" "}
                    <span className="font-semibold text-foreground">{account.login_identifier}</span>
                    {" "}with the password you just created.
                  </>
                ) : (
                  <>
                    Sign in with username{" "}
                    <span className="font-semibold text-foreground">{account.username}</span>
                    {" "}and the password you just created.
                  </>
                )}
              </p>
              <Button asChild className="mt-6 h-11 w-full rounded-xl font-semibold">
                <Link to="/login">Continue to sign in</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="mt-7">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <LockKeyhole className="h-4 w-4" />
                </div>
                <h1 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
                  Activate your account
                </h1>
                <p className="mt-1 text-[0.82rem] text-muted-foreground">
                  Create a password, then sign in through the existing KIVO login.
                </p>
              </div>

              <form onSubmit={submit} className="mt-6 space-y-4">
                <label className="block">
                  <Label htmlFor="new-password" className="text-[0.72rem] font-medium text-foreground/80">
                    Password
                  </Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-1.5 h-11 rounded-xl border-white/10 bg-black/20"
                  />
                </label>
                <label className="block">
                  <Label htmlFor="confirm-password" className="text-[0.72rem] font-medium text-foreground/80">
                    Confirm password
                  </Label>
                  <Input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    className="mt-1.5 h-11 rounded-xl border-white/10 bg-black/20"
                  />
                </label>
                {error && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[0.76rem] text-destructive-foreground">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl font-semibold">
                  {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
                  {busy ? "Activating…" : "Activate account"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
