import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { keyNames, SHORTCUTS } from "@/lib/canvas-hotkeys";

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[min(95vw,760px)] max-w-none overflow-auto p-6">
        <DialogTitle className="text-2xl font-extrabold">Keyboard shortcuts</DialogTitle>
        <DialogDescription className="sr-only">Every canvas shortcut</DialogDescription>
        <div className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {SHORTCUTS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2 font-bold">{group.title}</h3>
              <dl>
                {group.items.map(([keys, action]) => (
                  <div
                    key={keys}
                    className="flex min-h-8 items-center justify-between gap-4 text-sm"
                  >
                    <dt>{action}</dt>
                    <dd className="flex shrink-0 gap-1">
                      {keyNames(keys).map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
