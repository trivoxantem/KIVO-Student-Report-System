export default function PageHead({ title, desc, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-heading text-xl font-semibold tracking-[-0.025em] sm:text-[1.6rem]">
          {title}
        </h2>
        {desc && <p className="mt-1 max-w-xl text-[0.82rem] leading-relaxed text-muted-foreground">{desc}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}