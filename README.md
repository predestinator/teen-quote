# Teen Quote

A caller that phones the shops that aren't online and asks each of them the same four questions, in Hindi, Marathi or English. Then it texts you their answers side by side. It never books and never pays. You choose, and you call the one you want.

It started with rats in a ground-floor veranda in Taleigao. None of the pest-control people nearby have a website or a booking app. You call five numbers. Three don't pick up, and the two who do quote different things in different ways: one gives a price per visit, the other a yearly contract with "gel and glue board". Getting three comparable quotes ("teen quote") takes an afternoon.

## What a call sounds like

From `demo/transcript.txt`, which `npm run demo` regenerates without a Twilio account:

```
caller: नमस्ते, मैं साहिल की तरफ़ से कोटेशन के लिए एक ऑटोमैटिक कॉल कर रहा हूँ। यह कॉल रिकॉर्ड हो रही है। क्या दो मिनट बात कर सकते हैं?
shop:   हाँ बोलिए
caller: ताळगाव में चूहे भगाने का काम है। इसका कितना खर्चा आएगा?
shop:   डेढ़ हज़ार लगेगा
caller: आप कब आ सकते हैं?
...
```

And the text you get:

```
Rats in the veranda, Taleigao: 2 of 3 shops gave a quote.
1. Shop A: ₹1,500, can come Tue, 15 Dec, 3 months guarantee, glue board, bait / rat poison
2. Shop B: ₹2,000–₹2,500, can come Sat, 19 Dec, 6 months guarantee, spray, herbal / odourless
Shop C said no
Nothing is booked. Recordings are in the Twilio console.
```

## How it works

- `src/dial.js` places one outbound call per shop through Twilio, with recording on. It calls at most six shops per job, only between 10:00 and 19:00 IST, Monday to Saturday. Without `--live` it only prints what it would do.
- `src/twiml.js` connects each call to Conversation Relay in the shop's language. Twilio speaks the greeting as soon as they pick up, and the greeting says it's an automated call and that it's being recorded.
- `src/server.js` takes the Conversation Relay WebSocket. `src/relay.js` turns each `prompt` message into the next line, and `src/script.js` holds the call itself: consent, the job, then price, visit day, guarantee and chemicals. Shops often answer two at once, so every answer is checked for every open question. A vague answer gets asked once more, then kept as said.
- `src/extract.js` and `src/numbers.js` read prices and dates the way speech-to-text writes them: "डेढ़ हज़ार", "दोन हजार ते अडीच हजार", "पाचशे", "₹1,800", "कल", "शनिवारी".
- Asked for an advance or a booking, it says it can't and goes back to its question. Asked who's calling, it says it's a computer. "Call later" or "no" ends the call politely.
- Busy and unanswered calls come in on `/status`. Once every shop has an outcome, the comparison goes to `data/summary.txt`, and by SMS if `SEND_SMS=1`.
- Twilio signatures are checked on `/status` and on the WebSocket handshake when `TWILIO_AUTH_TOKEN` is set.

## Running it

```
npm install
npm test              # 17 tests, including a full call over a local WebSocket
npm run demo          # the sample calls, printed
node src/dial.js examples/taleigao-rats.json          # dry run
```

For real calls you need a Twilio number, a public HTTPS host for the server (ngrok works), and these variables:

```
TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_NUMBER, PUBLIC_HOST, JOB_FILE
npm start
node src/dial.js my-job.json --live
```

A job file lists the place and the task in each language and the shops, each with its language. The example has placeholder numbers, and `--live` refuses to run until they're replaced.

## Limits

- Konkani isn't offered by Conversation Relay's speech-to-text, so shops in Goa get Hindi. Most switch without fuss.
- Number reading covers the words shops actually use for prices, not every Hindi number from 1 to 99. When it can't read a price it keeps the sentence, so you still see what they said.
- Each answer is matched with patterns, not a language model. That keeps it predictable on a phone line, but it won't follow a long story about last year's job.
- Calling in India from a Twilio number has its own rules. Check that your number and use are allowed before calling real shops.

## Licence

MIT
