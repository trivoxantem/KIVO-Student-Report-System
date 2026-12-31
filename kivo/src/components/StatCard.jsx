import { motion } from "framer-motion";
import AnimatedCounter from "@/components/AnimatedCounter";

export default function StatCard({
  label,
  value = 0,
  icon: Icon,
  suffix = "",
  decimals = 0,
  hint,
  loading = false,
  delay = 0,
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-card/70 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[0.66rem] uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className="num mt-3 font-heading text-[1.7rem] font-semibold leading-none tracking-[-0.02em] sm:text-[1.9rem]">
        {loading ? (
          <span className="inline-block h-7 w-16 animate-pulse rounded bg-white/10" />
        ) : (
          <>
            <AnimatedCounter value={value} decimals={decimals} />
            {suffix}
          </>
        )}
      </p>
      {hint && <p className="mt-2 text-[0.7rem] leading-snug text-muted-foreground/70">{hint}</p>}
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-primary/[0.07] blur-2xl" />
    </motion.div>
  );
}