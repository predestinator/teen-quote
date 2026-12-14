// Plays the three sample shop conversations through the relay and prints the
// transcript and the text message, with no Twilio account needed.
import { comparisonSms } from "../src/compare.js";
import { RelaySession } from "../src/relay.js";
import { LINES } from "../src/lines.js";
import { callDate, conversations, job } from "../test/fixtures.mjs";

const quotes = [];
for (const vendor of job.vendors) {
  console.log(`--- ${vendor.name} (${vendor.lang})`);
  console.log("caller: " + LINES[vendor.lang].greeting);
  const session = new RelaySession({ job, callDate, onQuote: (q) => quotes.push(q) });
  session.handle({ type: "setup", callSid: "CA-demo-" + vendor.id, customParameters: { vendorId: vendor.id, lang: vendor.lang } });
  for (const said of conversations[vendor.id]) {
    console.log("shop:   " + said);
    for (const out of session.handle({ type: "prompt", voicePrompt: said, last: true })) {
      if (out.type === "text") console.log("caller: " + out.token);
      if (out.type === "end") console.log("(call ends: " + out.handoffData + ")");
    }
  }
}
console.log("\n--- Text message to Sahil\n" + comparisonSms(job, quotes));
