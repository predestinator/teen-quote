import assert from "node:assert/strict";
import { test } from "node:test";
import { CallScript } from "../src/script.js";
import { callDate, job } from "./fixtures.mjs";

const script = (lang = "hi-IN") => {
  const s = new CallScript({ job, vendor: job.vendors[0], lang, callDate });
  s.start();
  return s;
};

test("a full Hindi call gets all four answers and ends with a thank-you", () => {
  const s = script();
  assert.equal(s.hear("हाँ बोलिए").say, "ताळगाव में चूहे भगाने का काम है। इसका कितना खर्चा आएगा?");
  assert.equal(s.hear("डेढ़ हज़ार लगेगा").say, "आप कब आ सकते हैं?");
  assert.equal(s.hear("कल सुबह आ जाएंगे").say, "कोई गारंटी मिलेगी? कितने महीने की?");
  assert.equal(s.hear("तीन महीने की गारंटी").say, "कौन सी दवाई या तरीका इस्तेमाल करेंगे?");
  const last = s.hear("ग्लू बोर्ड और चारा डालेंगे");
  assert.equal(last.done, true);
  assert.equal(s.quote.outcome, "quoted");
  assert.deepEqual(s.quote.answers.price.value, { min: 1500, max: 1500 });
  assert.equal(s.quote.answers.visit.value.date, "2026-12-15");
  assert.deepEqual(s.quote.answers.guarantee.value, { months: 3 });
});

test("answers given early aren't asked again", () => {
  const s = script("mr-IN");
  s.hear("हो बोला");
  assert.equal(s.hear("दोन हजार, सहा महिन्यांची गॅरंटी").say, "तुम्ही कधी येऊ शकता?");
  assert.equal(s.hear("उद्या येतो").say, "कोणतं औषध किंवा पद्धत वापरणार?");
});

test("it never agrees to book or pay, and goes back to the question", () => {
  const s = script();
  s.hear("हाँ");
  const r = s.hear("पहले एडवांस भेजो, फिर बताएंगे");
  assert.match(r.say, /बुकिंग या पेमेंट नहीं कर सकता/);
  assert.match(r.say, /कितना खर्चा/);
  assert.equal(r.done, false);
});

test("a vague answer is asked once more, then kept as said", () => {
  const s = script();
  s.hear("हाँ");
  assert.match(s.hear("पहले देखना पड़ेगा").say, /^माफ़ कीजिए/);
  assert.equal(s.hear("आके देखेंगे फिर बोलेंगे").say, "आप कब आ सकते हैं?");
  assert.deepEqual(s.quote.answers.price, { value: null, said: "आके देखेंगे फिर बोलेंगे" });
});

test("no, later, who is this, and repeat", () => {
  let s = script();
  assert.deepEqual(s.hear("नहीं"), { say: "ठीक है, माफ़ कीजिए। धन्यवाद।", done: true });
  assert.equal(s.quote.outcome, "declined");
  s = script();
  s.hear("हाँ");
  assert.equal(s.hear("अभी बिज़ी हूँ, बाद में करो").done, true);
  assert.equal(s.quote.outcome, "call_later");
  s = script();
  assert.match(s.hear("कौन बोल रहा है?").say, /^मैं एक कंप्यूटर कॉलर हूँ/);
  const asked = s.hear("हाँ").say;
  assert.equal(s.hear("क्या बोला?").say, asked);
});
