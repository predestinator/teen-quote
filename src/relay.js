import { CallScript } from "./script.js";

// Handles one Conversation Relay session. Twilio sends setup, prompt,
// interrupt, dtmf and error messages; we answer with text tokens and an end
// message that carries the quote back in handoffData.
export class RelaySession {
  constructor({ job, callDate, onQuote }) {
    this.job = job;
    this.callDate = callDate;
    this.onQuote = onQuote;
    this.script = null;
  }

  handle(message) {
    switch (message.type) {
      case "setup": {
        const p = message.customParameters ?? {};
        const vendor = this.job.vendors.find((v) => v.id === p.vendorId) ?? { name: p.vendorId ?? "unknown", phone: message.to };
        this.script = new CallScript({ job: this.job, vendor, lang: p.lang, callDate: this.callDate });
        this.script.quote.callSid = message.callSid;
        // The greeting goes out as welcomeGreeting in the TwiML, so there's nothing to send yet.
        this.script.start();
        return [];
      }
      case "prompt": {
        if (!this.script) return [];
        if (message.last === false) return [];
        const reply = this.script.hear(message.voicePrompt ?? "");
        return this.reply(reply);
      }
      case "interrupt":
        this.script?.quote.heard.push({ stage: "interrupted", text: message.utteranceUntilInterrupt ?? "" });
        return [];
      case "error":
        if (this.script) this.script.quote.error = message.description;
        return [];
      default:
        return [];
    }
  }

  reply({ say, done }) {
    const out = [];
    if (say) out.push({ type: "text", token: say, last: true, lang: this.script.quote.lang });
    if (done) {
      this.onQuote?.(this.script.quote);
      out.push({ type: "end", handoffData: JSON.stringify({ outcome: this.script.quote.outcome }) });
    }
    return out;
  }

  // The shop hung up before the script finished.
  closed() {
    if (!this.script || this.script.stage === "done") return;
    this.script.quote.outcome = Object.keys(this.script.quote.answers).length ? "partial" : "hung_up";
    this.onQuote?.(this.script.quote);
  }
}
