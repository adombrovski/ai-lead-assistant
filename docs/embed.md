# Northwind assistant: embedding guide

Add the AI assistant (chat, voice calls, appointment requests) to any website with one snippet. The widget runs in a shadow root, so your site's CSS can't break it and its CSS can't touch your site.

Live example on a deliberately ugly "other site": https://ai-lead-assistant-seven.vercel.app/embed-demo.html

## 1. Add the snippet

Paste this before `</body>`:

```html
<script>
  (function (w, d, s, o, f, js, fjs) {
    w[o] = w[o] || function () { (w[o].q = w[o].q || []).push(arguments); };
    js = d.createElement(s); fjs = d.getElementsByTagName(s)[0];
    js.type = "module"; js.src = f; js.async = true;
    fjs.parentNode.insertBefore(js, fjs);
  })(window, document, "script", "nw", "https://ai-lead-assistant-seven.vercel.app/widget/widget.js");
  nw("init");
</script>
```

That's all. An "Ask the assistant" button appears in the bottom-right corner.

The script loads asynchronously and doesn't block your page. The voice part (~340 KB) downloads only when a visitor starts a call.

## 2. Control it from your page

Everything goes through one function, `nw()`. You can call it right after the snippet, even before the script has loaded: calls wait in a queue and run in order.

| Call | What happens |
|---|---|
| `nw("init")` | Mounts the widget (closed). |
| `nw("init", { open: true })` | Mounts the widget and opens the chat. |
| `nw("open")` | Opens the chat. |
| `nw("close")` | Closes the chat. A running call keeps going; the button shows "On a call". |
| `nw("call")` | Opens the widget and starts a voice call. The browser asks for the microphone. |
| `nw("send", "How much is whitening?")` | Opens the chat and sends this text as the visitor's message. |

Examples:

```html
<button onclick="nw('open')">Ask a question</button>
<button onclick="nw('call')">Call the clinic assistant</button>
<a href="#" onclick="nw('send', 'I have a toothache'); return false">I have a toothache</a>
```

A wrong call never throws: it logs a `[Northwind widget]` warning in the console and the next call still works.

## 3. Listen to events

The widget reports to your page with events on `window`:

| Event | When | `event.detail` |
|---|---|---|
| `northwind:ready` | The widget is mounted and accepts commands. | none |
| `northwind:lead-saved` | A visitor's appointment request was saved. | `{ source: "chat" }` or `{ source: "voice" }` |

```js
window.addEventListener("northwind:lead-saved", (e) => {
  // e.g. send a conversion to your analytics
  console.log("New request from", e.detail.source);
});
```

The event carries no personal data: names and contacts stay in the clinic's dashboard.

## 4. What the visitor gets

- **Chat** that answers from the clinic's own information (prices, hours, insurance, treatments) and says so when it doesn't know.
- **Voice call** in the same panel: live captions, a call timer, a hang-up button.
- **Request form** during a call: the assistant puts the details on screen, the visitor corrects anything misheard and presses "Confirm and send".
- **Consent**: nothing is stored without the consent checkbox (or a spoken yes). Once given, the checkbox is no longer shown. "Delete my data" removes the visitor's requests and withdraws consent.

## 5. Requirements and limits

- **HTTPS** for voice calls: browsers only give the microphone to secure pages.
- **Voice calls on your domain** need your domain in the allowed origins of the assistant's Vapi public key. Until then the chat works and calls are refused.
- **Content Security Policy**: if your site sends a CSP header, allow:
  - `script-src` and `connect-src`: `https://ai-lead-assistant-seven.vercel.app`
  - `style-src` and `font-src`: `https://fonts.googleapis.com`, `https://fonts.gstatic.com`
  - for voice: `connect-src` `https://api.vapi.ai`, `wss:` and `https://*.daily.co`; `media-src` `blob:`
- **Fonts** load from Google Fonts on your page (fonts declared inside a shadow root are ignored by browsers). Mention this in your privacy notice if you list third parties.
- **Storage**: the widget keeps a random visitor id and the consent choice in your site's `localStorage` (`nw_session_id`, `nw-consent`). No cookies.
- **Limits**: requests are rate-limited per IP and capped per day across all sites, so one busy page can't run up costs.
- **Browsers**: current Chrome, Edge, Safari and Firefox (ES modules and shadow DOM).

## 6. Troubleshooting

| Symptom | Check |
|---|---|
| No button appears | The console for a blocked `widget.js` (CSP, ad blocker). `typeof nw` should be `"function"`. |
| `nw("open")` does nothing | Wait for `northwind:ready`, or make sure the snippet ran before your call. |
| "The demo has reached today's limit" | The daily call or message cap is reached. It resets the next day. |
| Call fails right away | The page isn't HTTPS, the microphone is blocked, or your domain isn't allowed on the Vapi key. |
| Widget looks different from the clinic site | It shouldn't: open an issue with the page URL. |

## How it works (for developers)

- `embed/widget.tsx` mounts the same `ChatWidget` the clinic site uses into a shadow root and installs the `nw()` queue (`lib/embed/commands.ts`). Commands reach the React widget as `nw:*` events on `window`.
- `embed/widget.css` + `styles/theme.css` are compiled by Tailwind and adapted for a shadow root by `lib/embed/shadowCss.ts`: `rem` becomes `px`, `@property` defaults move to `:host`. Base styles sit on an inner root, so even `* { color: red !important }` on the host page doesn't leak in.
- `lib/embed/apiBase.ts` points requests at the assistant's server, worked out from the script's own URL.
- `lib/embed/cors.ts` opens CORS only for `/widget/*` and the four endpoints the widget calls. The Vapi webhook and the dashboard API stay same-origin.
- Build: `npm run build:widget` (part of `npm run build`) writes `public/widget/`, minified, without source maps.
