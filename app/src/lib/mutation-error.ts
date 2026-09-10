import { addToast } from "@/lib/toast-store";

export type MutationFailure = {
  message: string;
};

export function mutationErrorMessage(err: MutationFailure, fallbackMsg = "Something didn't save. Try again.") {
  const raw = err.message;
  if (raw.includes("NoteLimitReached")) {
    return "This board has reached its current card limit.";
  }
  if (raw.includes("BoardLimitReached")) {
    return "You've reached the current board limit.";
  }
  if (raw === "Not found" || raw.includes("Not found")) {
    return "That item is no longer here. Refresh and try again.";
  }
  return fallbackMsg;
}

export function handleMutationError(err: MutationFailure, fallbackMsg = "Something didn't save. Try again.") {
  console.error("Mutation error:", err);
  addToast({ title: mutationErrorMessage(err, fallbackMsg), variant: "error" });
}
