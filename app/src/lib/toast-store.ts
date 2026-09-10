import { toast as sonner } from "sonner";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: "default" | "success" | "error" | "warning";
  duration?: number;
  action?: ToastAction;
}

export function addToast(input: Omit<Toast, "id">): string {
  const id = crypto.randomUUID();
  const duration = input.duration === 0 ? Number.POSITIVE_INFINITY : (input.duration ?? 4000);
  const options = {
    id,
    description: input.description,
    duration,
    action: input.action
      ? { label: input.action.label, onClick: input.action.onClick }
      : undefined,
  };
  switch (input.variant) {
    case "success":
      sonner.success(input.title, options);
      break;
    case "error":
      sonner.error(input.title, options);
      break;
    case "warning":
      sonner.warning(input.title, options);
      break;
    default:
      sonner(input.title, options);
  }
  return id;
}

export function removeToast(id: string): void {
  sonner.dismiss(id);
}

export const toast = {
  success: (title: string, opts?: Partial<Omit<Toast, "id" | "title" | "variant">>) =>
    addToast({ variant: "success", title, ...opts }),
  error: (title: string, opts?: Partial<Omit<Toast, "id" | "title" | "variant">>) =>
    addToast({ variant: "error", title, ...opts }),
  warning: (title: string, opts?: Partial<Omit<Toast, "id" | "title" | "variant">>) =>
    addToast({ variant: "warning", title, ...opts }),
  info: (title: string, opts?: Partial<Omit<Toast, "id" | "title" | "variant">>) =>
    addToast({ variant: "default", title, ...opts }),
};
