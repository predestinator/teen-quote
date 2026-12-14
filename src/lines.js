// What the caller says, per language. Hindi is the default for Goa too:
// Konkani has no speech-to-text option in Conversation Relay yet, and the
// shops I called there switch to Hindi without fuss.

export const LINES = {
  "hi-IN": {
    greeting: "नमस्ते, मैं साहिल की तरफ़ से कोटेशन के लिए एक ऑटोमैटिक कॉल कर रहा हूँ। यह कॉल रिकॉर्ड हो रही है। क्या दो मिनट बात कर सकते हैं?",
    job: (job) => `${job.place.hi} में ${job.task.hi} का काम है।`,
    price: "इसका कितना खर्चा आएगा?",
    visit: "आप कब आ सकते हैं?",
    guarantee: "कोई गारंटी मिलेगी? कितने महीने की?",
    chemicals: "कौन सी दवाई या तरीका इस्तेमाल करेंगे?",
    again: "माफ़ कीजिए, ठीक से समझ नहीं आया।",
    thanks: "धन्यवाद। साहिल आपको खुद कॉल करके बताएंगे।",
    noBooking: "मैं अभी बुकिंग या पेमेंट नहीं कर सकता, सिर्फ़ रेट पूछ रहा हूँ। साहिल खुद कॉल करके कन्फ़र्म करेंगे।",
    who: "मैं एक कंप्यूटर कॉलर हूँ, साहिल के लिए रेट पूछ रहा हूँ।",
    later: "ठीक है, बाद में कॉल करेंगे। धन्यवाद।",
    declined: "ठीक है, माफ़ कीजिए। धन्यवाद।",
  },
  "mr-IN": {
    greeting: "नमस्कार, मी साहिल यांच्या वतीने कोटेशनसाठी ऑटोमॅटिक कॉल करत आहे. हा कॉल रेकॉर्ड होत आहे. दोन मिनिटं बोलू शकतो का?",
    job: (job) => `${job.place.mr} इथे ${job.task.mr} काम आहे.`,
    price: "याचा किती खर्च येईल?",
    visit: "तुम्ही कधी येऊ शकता?",
    guarantee: "काही गॅरंटी मिळेल का? किती महिन्यांची?",
    chemicals: "कोणतं औषध किंवा पद्धत वापरणार?",
    again: "माफ करा, नीट समजलं नाही.",
    thanks: "धन्यवाद. साहिल स्वतः तुम्हाला फोन करून सांगतील.",
    noBooking: "मी आत्ता बुकिंग किंवा पेमेंट करू शकत नाही, फक्त दर विचारतोय. साहिल स्वतः फोन करून नक्की करतील.",
    who: "मी एक कॉम्प्युटर कॉलर आहे, साहिलसाठी दर विचारतोय.",
    later: "ठीक आहे, नंतर फोन करू. धन्यवाद.",
    declined: "ठीक आहे, माफ करा. धन्यवाद.",
  },
  "en-IN": {
    greeting: "Hello, this is an automated call on behalf of Sahil, asking for a quote. The call is being recorded. Can we talk for two minutes?",
    job: (job) => `It's for ${job.task.en} in ${job.place.en}.`,
    price: "How much would it cost?",
    visit: "When could you come?",
    guarantee: "Is there a guarantee? For how many months?",
    chemicals: "What would you use, which chemical or method?",
    again: "Sorry, I didn't catch that.",
    thanks: "Thank you. Sahil will call you himself to confirm.",
    noBooking: "I can't book or pay right now, I'm only asking for rates. Sahil will call you himself to confirm.",
    who: "I'm a computer caller asking for rates for Sahil.",
    later: "Okay, we'll call later. Thank you.",
    declined: "Okay, sorry to bother you. Thank you.",
  },
};

// Words that change what the caller does next, matched on any language.
export const INTENTS = {
  booking: /बुक|book|advance|एडवांस|ऍडव्हान्स|पेमेंट|payment|पैसे भेज|पैसे पाठव|upi|यूपीआई|गूगल पे|google pay|phonepe|फोनपे|confirm कर/i,
  later: /बाद में|नंतर|busy|बिज़ी|बिझी|abhi nahi|अभी नहीं|आत्ता नाही|call later|फिर कॉल/i,
  who: /कौन बोल|कौन है|कोण बोलत|कोण आहे|who is this|who are you|kaun/i,
  repeat: /फिर से|दोबारा|पुन्हा|परत सांग|क्या बोला|काय म्हणाला|repeat|pardon|sorry\?/i,
  no: /^(नहीं|नही|नाही|नको|no|nahi|nahin)(?=[\s,.!?।]|$)|मत करो|नहीं चाहिए|नको आहे|not interested/i,
};
