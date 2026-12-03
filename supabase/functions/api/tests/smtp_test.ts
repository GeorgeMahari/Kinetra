/** The SMTP client against a scripted fake server: the dialogue, the message, and refusals. */
import { assert, assertEquals, assertRejects } from "@std/assert";
import { type Connect, sendSmtp, type SmtpConn, type SmtpMessage } from "../core/smtp.ts";

const enc = new TextEncoder();
const dec = new TextDecoder();

/** A fake server: answers each command line with the reply its handler gives; records what it got. */
function fakeServer(reply: (line: string, inData: boolean) => string | null) {
  const received: string[] = [];
  let pending = "220 smtp.example.com ESMTP ready\r\n";
  let buffer = "";
  let inData = false;
  let closed = false;
  let wake: (() => void) | null = null;
  const conn: SmtpConn = {
    async read(p) {
      while (!pending && !closed) await new Promise<void>((r) => (wake = r));
      if (!pending) return null;
      const bytes = enc.encode(pending);
      const n = Math.min(bytes.length, p.length);
      p.set(bytes.subarray(0, n));
      pending = dec.decode(bytes.subarray(n));
      return n;
    },
    write(p) {
      buffer += dec.decode(p);
      for (;;) {
        const nl = buffer.indexOf("\r\n");
        if (nl < 0) break;
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 2);
        received.push(line);
        if (inData) {
          if (line === ".") {
            inData = false;
            pending += reply(".", false) ?? "";
          }
          continue;
        }
        const answer = reply(line, false);
        if (line === "DATA") inData = true;
        if (answer) pending += answer;
      }
      wake?.();
      return Promise.resolve(p.length);
    },
    close() {
      closed = true;
      wake?.();
    },
  };
  const connect: Connect = () => Promise.resolve(conn);
  return { connect, received };
}

const MESSAGE: SmtpMessage = {
  host: "smtp.example.com",
  port: 465,
  user: "kinetra.test@gmail.com",
  password: "abcd efgh ijkl mnop",
  from: "Kinetra <kinetra.test@gmail.com>",
  to: "person@example.com",
  subject: "Codul tău de verificare Kinetra",
  body: "Codul este 123456.\nExpiră în 15 minute.",
};

const happy = (line: string) => {
  if (line.startsWith("EHLO")) return "250-smtp.example.com\r\n250-AUTH LOGIN PLAIN\r\n250 8BITMIME\r\n";
  if (line.startsWith("AUTH PLAIN")) return "235 2.7.0 Accepted\r\n";
  if (line.startsWith("MAIL FROM") || line.startsWith("RCPT TO")) return "250 OK\r\n";
  if (line === "DATA") return "354 Go ahead\r\n";
  if (line === ".") return "250 2.0.0 OK queued\r\n";
  if (line === "QUIT") return "221 bye\r\n";
  return "500 what?\r\n";
};

Deno.test("smtp: logs in, sends one UTF-8 message and quits", async () => {
  const { connect, received } = fakeServer(happy);
  await sendSmtp(MESSAGE, connect, new Date("2026-12-03T10:00:00Z"));
  assertEquals(received[0], "EHLO kinetra");
  const auth = atob(received[1].slice("AUTH PLAIN ".length));
  assertEquals(auth, "\0kinetra.test@gmail.com\0abcd efgh ijkl mnop");
  assertEquals(received[2], "MAIL FROM:<kinetra.test@gmail.com>");
  assertEquals(received[3], "RCPT TO:<person@example.com>");
  assertEquals(received[4], "DATA");
  const end = received.indexOf(".");
  const data = received.slice(5, end);
  assert(data.includes("From: Kinetra <kinetra.test@gmail.com>"));
  assert(data.includes("To: <person@example.com>"));
  // The Romanian subject travels as an RFC 2047 encoded word.
  const subject = data.find((l) => l.startsWith("Subject: "))!;
  const encoded = /=\?UTF-8\?B\?(.+)\?=/.exec(subject)![1];
  assertEquals(new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))), MESSAGE.subject);
  assert(data.includes("Content-Type: text/plain; charset=UTF-8"));
  const body = data.slice(data.indexOf("") + 1).join("");
  const text = new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
  assertEquals(text, "Codul este 123456.\r\nExpiră în 15 minute.");
  assertEquals(received[end + 1], "QUIT");
});

Deno.test("smtp: a refused login fails with the server's reply, never the password", async () => {
  const { connect } = fakeServer((line) =>
    line.startsWith("AUTH") ? "535-5.7.8 Username and Password not accepted.\r\n535 5.7.8 Learn more\r\n" : happy(line)
  );
  const err = await assertRejects(() => sendSmtp(MESSAGE, connect), Error);
  assert(err.message.includes("AUTH refused"));
  assert(err.message.includes("535"));
  assert(!err.message.includes("abcd efgh"));
  assert(!err.message.includes(btoa(`\0${MESSAGE.user}\0${MESSAGE.password}`)));
});

Deno.test("smtp: a line break in a header value is refused before anything is sent", async () => {
  const { connect, received } = fakeServer(happy);
  await assertRejects(
    () => sendSmtp({ ...MESSAGE, subject: "Hi\r\nBcc: someone@example.com" }, connect),
    Error,
    "line break",
  );
  assert(!received.some((l) => l.startsWith("Bcc")));
});
