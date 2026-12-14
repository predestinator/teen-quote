import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { comparisonSms } from "./compare.js";
import { RelaySession } from "./relay.js";
import { sendSms, validSignature } from "./twilio.js";

const istDate = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

// Calls that never reach the relay (busy, no answer, failed) only show up here.
const UNANSWERED = new Set(["busy", "no-answer", "failed", "canceled"]);

export function startServer({ job, env = {}, port = 8080, dataDir = "data", callDate = istDate() }) {
  mkdirSync(dataDir, { recursive: true });
  const quotes = new Map();
  let summarySent = false;

  const record = (quote) => {
    quotes.set(quote.vendor, quote);
    appendFileSync(`${dataDir}/quotes.jsonl`, JSON.stringify(quote) + "\n");
    if (summarySent || quotes.size < job.vendors.length) return;
    summarySent = true;
    const text = comparisonSms(job, job.vendors.map((v) => quotes.get(v.name)));
    writeFileSync(`${dataDir}/summary.txt`, text + "\n");
    if (env.SEND_SMS === "1") sendSms({ To: job.notify, From: env.TWILIO_NUMBER, Body: text }, env).catch((e) => console.error(e.message));
  };

  const signed = (req, params) => {
    if (!env.TWILIO_AUTH_TOKEN) return true;
    return validSignature(env.TWILIO_AUTH_TOKEN, req.headers["x-twilio-signature"], `https://${env.PUBLIC_HOST}${req.url}`, params);
  };

  const server = createServer((req, res) => {
    if (req.url === "/health") return res.end("ok");
    if (req.method === "POST" && req.url.startsWith("/status")) {
      let body = "";
      req.on("data", (c) => { body += c; });
      req.on("end", () => {
        const params = Object.fromEntries(new URLSearchParams(body));
        if (!signed(req, params)) { res.statusCode = 403; return res.end(); }
        const vendorId = new URL(req.url, "http://x").searchParams.get("vendorId");
        const vendor = job.vendors.find((v) => v.id === vendorId);
        if (vendor && UNANSWERED.has(params.CallStatus) && !quotes.has(vendor.name)) {
          record({ vendor: vendor.name, phone: vendor.phone, outcome: "no_answer", answers: {}, heard: [], callSid: params.CallSid });
        }
        res.end();
      });
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    if (!req.url.startsWith("/relay") || !signed(req, {})) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => {
      const session = new RelaySession({ job, callDate, onQuote: record });
      ws.on("message", (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }
        for (const out of session.handle(msg)) ws.send(JSON.stringify(out));
      });
      ws.on("close", () => session.closed());
    });
  });

  return new Promise((resolve) => server.listen(port, () => resolve({ server, wss, quotes })));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const job = JSON.parse(readFileSync(process.env.JOB_FILE ?? "examples/taleigao-rats.json", "utf8"));
  const port = Number(process.env.PORT ?? 8080);
  startServer({ job, env: process.env, port }).then(() => console.log(`listening on ${port}`));
}
