import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, School } from "lucide-react";
import { useState } from "react";
import { api } from "@/api/client";
import Logo from "@/components/brand/Logo";
import { ApiErrorMessage } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/register-school")({
  head: () => ({ meta: [{ title: "Register your school — KIVO" }] }),
  component: RegisterSchoolPage,
});

const schoolFields = [
  { name: "school_name", label: "School name", required: true },
  { name: "state", label: "State", required: true },
  { name: "lga", label: "LGA", required: true },
  { name: "address", label: "School address", required: true },
  { name: "phone_number", label: "School phone number", required: true, type: "tel" },
  { name: "email", label: "School email", required: true, type: "email" },
];

const adminFields = [
  { name: "admin_full_name", label: "Full name", required: true },
  { name: "admin_position", label: "Position", required: true },
  { name: "admin_phone_number", label: "Phone number", required: true, type: "tel" },
];

function RegisterSchoolPage() {
  const [submitted, setSubmitted] = useState(false);
  const application = useMutation({
    mutationFn: api.submitSchoolApplication,
    onSuccess: () => setSubmitted(true),
  });

  const submit = (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!formData.get("logo")?.size) formData.delete("logo");
    application.mutate(formData);
  };

  return (
    <main className="min-h-screen px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to KIVO
        </Link>
        <div className="my-8 flex justify-center">
          <Logo glow />
        </div>

        {submitted ? (
          <section className="rounded-3xl border border-primary/20 bg-card/80 p-7 text-center shadow-2xl sm:p-10">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
            <h1 className="mt-5 font-heading text-2xl font-semibold">Application received</h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Your school registration is pending review by the KIVO Platform Admin. Once approved,
              the school administrator will receive an account activation link.
            </p>
            <Button asChild className="mt-7 rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
              <Link to="/">Return to KIVO</Link>
            </Button>
          </section>
        ) : (
          <section className="rounded-3xl border border-white/[0.08] bg-card/80 p-5 shadow-2xl sm:p-8">
            <div className="mb-7">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <School className="h-5 w-5" />
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                Register your school
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Submit your school details to request a KIVO account. Registration is reviewed before
                the school can use the platform.
              </p>
            </div>

            <form onSubmit={submit} className="space-y-7">
              <fieldset className="space-y-4">
                <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                  School information
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {schoolFields.map((field) => (
                    <div key={field.name} className={field.name === "address" ? "sm:col-span-2" : ""}>
                      <Label htmlFor={field.name}>{field.label}</Label>
                      <Input
                        id={field.name}
                        name={field.name}
                        type={field.type || "text"}
                        required={field.required}
                        className="mt-1.5 border-white/10 bg-black/20"
                      />
                    </div>
                  ))}
                  <div>
                    <Label htmlFor="school_type">School type</Label>
                    <select
                      id="school_type"
                      name="school_type"
                      required
                      defaultValue=""
                      className="mt-1.5 h-10 w-full rounded-md border border-white/10 bg-[#111715] px-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary"
                    >
                      <option value="" disabled>Select school type</option>
                      <option value="Primary">Primary</option>
                      <option value="Secondary">Secondary</option>
                      <option value="Primary and Secondary">Primary and Secondary</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="logo">School logo (optional)</Label>
                    <Input
                      id="logo"
                      name="logo"
                      type="file"
                      accept="image/*"
                      className="mt-1.5 border-white/10 bg-black/20 file:mr-3 file:border-0 file:bg-transparent file:text-xs file:font-medium file:text-primary"
                    />
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                  Administrator information
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  {adminFields.map((field) => (
                    <div key={field.name}>
                      <Label htmlFor={field.name}>{field.label}</Label>
                      <Input
                        id={field.name}
                        name={field.name}
                        type={field.type || "text"}
                        required={field.required}
                        className="mt-1.5 border-white/10 bg-black/20"
                      />
                    </div>
                  ))}
                </div>
              </fieldset>

              <ApiErrorMessage error={application.error} />
              <Button
                type="submit"
                disabled={application.isPending}
                className="w-full rounded-full bg-primary py-5 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                {application.isPending ? "Submitting application…" : "Submit school application"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Already have an account? <Link className="text-primary hover:underline" to="/login">Sign in</Link>
              </p>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
