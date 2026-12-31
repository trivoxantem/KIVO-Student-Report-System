import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import StatusPill from "@/components/StatusPill";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { timeAgo } from "@/lib/demo";

export const Route = createFileRoute("/admin/announcements")({
  head: () => ({ meta: [{ title: "Announcements — KIVO" }] }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  const queryClient = useQueryClient();
  const [schoolId, setSchoolId] = useState("");
  const [audience, setAudience] = useState("all");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [lastAnnouncement, setLastAnnouncement] = useState(null);
  const schoolsQ = useQuery({ queryKey: ["School", "all"], queryFn: api.schools });
  const school = schoolsQ.data?.find((item) => String(item.id) === schoolId) || schoolsQ.data?.[0];
  const selectedSchoolId = school ? String(school.id) : "";
  const deliveriesQ = useQuery({
    queryKey: ["EmailDelivery", "status", selectedSchoolId],
    queryFn: () => api.emailDeliveryStatus(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const sendMutation = useMutation({
    mutationFn: api.createAnnouncement,
    onSuccess: (result) => {
      setLastAnnouncement(result);
      setSubject("");
      setMessage("");
      const counts = result.delivery_counts || {};
      queryClient.invalidateQueries({ queryKey: ["EmailDelivery"] });
      if (counts.failed || counts.skipped) {
        toast.error(
          `Announcement processed: ${counts.sent || 0} sent, ${counts.failed || 0} failed, ${counts.skipped || 0} skipped.`
        );
      } else {
        toast.success(`Announcement sent to ${counts.sent || 0} email contacts.`);
      }
    },
    onError: (error) => toast.error(error.message || "The announcement could not be sent."),
  });

  const submit = (event) => {
    event.preventDefault();
    if (!selectedSchoolId) return;
    sendMutation.mutate({
      school: selectedSchoolId,
      subject,
      message,
      audience,
    });
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="Announcements"
        desc="Send a branded school update and review the delivery status of recent notifications."
      />
      {schoolsQ.isLoading && <ApiLoading label="Loading schools…" />}
      <ApiErrorMessage error={schoolsQ.error || deliveriesQ.error} />

      <div className="grid gap-4 xl:grid-cols-5">
        <section className="rounded-2xl border border-white/[0.07] bg-card/70 p-5 xl:col-span-2">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <Bell className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-[0.98rem] font-semibold">Compose announcement</h2>
              <p className="text-[0.72rem] text-muted-foreground">Emails are sent individually to protect recipient privacy.</p>
            </div>
          </div>
          <form onSubmit={submit} className="space-y-4">
            {schoolsQ.data?.length > 1 && (
              <label className="block space-y-1.5">
                <span className="text-[0.72rem] font-medium text-muted-foreground">School</span>
                <select
                  value={selectedSchoolId}
                  onChange={(event) => setSchoolId(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  required
                >
                  {schoolsQ.data.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="block space-y-1.5">
              <span className="text-[0.72rem] font-medium text-muted-foreground">Recipients</span>
              <select
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
              >
                <option value="all">Students and teachers</option>
                <option value="students">Students only</option>
                <option value="teachers">Teachers only</option>
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-[0.72rem] font-medium text-muted-foreground">Subject</span>
              <Input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={200}
                required
                placeholder="School announcement"
                className="border-white/10 bg-black/15"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[0.72rem] font-medium text-muted-foreground">Message</span>
              <Textarea
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                required
                rows={7}
                placeholder="Write the announcement for your school community…"
                className="min-h-36 border-white/10 bg-black/15"
              />
            </label>
            <p className="text-[0.68rem] leading-relaxed text-muted-foreground">
              Recipients are the saved student and teacher email addresses for the selected school. A delivery marked “sent” means the email provider accepted it, not that it reached the inbox.
            </p>
            <Button
              type="submit"
              disabled={!selectedSchoolId || sendMutation.isPending}
              className="w-full rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Send className="mr-2 h-4 w-4" />
              {sendMutation.isPending ? "Sending announcement…" : "Send announcement"}
            </Button>
          </form>
          {!schoolsQ.isLoading && !schoolsQ.data?.length && (
            <p className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-[0.75rem] text-amber-200">
              Create a school before sending an announcement.
            </p>
          )}
          {lastAnnouncement && (
            <div role="status" className="mt-4 rounded-xl border border-primary/20 bg-primary/[0.06] p-3 text-[0.75rem]">
              <p className="font-medium text-primary">“{lastAnnouncement.subject}” processed</p>
              <p className="mt-1 text-muted-foreground">
                {lastAnnouncement.recipient_count} recipients · {lastAnnouncement.delivery_counts?.sent || 0} sent · {lastAnnouncement.delivery_counts?.failed || 0} failed · {lastAnnouncement.delivery_counts?.skipped || 0} skipped
              </p>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70 xl:col-span-3">
          <div className="flex items-center gap-3 border-b border-white/[0.06] px-5 py-4">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-primary">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-[0.98rem] font-semibold">Recent email deliveries</h2>
              <p className="text-[0.72rem] text-muted-foreground">{school?.name || "Select a school"}</p>
            </div>
          </div>
          {deliveriesQ.isLoading && <div className="p-4"><ApiLoading /></div>}
          <div className="divide-y divide-white/[0.04]">
            {(deliveriesQ.data?.recent || []).map((delivery) => (
              <div key={delivery.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="break-words text-[0.8rem] font-medium">{delivery.subject}</p>
                  <p className="mt-1 text-[0.7rem] text-muted-foreground">
                    {delivery.recipient_name || "Recipient"} · {delivery.recipient_email || "No email address"} · {timeAgo(delivery.created_at) || "Recently"}
                  </p>
                  {delivery.error_message && (
                    <p className="mt-1 break-words text-[0.68rem] text-rose-300">{delivery.error_message}</p>
                  )}
                </div>
                <StatusPill status={delivery.status} />
              </div>
            ))}
            {!deliveriesQ.isLoading && !(deliveriesQ.data?.recent || []).length && (
              <p className="px-5 py-12 text-center text-[0.78rem] text-muted-foreground">
                No email deliveries recorded for this school yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
