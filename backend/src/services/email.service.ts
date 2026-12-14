import { env } from "../config/env.js";
import { logger } from "../utils/helpers.js";

export class EmailProviderError extends Error {}

export type CapturedEmail = {
  to: string;
  subject: string;
  text: string;
  sentAt: Date;
};

export const testEmailOutbox: CapturedEmail[] = [];

export function emailProviderConfigured(): boolean {
  if (env.emailProvider === "resend") {
    return Boolean(env.resendApiKey && env.emailFrom);
  }
  if (!env.isProduction && (env.emailProvider === "console" || env.emailProvider === "test")) {
    return true;
  }
  return false;
}

export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (env.isTest || env.emailProvider === "test") {
    testEmailOutbox.push({ to, subject, text, sentAt: new Date() });
    return;
  }

  if (env.emailProvider === "resend" && env.resendApiKey && env.emailFrom) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: env.emailFrom, to: [to], subject, text }),
    });
    if (!response.ok) throw new EmailProviderError(`Email delivery failed with HTTP ${response.status}.`);
    return;
  }

  if (!env.isProduction) {
    testEmailOutbox.push({ to, subject, text, sentAt: new Date() });
    logger.info("Development console email dispatched", { to, subject, preview: text });
    return;
  }

  throw new EmailProviderError("Configure EMAIL_PROVIDER=resend, RESEND_API_KEY, and EMAIL_FROM.");
}

export function verificationUrl(token: string): string {
  return `${env.primaryFrontendOrigin}/verify-email?token=${encodeURIComponent(token)}`;
}

export function passwordResetUrl(token: string): string {
  return `${env.primaryFrontendOrigin}/reset-password?token=${encodeURIComponent(token)}`;
}
