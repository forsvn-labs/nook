import { renderMailShell, button } from './shell';

export function renderMagicLink({ link }: { link: string }) {
  return renderMailShell({
    subject: 'Your Nook sign-in link',
    previewText: "Here's your link.",
    body: `
      <p style="margin:0 0 16px;">Here's your link.</p>
      ${button('Sign in to Nook', link)}
      <p style="margin:0 0 16px;color:#6B655C;font-size:14px;">This link expires in 10 minutes.</p>
      <p style="margin:0;color:#6B655C;font-size:14px;">If this wasn't you, you can ignore this message.</p>
    `,
  });
}
