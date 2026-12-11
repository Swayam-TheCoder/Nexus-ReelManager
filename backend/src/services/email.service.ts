import { env, features } from "../config/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailTransport {
  send(message: EmailMessage): Promise<void>;
}

class ResendEmailTransport implements EmailTransport {
  async send(message: EmailMessage): Promise<void> {
    if (!features.email) {
      if (env.NODE_ENV === "production") {
        throw new Error("EMAIL_PROVIDER_API_KEY is not configured in production.");
      }
      // In non-production without a configured key, silently no-op without logging sensitive codes.
      return;
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.EMAIL_PROVIDER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "Unknown email provider error");
      throw new Error(`Email delivery failed (${response.status}): ${errText}`);
    }
  }
}

let activeTransport: EmailTransport = new ResendEmailTransport();

export function setEmailTransport(transport: EmailTransport): void {
  activeTransport = transport;
}

export function resetEmailTransport(): void {
  activeTransport = new ResendEmailTransport();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapNexusEmailTemplate(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background-color:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#fafafa;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:520px;background-color:#18181b;border:1px solid #27272a;border-radius:12px;padding:32px;">
          <tr>
            <td style="padding-bottom:24px;border-bottom:1px solid #27272a;">
              <span style="font-size:18px;font-weight:700;letter-spacing:0.08em;color:#ffffff;">NEXUS</span>
              <span style="font-size:12px;color:#a1a1aa;margin-left:8px;">Personal Reel Knowledge Library</span>
            </td>
          </tr>
          <tr>
            <td style="padding-top:24px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding-top:24px;border-top:1px solid #27272a;font-size:12px;color:#71717a;">
              This security message was sent by NEXUS. If you did not request this, you can safely ignore this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetCodeEmail(to: string, name: string, code: string): Promise<void> {
  const safeName = escapeHtml(name);
  const safeCode = escapeHtml(code);

  const html = wrapNexusEmailTemplate(
    "NEXUS Password Reset Code",
    `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#ffffff;">Reset your NEXUS password</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#d4d4d8;">
        Hi ${safeName}, use the 4-digit verification code below to reset your password:
      </p>
      <div style="background-color:#09090b;border:1px solid #3f3f46;border-radius:10px;padding:20px;text-align:center;margin:0 0 20px;">
        <span style="font-size:32px;font-weight:700;letter-spacing:0.35em;color:#ffffff;font-family:monospace;">${safeCode}</span>
      </div>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#a1a1aa;">
        <strong>Expires in 5 minutes.</strong> This code can only be used once and allows at most 5 verification attempts.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#f59e0b;">
        Security warning: Never share this code with anyone. NEXUS support will never ask for your verification code.
      </p>
    `
  );

  const text = [
    "NEXUS — Password Reset Verification Code",
    "",
    `Hi ${name},`,
    `Your 4-digit verification code is: ${code}`,
    "",
    "This code expires in 5 minutes and can only be used once.",
    "Security warning: Do not share this code with anyone.",
  ].join("\n");

  await activeTransport.send({
    to,
    subject: "NEXUS Password Reset Code",
    html,
    text,
  });
}

export async function sendEmailVerificationCodeEmail(to: string, name: string, code: string): Promise<void> {
  const safeName = escapeHtml(name);
  const safeCode = escapeHtml(code);

  const html = wrapNexusEmailTemplate(
    "Verify your NEXUS email",
    `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#ffffff;">Verify your email address</h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#d4d4d8;">
        Welcome to NEXUS, ${safeName}. Enter the 4-digit code below to verify your email ownership:
      </p>
      <div style="background-color:#09090b;border:1px solid #3f3f46;border-radius:10px;padding:20px;text-align:center;margin:0 0 20px;">
        <span style="font-size:32px;font-weight:700;letter-spacing:0.35em;color:#ffffff;font-family:monospace;">${safeCode}</span>
      </div>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#a1a1aa;">
        <strong>Expires in 10 minutes.</strong> Do not share this code with anyone.
      </p>
    `
  );

  const text = [
    "NEXUS — Verify Your Email",
    "",
    `Welcome ${name},`,
    `Your 4-digit email verification code is: ${code}`,
    "",
    "This code expires in 10 minutes. Do not share this code with anyone.",
  ].join("\n");

  await activeTransport.send({
    to,
    subject: "Verify your NEXUS email",
    html,
    text,
  });
}

export async function sendPasswordChangedNotificationEmail(to: string, name: string): Promise<void> {
  const safeName = escapeHtml(name);

  const html = wrapNexusEmailTemplate(
    "Your NEXUS password was changed",
    `
      <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#ffffff;">Password changed successfully</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#d4d4d8;">
        Hi ${safeName}, your NEXUS account password was just updated, and all active sessions have been signed out for your security.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#f87171;">
        If you did not perform this change, please secure your email account and reset your password immediately.
      </p>
    `
  );

  const text = [
    "NEXUS — Security Notice",
    "",
    `Hi ${name},`,
    "Your NEXUS password was just changed and existing sessions were revoked.",
    "If you did not perform this change, secure your email account and reset your password immediately.",
  ].join("\n");

  await activeTransport.send({
    to,
    subject: "Your NEXUS password was changed",
    html,
    text,
  });
}
