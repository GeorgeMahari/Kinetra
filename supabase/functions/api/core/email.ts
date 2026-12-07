/**
 * Outgoing email. Delivery is best effort everywhere: failures are
 * logged, never shown, and never delay the response.
 * - console: kept in memory and logged (development and tests; refused in production).
 * - resend: Resend's HTTPS API (Edge Functions cannot open SMTP ports 25/587). The key comes only
 *   from the RESEND_API_KEY secret. The sender's domain must be verified in Resend.
 * - smtp: a mailbox over SMTP with implicit TLS on port 465 (Gmail with an app password, from the
 *   SMTP_USER and SMTP_PASSWORD secrets). Free, no domain needed; Gmail allows about 500 a day.
 */
import { getSettings } from "./config.ts";
import { AppError } from "./errors.ts";
import { sendSmtp } from "./smtp.ts";

export interface OutgoingEmail {
  to: string;
  subject: string;
  body: string;
}

export const outbox: OutgoingEmail[] = [];

const RESEND_URL = "https://api.resend.com/emails";
// Resend refuses requests without a User-Agent (403).
const USER_AGENT = "kinetra-api/1.0";

/** Lets the runtime finish work after the response (Supabase EdgeRuntime.waitUntil when present). */
function inBackground(p: Promise<unknown>): void {
  const rt = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (rt?.waitUntil) rt.waitUntil(p);
}

/** Resend's error name and message (e.g. an unverified domain); never the request itself. */
async function reason(resp: Response): Promise<string> {
  try {
    const e = await resp.json() as { name?: unknown; message?: unknown };
    return `${String(e.name ?? "")}: ${String(e.message ?? "")}`;
  } catch {
    return "no details";
  }
}

async function deliverResend(message: OutgoingEmail): Promise<void> {
  const s = getSettings();
  const resp = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${s.resendApiKey}`,
      "content-type": "application/json",
      "user-agent": USER_AGENT,
    },
    body: JSON.stringify({ from: s.emailFrom, to: [message.to], subject: message.subject, text: message.body }),
  });
  if (!resp.ok) throw new Error(`Resend responded ${resp.status} (${await reason(resp)})`);
  await resp.body?.cancel();
}

async function deliverSmtp(message: OutgoingEmail): Promise<void> {
  const s = getSettings();
  await sendSmtp({ ...s.smtp, from: s.emailFrom, to: message.to, subject: message.subject, body: message.body });
}

export function emailAvailable(): boolean {
  return getSettings().emailBackend !== "disabled";
}

/** For flows that only work through an email: say so, instead of confirming what can't happen. */
export function requireEmail(): void {
  if (!emailAvailable()) {
    throw new AppError("email_unavailable", "Email is not available right now, so this can't be done.", 503);
  }
}

/**
 * Domains reserved for tests and documentation (RFC 2606): no mailbox can receive mail there. Sending
 * would only bounce back to the sender's mailbox (the smoke test registers smoke-…@example.com).
 */
function undeliverable(to: string): boolean {
  const domain = to.slice(to.lastIndexOf("@") + 1).toLowerCase();
  return /(^|\.)example\.(com|net|org)$/.test(domain) || /\.(test|invalid|example|localhost)$/.test(domain);
}

/** Queues the message; never fails the request. Callers check `emailAvailable()` first. */
export function sendEmail(message: OutgoingEmail): void {
  const s = getSettings();
  if (s.emailBackend === "disabled") {
    console.error(`Email is disabled; not sent subject=${message.subject}`);
    return;
  }
  if (s.emailBackend === "console") {
    outbox.push(message);
    console.info(`DEV EMAIL to=${message.to} subject=${message.subject}\n${message.body}`);
    return;
  }
  if (undeliverable(message.to)) {
    console.info(`Email to a reserved test domain not sent subject=${message.subject}`);
    return;
  }
  const deliver = s.emailBackend === "smtp" ? deliverSmtp : deliverResend;
  const p = deliver(message).catch((e) => console.error(`Email delivery failed subject=${message.subject}`, String(e)));
  inBackground(p);
}
