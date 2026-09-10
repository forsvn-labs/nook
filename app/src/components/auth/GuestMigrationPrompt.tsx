import { useEffect, useMemo, useState } from "react";
import { useMigration } from "@/lib/convex-hooks";
import { ChibiTigerNudge } from "@/components/shared/ChibiTigerNudge";
import { addToast } from "@/lib/toast-store";
import {
  clearGuestNotes,
  useGuestStore,
} from "@/lib/guest-store";
import {
  applyGuestMigrationOutcome,
  buildGuestImportPayload,
  withUploadedGuestBlobs,
  type GuestMigrationOutcome,
} from "@/lib/guest-migration";
import { useMediaRemote } from "@/lib/media-remote";

export function GuestMigrationPrompt() {
  const { importLocalData } = useMigration();
  const remote = useMediaRemote();
  const guestNotes = useGuestStore((state) => state.notes);
  const [done, setDone] = useState(false);
  const [importing, setImporting] = useState(false);

  const payload = useMemo(
    () => buildGuestImportPayload(guestNotes),
    [guestNotes],
  );

  useEffect(() => {
    if (guestNotes.length > 0 && payload.notes.length === 0) {
      clearGuestNotes();
    }
  }, [guestNotes.length, payload.notes.length]);

  const open = !done && payload.notes.length > 0;

  function finish(outcome: GuestMigrationOutcome) {
    applyGuestMigrationOutcome(outcome, clearGuestNotes);
    setDone(true);
  }

  async function handleKeep() {
    setImporting(true);
    try {
      const notes = remote
        ? await withUploadedGuestBlobs(guestNotes, remote.generateUploadUrl, remote.claim)
        : guestNotes;
      const result = await importLocalData(buildGuestImportPayload(notes));
      if (!result.imported) {
        addToast({
          title: "your browser cards are still here.",
          description: "we only move them into a new account with no boards yet.",
          variant: "default",
          duration: 8000,
        });
        finish("not-imported");
        return;
      }
      finish("imported");
      addToast({ title: "your cards are saved", variant: "success" });
    } catch (err) {
      console.error("Guest migration failed:", err);
      addToast({
        title: "we couldn't sync your cards just now.",
        description: "they're still in this browser. you can retry the import.",
        variant: "error",
        duration: 8000,
        action: { label: "Retry", onClick: () => { setDone(false); void handleKeep(); } },
      });
      finish("failed");
    } finally {
      setImporting(false);
    }
  }

  function handleSkip() {
    addToast({
      title: "your browser cards are still here",
      description: "sign out whenever you want to return to them.",
      variant: "default",
    });
    finish("skipped");
  }

  if (!open) return null;

  const cardCount = payload.notes.length;
  const cardWord = cardCount === 1 ? "card" : "cards";

  return (
    <ChibiTigerNudge
      open
      onClose={handleSkip}
      ariaLabel="Keep your guest cards?"
      tigerVariant="holding-notes"
      title="you had some cards in your browser."
      description={
        <>want to keep them? we'll move {cardCount} {cardWord} into a board called "Welcome".</>
      }
      primary={{
        label: importing ? "moving them over…" : "yes, keep them",
        onClick: () => { void handleKeep(); },
        disabled: importing,
      }}
      secondary={{ label: "no thanks", onClick: handleSkip, disabled: importing }}
    />
  );
}
