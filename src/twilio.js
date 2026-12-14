import { createHmac, timingSafeEqual } from "node:crypto";

// Twilio signs every webhook and the Conversation Relay WebSocket handshake.
// Signature = base64 HMAC-SHA1 of the full URL plus the POST params sorted by name.
export function signature(authToken, url, params = {}) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return createHmac("sha1", authToken).update(data).digest("base64");
}

export function validSignature(authToken, header, url, params) {
  if (!header) return false;
  const expected = Buffer.from(signature(authToken, url, params));
  const got = Buffer.from(header);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

async function post(path, form, env) {
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/${path}`, {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN) },
    body: new URLSearchParams(form),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(`Twilio ${path}: ${res.status} ${body.message}`);
  return body;
}

export const placeCall = (form, env) => post("Calls.json", form, env);
export const sendSms = (form, env) => post("Messages.json", form, env);
