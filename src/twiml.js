import { LINES } from "./lines.js";

const escape = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// TwiML for one outbound call. The greeting is spoken by Twilio as soon as the
// shop picks up, and includes the recording notice.
export function callTwiml({ relayUrl, vendor }) {
  const lang = vendor.lang ?? "hi-IN";
  const greeting = (LINES[lang] ?? LINES["hi-IN"]).greeting;
  return [
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    "<Response>",
    "<Connect>",
    `<ConversationRelay url="${escape(relayUrl)}" language="${lang}" ttsProvider="Google" transcriptionProvider="Google" welcomeGreeting="${escape(greeting)}" interruptible="speech">`,
    `<Parameter name="vendorId" value="${escape(vendor.id)}"/>`,
    `<Parameter name="lang" value="${lang}"/>`,
    "</ConversationRelay>",
    "</Connect>",
    "</Response>",
  ].join("");
}
