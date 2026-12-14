import { findNumbers, normalise } from "./numbers.js";

const MONTH = /^(महीने|महीना|महिने|महिना|महिन्यांची|महिन्याची|महिन्यांचा|mahine|mahina|months?)$/;
const YEAR = /^(साल|वर्ष|वर्षाची|वर्षांची|saal|years?)$/;
const DAY = /^(दिन|दिवस|दिवसांत|din|days?)$/;
const RANGE = /^(से|ते|to|se|या|ya|or|ki)$/;

function unitAfter(n) { return n.words[n.next] ?? ""; }

export function extractPrice(text) {
  const prices = findNumbers(text).filter((n) => {
    const u = unitAfter(n);
    return n.value >= 100 && !MONTH.test(u) && !YEAR.test(u) && !DAY.test(u);
  });
  if (!prices.length) return null;
  const [a, b] = prices;
  if (b && b.start - a.next <= 1 && (b.start === a.next || RANGE.test(a.words[a.next])) && b.value > a.value) {
    return { min: a.value, max: b.value };
  }
  return { min: a.value, max: a.value };
}

const NO_GUARANTEE = /(गारंटी|guarantee|warranty|वॉरंटी)\s*(नहीं|नाही|नही|nahi|nahin|no)|no (guarantee|warranty)|(नहीं|नाही) (मिलेगी|मिळणार)/;

export function extractGuarantee(text) {
  const t = normalise(text);
  for (const n of findNumbers(t)) {
    const u = unitAfter(n);
    if (MONTH.test(u)) return { months: n.value };
    if (YEAR.test(u)) return { months: n.value * 12 };
  }
  if (/(एक|ek|one) (साल|वर्ष|saal|year)/.test(t)) return { months: 12 };
  if (/(^|\s)(साल|वर्ष|saal|year)(\s|$)/.test(t) && /guarantee|गारंटी|गॅरंटी|warranty|वॉरंटी/.test(t)) return { months: 12 };
  if (NO_GUARANTEE.test(t)) return { months: 0 };
  return null;
}

const DAYS_AHEAD = [
  [/(^|\s)(आज|aaj|today)(\s|$)/, 0],
  [/(^|\s)(कल|उद्या|kal|udya|tomorrow)(\s|$)/, 1],
  [/(^|\s)(परसों|परवा|parso|parson|parva)(\s|$)/, 2],
];
const WEEKDAYS = [
  ["रविवार", "ravivar", "sunday"], ["सोमवार", "somvar", "monday"], ["मंगलवार", "मंगळवार", "mangalvar", "tuesday"],
  ["बुधवार", "budhvar", "wednesday"], ["गुरुवार", "गुरूवार", "guruvar", "thursday"], ["शुक्रवार", "shukravar", "friday"],
  ["शनिवार", "shanivar", "saturday"],
];

function isoDay(date) { return date.toISOString().slice(0, 10); }

// "कल आ जाएंगे" said on a Monday means Tuesday. The call date is IST.
export function extractVisit(text, callDate) {
  const t = normalise(text);
  const base = new Date(callDate + "T00:00:00Z");
  for (const [re, ahead] of DAYS_AHEAD) {
    if (re.test(t)) return { date: isoDay(new Date(base.getTime() + ahead * 86400000)), said: t.match(re)[2] };
  }
  for (const [weekday, names] of WEEKDAYS.entries()) {
    const said = names.find((n) => t.includes(n));
    if (!said) continue;
    const ahead = ((weekday - base.getUTCDay() + 7) % 7) || 7;
    return { date: isoDay(new Date(base.getTime() + ahead * 86400000)), said };
  }
  const inDays = findNumbers(t).find((n) => DAY.test(unitAfter(n)));
  if (inDays) return { date: isoDay(new Date(base.getTime() + inDays.value * 86400000)), said: inDays.value + " days" };
  return null;
}

const CHEMICALS = [
  ["glue board", /glue|ग्लू|चिपक/],
  ["bait / rat poison", /bait|बेट|चारा|ज़हर|जहर|विष|poison|rodenticide|bromadiolone|ब्रोमा/],
  ["cage trap", /cage|पिंजरा|पिंजरे|पिंजरा|trap|ट्रैप|ट्रॅप/],
  ["gel", /gel|जेल/],
  ["spray", /spray|स्प्रे|छिड़काव|फवारणी/],
  ["herbal / odourless", /herbal|हर्बल|odou?rless|बिना (बदबू|गंध)|वास नाही/],
  ["sealing holes", /seal|छेद बंद|होल बंद|भोक बंद/],
];

export function extractChemicals(text) {
  const t = normalise(text);
  const found = CHEMICALS.filter(([, re]) => re.test(t)).map(([name]) => name);
  return found.length ? found : null;
}

export const EXTRACTORS = {
  price: (text) => extractPrice(text),
  visit: (text, ctx) => extractVisit(text, ctx.callDate),
  guarantee: (text) => extractGuarantee(text),
  chemicals: (text) => extractChemicals(text),
};
