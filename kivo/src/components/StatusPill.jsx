import { cn } from "@/lib/utils";

const TONES = {
  draft: "border-white/10 bg-white/5 text-muted-foreground",
  submitted: "border-sky-400/25 bg-sky-400/10 text-sky-300",
  approved: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  published: "border-primary/30 bg-primary/10 text-primary",
  sent: "border-primary/30 bg-primary/10 text-primary",
  failed: "border-rose-400/25 bg-rose-400/10 text-rose-300",
  pending: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  skipped: "border-white/10 bg-white/5 text-muted-foreground",
};

export default function StatusPill({ status = "draft", className = "" }) {
  const key = String(status || "draft").toLowerCase();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[0.68rem] font-medium capitalize",
        TONES[key] || TONES.draft,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {key}
    </span>
  );
}