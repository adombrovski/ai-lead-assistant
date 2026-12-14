/**
 * CORS for the embeddable widget, applied in next.config.ts. Any site may load
 * the widget and call the five endpoints it uses; abuse is bounded by the
 * existing per-IP rate limits and daily caps, and no cookies are involved.
 * The Vapi webhook and the dashboard API stay same-origin.
 */
const WIDGET_API = [
  "/api/chat",
  "/api/delete",
  "/api/request",
  "/api/voice/start",
  "/api/voice/confirm",
];

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

export function widgetCorsHeaders(): HeaderRule[] {
  return [
    // ES modules from another origin load only with CORS.
    {
      source: "/widget/:path*",
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
    },
    ...WIDGET_API.map((source) => ({
      source,
      headers: [
        { key: "Access-Control-Allow-Origin", value: "*" },
        { key: "Access-Control-Allow-Methods", value: "POST, OPTIONS" },
        { key: "Access-Control-Allow-Headers", value: "Content-Type" },
        { key: "Access-Control-Max-Age", value: "86400" },
      ],
    })),
  ];
}
