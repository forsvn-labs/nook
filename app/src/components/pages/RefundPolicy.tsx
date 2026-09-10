import { LegalPageLayout } from "../shared/LegalPageLayout";

export function RefundPolicy() {
  return (
    <LegalPageLayout title="Refund Policy" effectiveDate="April 20, 2026">
      <section>
        <h2>1. Free web client</h2>
        <p>
          The Nook web client is free to use. No billing, no subscription, no
          payment info required. Nothing on this site is charged to you.
        </p>
      </section>

      <section>
        <h2>2. Refunds</h2>
        <p>
          There are no paid web plans, so there is nothing to refund on this
          site.
        </p>
      </section>

      <section>
        <h2>3. Contact</h2>
        <p>
          Questions about billing, accounts, or refunds?{" "}
          <a href="mailto:hung@forsvn.com">hung@forsvn.com</a>. We respond
          within 2 business days.
        </p>
      </section>
    </LegalPageLayout>
  );
}
