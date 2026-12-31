import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Building2,
  Check,
  Clock3,
  ExternalLink,
  MapPin,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/api/client";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import InvitationLinkDialog from "@/components/InvitationLinkDialog";
import PageHead from "@/components/PageHead";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/platform-admin/")({
  head: () => ({ meta: [{ title: "School applications — KIVO Platform Admin" }] }),
  component: SchoolApplicationsPage,
});

const FILTERS = ["all", "pending", "approved", "rejected"];

function SchoolApplicationsPage() {
  const [filter, setFilter] = useState("all");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [invitation, setInvitation] = useState(null);
  const queryClient = useQueryClient();
  const userQ = useQuery({
    queryKey: ["auth", "me"],
    queryFn: api.currentUser,
    retry: false,
  });
  const isPlatformAdmin = Boolean(userQ.data?.authenticated && userQ.data?.is_platform_admin);
  const applicationsQ = useQuery({
    queryKey: ["SchoolApplication"],
    queryFn: () => api.platformSchoolApplications(),
    enabled: isPlatformAdmin,
  });
  const invalidateApplications = () =>
    queryClient.invalidateQueries({ queryKey: ["SchoolApplication"] });
  const approve = useMutation({
    mutationFn: api.approveSchoolApplication,
    onSuccess: (result) => {
      setInvitation({ username: result.username, activation_url: result.activation_url });
      toast.success("School approved. Share the activation link with its administrator.");
      invalidateApplications();
    },
    onError: (error) => toast.error(error.message || "Could not approve this application."),
  });
  const reject = useMutation({
    mutationFn: ({ id, rejectionReason }) =>
      api.rejectSchoolApplication(id, rejectionReason),
    onSuccess: () => {
      toast.success("Application rejected.");
      setRejecting(null);
      setReason("");
      invalidateApplications();
    },
    onError: (error) => toast.error(error.message || "Could not reject this application."),
  });
  const activationLink = useMutation({
    mutationFn: api.schoolAdminActivationLink,
    onSuccess: (result) => {
      setInvitation({ username: result.username, activation_url: result.activation_url });
    },
    onError: (error) => toast.error(error.message || "Could not create an activation link."),
  });

  const applications = applicationsQ.data || [];
  const counts = FILTERS.reduce((result, status) => {
    result[status] = status === "all"
      ? applications.length
      : applications.filter((item) => item.status === status).length;
    return result;
  }, {});
  const visibleApplications = filter === "all"
    ? applications
    : applications.filter((item) => item.status === filter);
  const submitRejection = (event) => {
    event.preventDefault();
    if (!rejecting || !reason.trim()) return;
    reject.mutate({ id: rejecting.id, rejectionReason: reason.trim() });
  };

  if (userQ.isLoading) return <ApiLoading label="Checking Platform Admin access…" />;
  if (userQ.error) return <ApiErrorMessage error={userQ.error} />;
  if (!isPlatformAdmin) {
    return (
      <section className="rounded-2xl border border-white/[0.08] bg-card/70 p-8 text-center">
        <Building2 className="mx-auto h-8 w-8 text-primary" />
        <h2 className="mt-4 font-heading text-lg font-semibold">Platform Admin access required</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in with a KIVO superuser account to review school applications.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="School applications"
        desc="Review registration requests and approve schools before they can access KIVO."
      >
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock3 className="h-4 w-4 text-primary" />
          {counts.pending || 0} awaiting review
        </div>
      </PageHead>

      <ApiErrorMessage error={applicationsQ.error} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {FILTERS.map((status) => (
          <button
            type="button"
            key={status}
            onClick={() => setFilter(status)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              filter === status
                ? "border-primary/30 bg-primary/[0.08]"
                : "border-white/[0.07] bg-card/60 hover:bg-white/[0.04]"
            }`}
          >
            <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
              {status === "all" ? "All applications" : status}
            </p>
            <p className="num mt-1 font-heading text-2xl font-semibold">{counts[status] || 0}</p>
          </button>
        ))}
      </div>

      {applicationsQ.isLoading && <ApiLoading label="Loading school applications…" />}
      {!applicationsQ.isLoading && !visibleApplications.length && (
        <div className="rounded-2xl border border-dashed border-white/10 bg-card/40 px-5 py-14 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground/60" />
          <p className="mt-3 text-sm font-medium">No {filter === "all" ? "" : `${filter} `}applications</p>
          <p className="mt-1 text-xs text-muted-foreground">
            New school registrations will appear here for review.
          </p>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {visibleApplications.map((application) => (
          <article
            key={application.id}
            className="overflow-hidden rounded-2xl border border-white/[0.08] bg-card/70"
          >
            <div className="flex items-start gap-4 border-b border-white/[0.06] p-5">
              {application.logo ? (
                <img
                  src={application.logo}
                  alt={`${application.school_name} logo`}
                  className="h-12 w-12 rounded-xl border border-white/10 bg-black/20 object-contain p-1"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-lg font-semibold">{application.school_name}</h2>
                  <StatusPill status={application.status} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {application.school_type} · {application.email}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {application.lga}, {application.state}
                </p>
              </div>
            </div>

            <div className="grid gap-x-5 gap-y-3 p-5 text-sm sm:grid-cols-2">
              <Detail label="School phone" value={application.phone_number} />
              <Detail label="Administrator" value={application.admin_full_name} />
              <Detail label="Position" value={application.admin_position} />
              <Detail label="Administrator phone" value={application.admin_phone_number} />
              <Detail label="Address" value={application.address} className="sm:col-span-2" />
              {application.rejection_reason && (
                <Detail label="Rejection reason" value={application.rejection_reason} className="sm:col-span-2 text-rose-300" />
              )}
              <p className="text-[0.68rem] text-muted-foreground sm:col-span-2">
                Submitted {new Date(application.created_at).toLocaleString()}
                {application.reviewed_by_name && ` · Reviewed by ${application.reviewed_by_name}`}
              </p>
            </div>

            {application.status === "pending" && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.06] px-5 py-4">
                <Button
                  variant="outline"
                  disabled={approve.isPending || reject.isPending}
                  onClick={() => {
                    setRejecting(application);
                    setReason("");
                  }}
                  className="rounded-full border-rose-400/20 bg-rose-400/[0.05] text-rose-300 hover:bg-rose-400/10"
                >
                  <X className="mr-1.5 h-4 w-4" /> Reject
                </Button>
                <Button
                  disabled={approve.isPending || reject.isPending}
                  onClick={() => approve.mutate(application.id)}
                  className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Check className="mr-1.5 h-4 w-4" />
                  {approve.isPending ? "Approving…" : "Approve school"}
                </Button>
              </div>
            )}
            {application.school && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3">
                <span className="text-xs text-muted-foreground">
                  {application.school_admin_active
                    ? "School administrator has activated their account."
                    : application.school_admin_active === false
                      ? "School is approved; administrator activation is pending."
                      : "This approved school has no administrator account linked."}
                </span>
                {application.school_admin_active === false && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activationLink.isPending}
                    onClick={() => activationLink.mutate(application.id)}
                    className="h-8 rounded-full border-white/10 bg-white/[0.03] text-xs"
                  >
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    {activationLink.isPending ? "Creating link…" : "Share activation link"}
                  </Button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>

      <Dialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => {
          if (!open) {
            setRejecting(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="border-white/10 bg-[#111715] text-foreground">
          <form onSubmit={submitRejection} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Reject school application</DialogTitle>
              <DialogDescription>
                Provide a reason for {rejecting?.school_name}. The reason will be saved with the application.
              </DialogDescription>
            </DialogHeader>
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              minLength={1}
              rows={4}
              placeholder="Explain why this application is being rejected…"
              className="border-white/10 bg-black/20"
            />
            {reject.error && <ApiErrorMessage error={reject.error} />}
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRejecting(null)}
                className="rounded-full"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!reason.trim() || reject.isPending}
                className="rounded-full bg-rose-500 font-semibold text-white hover:bg-rose-600"
              >
                {reject.isPending ? "Rejecting…" : "Confirm rejection"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <InvitationLinkDialog
        invitation={invitation}
        onOpenChange={(open) => {
          if (!open) setInvitation(null);
        }}
      />
    </div>
  );
}

function Detail({ label, value, className = "" }) {
  return (
    <div className={className}>
      <p className="text-[0.62rem] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="mt-1 break-words text-[0.8rem] text-foreground/90">{value || "—"}</p>
    </div>
  );
}
