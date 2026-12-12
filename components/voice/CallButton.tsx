"use client";

// Placeholder until the Vapi integration (Task 9) lands.
export function CallButton({ compact = false }: { compact?: boolean }) {
  return (
    <button type="button" disabled className={compact ? "text-sm opacity-50" : "opacity-50"}>
      Call the assistant
    </button>
  );
}
