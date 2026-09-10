import { internalMutation } from "./_generated/server";

const LEGACY_MEMBERSHIP_FIELDS = [
  "planKey",
  "status",
  "trialEndDate",
  "lastCheckedAt",
  "lemonSqueezyCustomerId",
  "lemonSqueezySubscriptionId",
  "lemonSqueezyVariantId",
  "renewsAt",
  "endsAt",
  "tier",
  "isPaid",
  "whopMembershipId",
  "whopPlanId",
] as const;

export const stripLegacyNoteFields = internalMutation({
  args: {},
  handler: async (ctx) => {
    const notes = await ctx.db.query("notes").collect();
    let stripped = 0;
    for (const note of notes) {
      if (Object.prototype.hasOwnProperty.call(note, "pinColor")) {
        // SAFETY: pinColor was dropped from the notes schema; Convex treats undefined as unset.
        await ctx.db.patch(note._id, { pinColor: undefined } as never);
        stripped++;
      }
    }
    return { stripped, scanned: notes.length };
  },
});

export const stripLegacyMembershipFields = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("userMemberships").collect();
    let stripped = 0;
    for (const row of rows) {
      let touched = false;
      for (const field of LEGACY_MEMBERSHIP_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(row, field)) {
          // SAFETY: these billing fields were dropped from userMemberships; Convex treats undefined as unset.
          await ctx.db.patch(row._id, { [field]: undefined } as never);
          touched = true;
        }
      }
      if (touched) stripped++;
    }
    return { stripped, scanned: rows.length };
  },
});
