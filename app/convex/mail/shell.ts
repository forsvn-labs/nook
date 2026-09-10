// Shared HTML shell for every transactional email Nook sends.
// Inline styles + bgcolor fallbacks so Gmail / Apple Mail / Outlook all render
// the cream background consistently. No React Email dep — plain string templating
// keeps this portable across Resend / SES / Postmark (P-pending decision).

interface ShellOptions {
  previewText: string;
  subject: string;
  body: string;
}

export interface MailShell {
  subject: string;
  html: string;
  text: string;
}

const CREAM = '#F6EFE2';
const INK = '#2A2724';
const MUTED = '#6B655C';
const SOFT_YELLOW = '#F7D774';

export function renderMailShell({ previewText, subject, body }: ShellOptions): MailShell {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escape(subject)}</title>
  </head>
  <body bgcolor="${CREAM}" style="margin:0;padding:0;background-color:${CREAM};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK};">
    <div style="display:none;max-height:0;overflow:hidden;color:${CREAM};">${escape(previewText)}</div>
    <table role="presentation" width="100%" bgcolor="${CREAM}" cellpadding="0" cellspacing="0" style="background-color:${CREAM};">
      <tr>
        <td align="center" style="padding:40px 20px;">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
            <tr>
              <td style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:${INK};padding-bottom:24px;">
                Nook
              </td>
            </tr>
            <tr>
              <td style="font-size:16px;line-height:1.55;color:${INK};">
                ${body}
              </td>
            </tr>
            <tr>
              <td style="padding-top:40px;border-top:1px solid ${INK}22;margin-top:40px;font-family:'SFMono-Regular',Consolas,Menlo,monospace;font-size:12px;color:${MUTED};">
                FORSVN · hello@forsvn.com
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = stripHtml(body);
  return { subject, html, text };
}

export function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td bgcolor="${SOFT_YELLOW}" style="background-color:${SOFT_YELLOW};border:2px solid ${INK};border-radius:8px;"><a href="${escape(href)}" style="display:inline-block;padding:12px 20px;color:${INK};text-decoration:none;font-weight:500;font-size:15px;">${escape(label)}</a></td></tr></table>`;
}

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}
