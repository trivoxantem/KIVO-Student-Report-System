import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  fields = [],
  initial = {},
  onSubmit,
  submitLabel = "Save",
}) {
  const [values, setValues] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = {};
    fields.forEach((f) => {
      const raw = initial[f.name];
      if (f.type === "list") next[f.name] = Array.isArray(raw) ? raw.join(", ") : raw || "";
      else if (f.type === "multiselect") next[f.name] = Array.isArray(raw) ? raw.map(String) : [];
      else if (f.type === "select") next[f.name] = raw == null ? "" : String(raw);
      else if (f.type === "boolean") next[f.name] = Boolean(raw);
      else next[f.name] = raw ?? "";
    });
    setValues(next);
    setError("");
    setBusy(false);
  }, [open]);

  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const missing = fields.find(
      (f) => f.required && !String(values[f.name] ?? "").trim()
    );
    if (missing) {
      setError(`${missing.label} is required.`);
      return;
    }
    const payload = {};
    fields.forEach((f) => {
      const v = values[f.name];
      if (f.type === "list") {
        payload[f.name] = String(v || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      } else if (f.type === "multiselect") {
        payload[f.name] = values[f.name] || [];
      } else if (f.type === "number") {
        payload[f.name] = v === "" || v === null ? null : Number(v);
      } else {
        payload[f.name] = v;
      }
    });
    setBusy(true);
    setError("");
    try {
      await onSubmit(payload);
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto border-white/10 bg-[#111715] text-foreground">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg tracking-[-0.02em]">{title}</DialogTitle>
          {description && (
            <DialogDescription className="text-[0.8rem] text-muted-foreground">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div
                key={f.name}
                className={f.type === "list" || f.full ? "sm:col-span-2" : ""}
              >
                <Label className="text-[0.72rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {f.label}
                </Label>
                {f.type === "multiselect" ? (
                  <div className="mt-1.5 max-h-40 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/25 p-2">
                    {(f.options || []).map((option) => (
                      <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[0.76rem] hover:bg-white/[0.04]">
                        <input
                          type="checkbox"
                          checked={(values[f.name] || []).includes(String(option.value))}
                          onChange={(event) =>
                            set(
                              f.name,
                              event.target.checked
                                ? [...(values[f.name] || []), String(option.value)]
                                : (values[f.name] || []).filter((value) => value !== String(option.value))
                            )
                          }
                          className="accent-primary"
                        />
                        {option.label}
                      </label>
                    ))}
                  </div>
                ) : f.type === "select" ? (
                  <Select
                    value={values[f.name] || ""}
                    onValueChange={(v) => set(f.name, v)}
                  >
                    <SelectTrigger className="mt-1.5 h-10 rounded-xl border-white/10 bg-black/25">
                      <SelectValue placeholder={f.placeholder || "Select"} />
                    </SelectTrigger>
                    <SelectContent className="border-white/10 bg-[#111715]">
                      {(f.options || []).map((option) => {
                        const value = typeof option === "string" ? option : String(option.value);
                        const label = typeof option === "string" ? option : option.label;
                        return (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      )})}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    type={
                      f.type === "number"
                        ? "number"
                        : f.type === "date"
                          ? "date"
                          : f.type === "email"
                            ? "email"
                            : "text"
                    }
                    value={values[f.name] ?? ""}
                    placeholder={f.placeholder}
                    onChange={(e) => set(f.name, e.target.value)}
                    className="mt-1.5 h-10 rounded-xl border-white/10 bg-black/25 focus-visible:ring-primary/30"
                  />
                )}
                {f.hint && <p className="mt-1 text-[0.66rem] text-muted-foreground/60">{f.hint}</p>}
              </div>
            ))}
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[0.76rem] text-destructive-foreground">
              {error}
            </p>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="rounded-full text-muted-foreground hover:bg-white/5 hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={busy}
              className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {busy ? "Saving…" : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}