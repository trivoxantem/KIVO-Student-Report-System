import { cn } from "@/lib/utils";

export function LogoMark({ size = 36, className = "", strokeWidth = 2.6 }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="9"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.4"
      />
      <path
        d="M9.8 22.6V9.4"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <path
        d="M9.8 16 17.6 9.6"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <path
        d="M9.8 16 18.2 22.6"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <circle cx="22.6" cy="10.6" r="2.2" fill="currentColor" />
    </svg>
  );
}

export default function Logo({ size = 36, className, showWord = true, glow = false }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative inline-flex items-center justify-center">
        {glow && (
          <span className="absolute inset-0 rounded-xl bg-primary/30 blur-lg animate-glow" />
        )}
        <LogoMark size={size} className="relative text-primary" />
      </span>
      {showWord && (
        <span className="font-heading text-[1.05rem] font-semibold tracking-[-0.02em] text-foreground">
          KIVO
        </span>
      )}
    </span>
  );
}