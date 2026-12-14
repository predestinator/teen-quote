import assert from "node:assert/strict";
import { test } from "node:test";
import { findNumbers } from "../src/numbers.js";
import { extractChemicals, extractGuarantee, extractPrice, extractVisit } from "../src/extract.js";

const value = (t) => findNumbers(t).map((n) => n.value);

test("spoken numbers in Hindi, Marathi, digits and romanised", () => {
  assert.deepEqual(value("दो हज़ार पांच सौ"), [2500]);
  assert.deepEqual(value("डेढ़ हज़ार"), [1500]);
  assert.deepEqual(value("साढ़े तीन हज़ार"), [3500]);
  assert.deepEqual(value("पाचशे"), [500]);
  assert.deepEqual(value("दोन हजार"), [2000]);
  assert.deepEqual(value("₹1,800"), [1800]);
  assert.deepEqual(value("१२००"), [1200]);
  assert.deepEqual(value("paanch sau"), [500]);
  assert.deepEqual(value("1500 2000"), [1500, 2000]);
  assert.deepEqual(value("दो हज़ार छह महीने"), [2000, 6]);
  assert.deepEqual(value("दोन हजार, सहा"), [2000, 6]);
});

test("price, with ranges and without guarantee months mixed in", () => {
  assert.deepEqual(extractPrice("डेढ़ हज़ार लगेगा"), { min: 1500, max: 1500 });
  assert.deepEqual(extractPrice("1500 से 2000 तक होगा"), { min: 1500, max: 2000 });
  assert.deepEqual(extractPrice("दोन हजार ते अडीच हजार"), { min: 2000, max: 2500 });
  assert.deepEqual(extractPrice("3 महीने की गारंटी, 1200 रुपये"), { min: 1200, max: 1200 });
  assert.equal(extractPrice("पहले देखना पड़ेगा"), null);
});

test("guarantee in months, years, or none", () => {
  assert.deepEqual(extractGuarantee("तीन महीने की गारंटी है"), { months: 3 });
  assert.deepEqual(extractGuarantee("सहा महिन्यांची गॅरंटी"), { months: 6 });
  assert.deepEqual(extractGuarantee("एक साल"), { months: 12 });
  assert.deepEqual(extractGuarantee("गारंटी नहीं मिलेगी"), { months: 0 });
  assert.equal(extractGuarantee("हाँ बोलिए"), null);
});

test("visit day relative to the call date", () => {
  // 14 Dec 2026 is a Monday
  assert.deepEqual(extractVisit("कल सुबह आ जाएंगे", "2026-12-14"), { date: "2026-12-15", said: "कल" });
  assert.deepEqual(extractVisit("उद्या येतो", "2026-12-14"), { date: "2026-12-15", said: "उद्या" });
  assert.equal(extractVisit("शनिवार को", "2026-12-14").date, "2026-12-19");
  assert.equal(extractVisit("सोमवार", "2026-12-14").date, "2026-12-21");
  assert.equal(extractVisit("दो दिन में", "2026-12-14").date, "2026-12-16");
  assert.equal(extractVisit("बताता हूँ", "2026-12-14"), null);
});

test("chemicals and methods", () => {
  assert.deepEqual(extractChemicals("ग्लू बोर्ड और चारा डालेंगे"), ["glue board", "bait / rat poison"]);
  assert.deepEqual(extractChemicals("herbal spray hai, smell nahi aayega"), ["spray", "herbal / odourless"]);
  assert.equal(extractChemicals("हमारा तरीका अच्छा है"), null);
});
