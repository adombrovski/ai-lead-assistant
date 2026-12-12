// Tool definitions shared by the Vapi assistant (scripts/vapi-setup.ts) and the webhook.
export const VAPI_TOOLS = [
  {
    type: "function",
    function: {
      name: "search_knowledge",
      description: "Look up Northwind Dental clinic information (services, prices, hours, address, insurance, policies).",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "What the caller wants to know" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "save_lead",
      description:
        "Save the caller's appointment or callback request. Call only after the caller gave name, contact and service and said yes to storing their details.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          contact: { type: "string", description: "Phone number or email, as confirmed with the caller" },
          service: { type: "string" },
          urgency: { type: "string", enum: ["emergency", "soon", "flexible"] },
          preferred_time: { type: "string" },
          summary: { type: "string", description: "One sentence summarising the request" },
          consent: { type: "boolean", description: "True only if the caller clearly agreed to storing their details" },
        },
        required: ["name", "contact", "service", "consent"],
      },
    },
  },
] as const;
