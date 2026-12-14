import assert from "node:assert/strict";
import { test } from "node:test";
import { WebSocket } from "ws";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { comparisonSms } from "../src/compare.js";
import { callingHoursOk, plan } from "../src/dial.js";
import { RelaySession } from "../src/relay.js";
import { startServer } from "../src/server.js";
import { signature, validSignature } from "../src/twilio.js";
import { callTwiml } from "../src/twiml.js";
import { callDate, conversations, job } from "./fixtures.mjs";

const setup = (vendorId, lang) => ({ type: "setup", callSid: "CA" + vendorId, to: "+910000000001", customParameters: { vendorId, lang } });
const prompt = (voicePrompt) => ({ type: "prompt", voicePrompt, lang: "hi-IN", last: true });

test("a relay session answers prompts with text tokens and ends with the quote", () => {
  const quotes = [];
  const s = new RelaySession({ job, callDate, onQuote: (q) => quotes.push(q) });
  assert.deepEqual(s.handle(setup("v1", "hi-IN")), []);
  let out;
  for (const said of conversations.v1) out = s.handle(prompt(said));
  assert.equal(out[0].type, "text");
  assert.equal(out[0].lang, "hi-IN");
  assert.deepEqual(out[1], { type: "end", handoffData: JSON.stringify({ outcome: "quoted" }) });
  assert.equal(quotes[0].callSid, "CAv1");
  assert.equal(quotes[0].vendor, "Shop A");
});

test("partial prompts are ignored and a hang-up keeps what was said", () => {
  const quotes = [];
  const s = new RelaySession({ job, callDate, onQuote: (q) => quotes.push(q) });
  s.handle(setup("v1", "hi-IN"));
  assert.deepEqual(s.handle({ ...prompt("हाँ"), last: false }), []);
  s.handle(prompt("हाँ"));
  s.handle(prompt("बारह सौ"));
  s.closed();
  assert.equal(quotes[0].outcome, "partial");
  assert.deepEqual(quotes[0].answers.price.value, { min: 1200, max: 1200 });
});

test("TwiML connects to the relay with the shop's language and the recording notice", () => {
  const xml = callTwiml({ relayUrl: "wss://host/relay", vendor: job.vendors[1] });
  assert.match(xml, /<Connect><ConversationRelay url="wss:\/\/host\/relay" language="mr-IN"/);
  assert.match(xml, /welcomeGreeting="[^"]*रेकॉर्ड होत आहे/);
  assert.match(xml, /<Parameter name="vendorId" value="v2"\/>/);
});

test("the comparison text sorts by price and lists who didn't quote", () => {
  const q = (vendor, outcome, answers = {}) => ({ vendor, outcome, answers });
  const sms = comparisonSms(job, [
    q("Shop A", "quoted", { price: { value: { min: 1500, max: 1500 } }, visit: { value: { date: "2026-12-15" } }, guarantee: { value: { months: 3 } } }),
    q("Shop B", "quoted", { price: { value: { min: 1200, max: 1800 } }, chemicals: { value: ["spray"] } }),
    q("Shop C", "no_answer"),
  ]);
  assert.equal(sms, [
    "Rats in the veranda, Taleigao: 2 of 3 shops gave a quote.",
    "1. Shop B: ₹1,200–₹1,800, visit day not given, spray",
    "2. Shop A: ₹1,500, can come Tue, 15 Dec, 3 months guarantee",
    "Shop C didn't pick up",
    "Nothing is booked. Recordings are in the Twilio console.",
  ].join("\n"));
});

test("dialling: at most six shops, Indian numbers, calling hours in IST", () => {
  const calls = plan(job, "host.example");
  assert.equal(calls.length, 3);
  assert.equal(calls[0].Record, "true");
  assert.equal(calls[0].StatusCallback, "https://host.example/status?vendorId=v1");
  assert.throws(() => plan({ ...job, vendors: Array(7).fill(job.vendors[0]) }, "h"), /At most 6/);
  assert.throws(() => plan({ ...job, vendors: [{ ...job.vendors[0], phone: "9822000000" }] }, "h"), /\+91/);
  assert.equal(callingHoursOk(new Date("2026-12-14T05:00:00Z")), true);   // Mon 10:30 IST
  assert.equal(callingHoursOk(new Date("2026-12-14T14:00:00Z")), false);  // Mon 19:30 IST
  assert.equal(callingHoursOk(new Date("2026-12-13T06:00:00Z")), false);  // Sunday
});

test("Twilio signatures: a valid one passes, a tampered one fails", () => {
  const url = "https://host.example/status?vendorId=v1";
  const params = { CallSid: "CA1", CallStatus: "busy" };
  const sig = signature("token", url, params);
  assert.equal(validSignature("token", sig, url, params), true);
  assert.equal(validSignature("token", sig, url, { ...params, CallStatus: "completed" }), false);
  assert.equal(validSignature("token", undefined, url, params), false);
});

test("end to end over a WebSocket: three shops, then the summary file", async () => {
  const dataDir = mkdtempSync(tmpdir() + "/teen-quote-");
  const { server } = await startServer({ job, port: 0, dataDir, callDate });
  const port = server.address().port;
  const call = (vendorId, lang, lines) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/relay`);
    const said = [];
    let i = 0;
    ws.on("open", () => {
      ws.send(JSON.stringify(setup(vendorId, lang)));
      ws.send(JSON.stringify(prompt(lines[i++])));
    });
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw);
      if (msg.type === "text") said.push(msg.token);
      if (msg.type === "end") return ws.close();
      if (msg.type === "text" && i < lines.length) ws.send(JSON.stringify(prompt(lines[i++])));
    });
    ws.on("close", () => resolve(said));
  });
  await call("v1", "hi-IN", conversations.v1);
  const marathi = await call("v2", "mr-IN", conversations.v2);
  assert.equal(marathi.at(-1), "धन्यवाद. साहिल स्वतः तुम्हाला फोन करून सांगतील.");
  await call("v3", "hi-IN", conversations.v3);
  await new Promise((r) => setTimeout(r, 50));
  server.close();
  const summary = readFileSync(dataDir + "/summary.txt", "utf8");
  assert.match(summary, /2 of 3 shops gave a quote/);
  assert.match(summary, /1\. Shop A: ₹1,500/);
  assert.match(summary, /2\. Shop B: ₹2,000–₹2,500, can come Sat, 19 Dec, 6 months guarantee/);
  assert.match(summary, /Shop C said no/);
});
