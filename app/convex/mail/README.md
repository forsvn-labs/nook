# convex/mail

Transactional email templates for Nook. Every template goes through
`renderMailShell()` so the cream background, Fraunces-ish subject,
humanist system-sans body, and FORSVN footer stay consistent across clients.
Email clients do not load the self-hosted web fonts.

## Status

**Templates ready:** `magicLink`.
**Not wired:** the actual `sendEmail()` call.

Pick a provider (Resend is the default in `../../../brand/BRAND.md`
§Digital Touchpoints — Email), add the env var, and write a thin
`convex/mail/send.ts` that imports `renderMagicLink()` and posts to the provider.

Better Auth's magic-link plugin is not currently wired (auth.ts only has
emailAndPassword + Google). When you add it, point `sendMagicLink` at
`renderMagicLink({ link })`.

## HITL

Before shipping:
- Visual verify in Gmail web, Apple Mail, Outlook — cream background must
  survive each client's CSS sanitiser.
- Confirm the `bgcolor` attribute fallback takes effect where inline
  styles get stripped.
