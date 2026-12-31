import { cn } from "@/lib/utils";

export default function AccountStatusBadge({ status }) {
  const active = status === "Active";
  return (
    <span className={cn(
      "inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[0.68rem] font-medium",
      active
        ? "bg-primary/10 text-primary"
        : "border border-amber-400/15 bg-amber-400/[0.07] text-amber-200"
    )}>
      {status || "Invitation pending"}
    </span>
  );
}
