import { LegalPageLayout } from "../shared/LegalPageLayout";

export function TermsOfService() {
  return (
    <LegalPageLayout title="Terms of Service" effectiveDate="April 20, 2026">
      <section>
        <h2>1. Agreement</h2>
        <p>
          By using Nook ("the Service"), run by FORSVN ("we"), you agree to these terms.
        </p>
      </section>

      <section>
        <h2>2. The Service</h2>
        <p>
          Nook is a free infinite-canvas sticky notes app for the web.
        </p>
      </section>

      <section>
        <h2>3. Accounts</h2>
        <p>
          Keep your credentials secure. You're responsible for all activity under your account.
        </p>
      </section>

      <section>
        <h2>4. Your Content</h2>
        <p>
          You own what you create. We store and display it only to run the Service.
        </p>
        <p>
          Don't use Nook to upload illegal or harmful content, access other accounts, disrupt our infrastructure, or break the law.
        </p>
      </section>

      <section>
        <h2>5. Our IP</h2>
        <p>
          Nook's design, code, and branding belong to FORSVN. Don't copy or redistribute them without written permission.
        </p>
      </section>

      <section>
        <h2>6. Termination</h2>
        <p>
          We can suspend your account for violations. You can delete yours anytime. Data may be permanently removed after a reasonable period.
        </p>
      </section>

      <section>
        <h2>7. Disclaimers</h2>
        <p>
          The Service is provided "as is." We don't guarantee uptime or that things won't break.
          FORSVN isn't liable for indirect or consequential damages, including loss of data, revenue, or profits.
        </p>
      </section>

      <section>
        <h2>8. Changes and Governing Law</h2>
        <p>
          We may update these terms and will post changes here with a new effective date.
          Continued use means acceptance. These terms follow the laws where FORSVN operates.
        </p>
      </section>

      <section>
        <h2>9. Contact</h2>
        <p>
          <a href="mailto:hung@forsvn.com">hung@forsvn.com</a>
        </p>
      </section>
    </LegalPageLayout>
  );
}
