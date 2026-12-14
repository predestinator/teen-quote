import { EXTRACTORS } from "./extract.js";
import { INTENTS, LINES } from "./lines.js";

export const QUESTIONS = ["price", "visit", "guarantee", "chemicals"];

// One call, as a state machine: start() gives the opening line, hear() takes
// what the shop said and returns what to say next. The caller never agrees to
// a booking or a payment; Sahil calls back himself.
export class CallScript {
  constructor({ job, vendor, lang = "hi-IN", callDate }) {
    this.lines = LINES[lang] ?? LINES["hi-IN"];
    this.job = job;
    this.ctx = { callDate };
    this.quote = { vendor: vendor.name, phone: vendor.phone, lang, outcome: "in_progress", answers: {}, heard: [] };
    this.stage = "consent";
    this.retried = new Set();
    this.lastSaid = "";
  }

  start() { return this.say(this.lines.greeting); }

  say(text, done = false) {
    this.lastSaid = text;
    if (done) this.stage = "done";
    return { say: text, done };
  }

  finish(outcome, line) {
    this.quote.outcome = outcome;
    return this.say(line, true);
  }

  nextQuestion() {
    return QUESTIONS.find((q) => !(q in this.quote.answers));
  }

  ask(prefix = "") {
    const q = this.nextQuestion();
    if (!q) return this.finish("quoted", this.lines.thanks);
    this.stage = q;
    return this.say((prefix ? prefix + " " : "") + this.lines[q]);
  }

  // Shops often answer two questions at once ("डेढ़ हज़ार, तीन महीने की गारंटी"),
  // so every answer is checked for every question still open.
  takeAnswers(text) {
    for (const q of QUESTIONS) {
      if (q in this.quote.answers) continue;
      const value = EXTRACTORS[q](text, this.ctx);
      if (value) this.quote.answers[q] = { value, said: text };
    }
  }

  hear(text) {
    if (this.stage === "done") return this.say("", true);
    this.quote.heard.push({ stage: this.stage, text });
    if (INTENTS.booking.test(text)) return this.say(this.lines.noBooking + " " + (this.stage === "consent" ? "" : this.lines[this.stage] ?? ""));
    if (this.stage === "consent" && INTENTS.no.test(text.trim())) return this.finish("declined", this.lines.declined);
    if (INTENTS.later.test(text)) return this.finish("call_later", this.lines.later);
    if (INTENTS.who.test(text)) return this.say(this.lines.who + " " + this.lastSaid);
    if (INTENTS.repeat.test(text)) return this.say(this.lastSaid);

    if (this.stage === "consent") {
      this.takeAnswers(text);
      return this.ask(this.lines.job(this.job));
    }

    const asked = this.stage;
    this.takeAnswers(text);
    if (!(asked in this.quote.answers)) {
      if (!this.retried.has(asked)) {
        this.retried.add(asked);
        return this.say(this.lines.again + " " + this.lines[asked]);
      }
      // Asked twice: keep what they said and move on.
      this.quote.answers[asked] = { value: null, said: text };
    }
    return this.ask();
  }
}
