import { useState } from "react";
import { Copy, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function InvitationLinkDialog({ invitation, onOpenChange }) {
  const [copying, setCopying] = useState(false);
  const open = Boolean(invitation);
  const activationUrl = invitation
    ? typeof window === "undefined"
      ? invitation.activation_url
      : new URL(invitation.activation_url, window.location.origin).toString()
    : "";

  const copyLink = async () => {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(activationUrl);
      toast.success("Activation link copied");
    } catch {
      toast.error("Could not copy the link. Select and copy it manually.");
    } finally {
      setCopying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg border-white/10 bg-[#111715] text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-heading">
            <Link2 className="h-4 w-4 text-primary" />
            Share account activation link
          </DialogTitle>
          <DialogDescription className="text-[0.8rem] text-muted-foreground">
            Share this one-time link privately. The account remains invitation pending until the
            user sets a password.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-[0.7rem] uppercase tracking-[0.1em] text-muted-foreground">
              Login username
            </Label>
            <p className="mt-1 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-sm">
              {invitation?.username}
            </p>
          </div>
          <div>
            <Label htmlFor="activation-link" className="text-[0.7rem] uppercase tracking-[0.1em] text-muted-foreground">
              One-time activation link
            </Label>
            <Input
              id="activation-link"
              readOnly
              value={activationUrl}
              onFocus={(event) => event.target.select()}
              className="mt-1.5 border-white/10 bg-black/25 text-[0.75rem]"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="rounded-full text-muted-foreground hover:bg-white/5 hover:text-foreground"
          >
            Done
          </Button>
          <Button
            onClick={copyLink}
            disabled={copying}
            className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            {copying ? "Copying…" : "Copy link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
