// The text message Sahil gets once every shop has been called.

const money = (n) => "₹" + n.toLocaleString("en-IN");
const DATE = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function priceText(p) {
  if (!p?.value) return "price not given";
  return p.value.min === p.value.max ? money(p.value.min) : `${money(p.value.min)}–${money(p.value.max)}`;
}

function line(q) {
  const a = q.answers;
  const parts = [priceText(a.price)];
  parts.push(a.visit?.value ? "can come " + DATE.format(new Date(a.visit.value.date + "T00:00:00Z")) : "visit day not given");
  if (a.guarantee?.value) parts.push(a.guarantee.value.months ? `${a.guarantee.value.months} months guarantee` : "no guarantee");
  if (a.chemicals?.value) parts.push(a.chemicals.value.join(", "));
  return `${q.vendor}: ${parts.join(", ")}`;
}

const cheapest = (q) => q.answers.price?.value?.min ?? Infinity;

export function comparisonSms(job, quotes) {
  const quoted = quotes.filter((q) => q.answers.price || q.outcome === "quoted").sort((a, b) => cheapest(a) - cheapest(b));
  const rest = quotes.filter((q) => !quoted.includes(q));
  const lines = [`${job.title}: ${quoted.length} of ${quotes.length} shops gave a quote.`];
  quoted.forEach((q, i) => lines.push(`${i + 1}. ${line(q)}`));
  const label = { declined: "said no", call_later: "asked to call later", hung_up: "hung up", no_answer: "didn't pick up", partial: "hung up midway" };
  for (const q of rest) lines.push(`${q.vendor} ${label[q.outcome] ?? q.outcome}`);
  lines.push("Nothing is booked. Recordings are in the Twilio console.");
  return lines.join("\n");
}
