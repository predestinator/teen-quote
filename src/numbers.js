// Reads spoken numbers the way speech-to-text writes them for Indian callers:
// digits ("1,500", "₹2000", "१५००"), Hindi and Marathi words in Devanagari
// ("दो हज़ार", "पाचशे", "साढ़े तीन हज़ार"), and the common romanised forms.

const UNITS = {
  // Hindi
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "छे": 6, "सात": 7, "आठ": 8, "नौ": 9,
  "दस": 10, "ग्यारह": 11, "बारह": 12, "पंद्रह": 15, "बीस": 20, "पच्चीस": 25, "तीस": 30, "पैंतीस": 35, "चालीस": 40,
  "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90, "डेढ़": 1.5, "डेढ": 1.5, "ढाई": 2.5,
  // Marathi (where it differs)
  "दोन": 2, "पाच": 5, "सहा": 6, "नऊ": 9, "दहा": 10, "बारा": 12, "पंधरा": 15, "वीस": 20, "पंचवीस": 25,
  "चाळीस": 40, "पन्नास": 50, "ऐंशी": 80, "नव्वद": 90, "दीड": 1.5, "अडीच": 2.5,
  // romanised
  ek: 1, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5, pach: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, daha: 10,
  bees: 20, vees: 20, pachees: 25, tees: 30, chalees: 40, chalis: 40, pachaas: 50, pachas: 50, pannas: 50,
  dedh: 1.5, dhai: 2.5, dhaai: 2.5, adich: 2.5,
};
const MULTIPLIERS = {
  "सौ": 100, "शंभर": 100, "हज़ार": 1000, "हजार": 1000, "लाख": 100000,
  sau: 100, hundred: 100, shambhar: 100, hazaar: 1000, hazar: 1000, hajar: 1000, thousand: 1000, lakh: 100000,
};
const HALF_MORE = new Set(["साढ़े", "साढे", "साडे", "saadhe", "sadhe", "sade"]);
const DEVANAGARI_DIGITS = "०१२३४५६७८९";

export function normalise(text) {
  return text
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/₹|rs\.?(?=\s*\d)|rupees?|रुपये|रुपए|रुपया|रुपयांना|रुपये?/gi, " ")
    .toLowerCase();
}

function wordValue(word) {
  if (/^\d+(\.\d+)?$/.test(word)) return { n: Number(word) };
  if (word.endsWith("k") && /^\d+(\.\d+)?k$/.test(word)) return { n: Number(word.slice(0, -1)) * 1000 };
  if (word in UNITS) return { n: UNITS[word] };
  if (word in MULTIPLIERS) return { mult: MULTIPLIERS[word] };
  if (HALF_MORE.has(word)) return { half: true };
  // Marathi hundreds are one word: पाचशे = 500, दोनशे = 200
  if (word.endsWith("शे") && word.slice(0, -2) in UNITS) return { n: UNITS[word.slice(0, -2)] * 100 };
  return null;
}

// Returns every number spoken in the text with the index of the word after it.
export function findNumbers(text) {
  // Punctuation ends a number: "दोन हजार, सहा महिने" is 2000 and 6.
  const words = normalise(text).replace(/[,.;:!?()।]/g, " | ").split(/[\s\-–/]+/).filter(Boolean);
  const found = [];
  let total = 0, current = 0, half = false, inNumber = false, start = 0;
  const close = (i) => {
    if (inNumber && total + current > 0) found.push({ value: total + current, start, next: i, words });
    total = 0; current = 0; half = false; inNumber = false;
  };
  words.forEach((w, i) => {
    const v = wordValue(w);
    if (!v) return close(i);
    // After a thousand, a small number not followed by सौ starts a new number:
    // "दो हज़ार छह महीने" is 2000 and 6 months, "दो हज़ार पांच सौ" is 2500.
    const after = wordValue(words[i + 1] ?? "");
    if (v.n !== undefined && v.n < 100 && total && !current && !after?.mult) close(i);
    if (!inNumber) { inNumber = true; start = i; }
    if (v.half) { half = true; return; }
    if (v.n !== undefined) {
      // "1500 2000" are two numbers, "दो हज़ार पांच सौ" is one
      if (current && v.n >= 100 && current >= 1) { close(i); inNumber = true; start = i; }
      current += v.n;
      return;
    }
    if (half) { current += 0.5; half = false; }
    if (v.mult >= 1000) { total += (current || 1) * v.mult; current = 0; }
    else current = (current || 1) * v.mult;
  });
  close(words.length);
  return found;
}
