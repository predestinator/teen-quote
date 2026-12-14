import { readFileSync } from "node:fs";
import { callTwiml } from "./twiml.js";
import { placeCall } from "./twilio.js";

export const MAX_VENDORS = 6;

// Shops are called between 10:00 and 19:00 IST, never on Sunday.
export function callingHoursOk(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60000);
  const hour = ist.getUTCHours();
  return ist.getUTCDay() !== 0 && hour >= 10 && hour < 19;
}

export function plan(job, publicHost) {
  if (job.vendors.length > MAX_VENDORS) throw new Error(`At most ${MAX_VENDORS} shops per job, this one has ${job.vendors.length}`);
  for (const v of job.vendors) {
    if (!/^\+91\d{10}$/.test(v.phone)) throw new Error(`${v.name}: phone must look like +91XXXXXXXXXX`);
  }
  return job.vendors.map((vendor) => ({
    vendor: vendor.name,
    To: vendor.phone,
    Twiml: callTwiml({ relayUrl: `wss://${publicHost}/relay`, vendor }),
    Record: "true",
    Timeout: "25",
    StatusCallback: `https://${publicHost}/status?vendorId=${encodeURIComponent(vendor.id)}`,
  }));
}

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file) throw new Error("usage: node src/dial.js <job.json> [--live]");
  const job = JSON.parse(readFileSync(file, "utf8"));
  const calls = plan(job, process.env.PUBLIC_HOST ?? "example.ngrok.app");
  if (flag !== "--live") {
    for (const c of calls) console.log(`would call ${c.vendor} at ${c.To}\n  ${c.Twiml}\n`);
    console.log("Dry run. Add --live to place the calls.");
    return;
  }
  if (calls.some((c) => c.To.startsWith("+910"))) throw new Error("The job still has placeholder numbers. Put in the real shop numbers first.");
  if (!callingHoursOk()) throw new Error("Outside calling hours (10:00 to 19:00 IST, Monday to Saturday)");
  for (const { vendor, ...form } of calls) {
    const call = await placeCall({ ...form, From: process.env.TWILIO_NUMBER }, process.env);
    console.log(`${vendor}: ${call.sid}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
