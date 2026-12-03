/**
 * A minimal SMTP client over implicit TLS (port 465), enough to send one plain-text message through
 * Gmail with an app password. Edge Functions block ports 25 and 587, so STARTTLS is not an option.
 * No dependency: the dialogue is EHLO, AUTH PLAIN, MAIL FROM, RCPT TO, DATA, QUIT, and every reply is
 * checked. The password never appears in errors or logs.
 */

export interface SmtpConn {
  read(p: Uint8Array): Promise<number | null>;
  write(p: Uint8Array): Promise<number>;
  close(): void;
}

export type Connect = (host: string, port: number) => Promise<SmtpConn>;

export interface SmtpMessage {
  host: string;
  port: number;
  user: string;
  password: string;
  /** The From header, for example `Kinetra <someone@gmail.com>`. The envelope sender is `user`. */
  from: string;
  to: string;
  subject: string;
  body: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const TIMEOUT_MS = 15_000;

const tlsConnect: Connect = (hostname, port) => Deno.connectTls({ hostname, port });

/** UTF-8 to base64 (subjects and bodies carry Romanian and Russian letters). */
function b64(s: string): string {
  const bytes = enc.encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** RFC 2047 encoded word for a header value that may not be ASCII. */
function encodeHeader(s: string): string {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`;
}

/** A display name in From, encoded when needed: `Kinetra <a@b>` stays readable. */
function encodeFrom(from: string): string {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  if (!m || !m[1]) return from;
  return `${encodeHeader(m[1].replace(/^"|"$/g, ""))} <${m[2]}>`;
}

/** No CR or LF may reach the dialogue from a value: that would inject commands or headers. */
function clean(s: string, what: string): string {
  if (/[\r\n]/.test(s)) throw new Error(`SMTP ${what} contains a line break`);
  return s;
}

/** The address inside `Name <a@b>`, or the value itself. */
function address(s: string): string {
  const m = /<([^>]+)>/.exec(s);
  return (m ? m[1] : s).trim();
}

function buildMessage(m: SmtpMessage, now: Date): string {
  const domain = address(m.user).split("@")[1] ?? "localhost";
  const id = `${crypto.randomUUID()}@${domain}`;
  const body = b64(m.body.replace(/\r?\n/g, "\r\n")).replace(/.{1,76}/g, "$&\r\n");
  return [
    `From: ${encodeFrom(clean(m.from, "sender"))}`,
    `To: <${clean(address(m.to), "recipient")}>`,
    `Subject: ${encodeHeader(clean(m.subject, "subject"))}`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${id}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    body,
  ].join("\r\n");
}

/** Reads one reply (all its lines) and returns its code and text. */
class Replies {
  private buffer = "";
  constructor(private conn: SmtpConn) {}

  async next(): Promise<{ code: number; text: string }> {
    const lines: string[] = [];
    for (;;) {
      const nl = this.buffer.indexOf("\r\n");
      if (nl >= 0) {
        const line = this.buffer.slice(0, nl);
        this.buffer = this.buffer.slice(nl + 2);
        lines.push(line);
        // The last line of a reply has a space (or nothing) after the code; others have a dash.
        if (/^\d{3}(?: |$)/.test(line)) return { code: Number(line.slice(0, 3)), text: lines.join(" | ") };
        continue;
      }
      const chunk = new Uint8Array(4096);
      const n = await this.conn.read(chunk);
      if (n === null) throw new Error("SMTP server closed the connection");
      this.buffer += dec.decode(chunk.subarray(0, n), { stream: true });
    }
  }
}

async function writeAll(conn: SmtpConn, s: string): Promise<void> {
  const data = enc.encode(s);
  let off = 0;
  while (off < data.length) off += await conn.write(data.subarray(off));
}

function withTimeout<T>(p: Promise<T>, conn: SmtpConn): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      try {
        conn.close();
      } catch { /* already closed */ }
      reject(new Error("SMTP timed out"));
    }, TIMEOUT_MS);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

/** Sends one message; throws with the server's reply (never the password) when a step is refused. */
export async function sendSmtp(m: SmtpMessage, connect: Connect = tlsConnect, now = new Date()): Promise<void> {
  const conn = await connect(m.host, m.port);
  const replies = new Replies(conn);
  const step = async (command: string | null, expect: number[], label: string) => {
    if (command !== null) await writeAll(conn, command + "\r\n");
    const r = await replies.next();
    if (!expect.includes(r.code)) throw new Error(`SMTP ${label} refused: ${r.text.slice(0, 200)}`);
  };
  const dialogue = async () => {
    await step(null, [220], "greeting");
    await step("EHLO kinetra", [250], "EHLO");
    await step(`AUTH PLAIN ${b64(`\0${m.user}\0${m.password}`)}`, [235], "AUTH");
    await step(`MAIL FROM:<${clean(address(m.user), "sender")}>`, [250], "MAIL FROM");
    await step(`RCPT TO:<${clean(address(m.to), "recipient")}>`, [250, 251], "RCPT TO");
    await step("DATA", [354], "DATA");
    // Dot-stuffing: a line that starts with "." gets another one (base64 bodies never do; headers may).
    const data = buildMessage(m, now).replace(/(^|\r\n)\./g, "$1..");
    await step(`${data}\r\n.`, [250], "message");
    try {
      await writeAll(conn, "QUIT\r\n");
    } catch { /* the message is already accepted */ }
  };
  try {
    await withTimeout(dialogue(), conn);
  } finally {
    try {
      conn.close();
    } catch { /* already closed */ }
  }
}
