/**
 * Embeddable Northwind assistant. A host page adds the snippet from
 * public/embed-demo.html; this script mounts the same widget the clinic site
 * uses inside a shadow root, so neither page's CSS reaches the other.
 */
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import css from "virtual:widget-css";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { setApiBase } from "@/lib/embed/apiBase";
import { emitWidgetEvent, installQueue } from "@/lib/embed/commands";
import {
  CLOSE_CHAT_EVENT,
  OPEN_CHAT_EVENT,
  SEND_TEXT_EVENT,
} from "@/lib/session";
import { START_CALL_EVENT } from "@/components/voice/useVoiceCall";

const QUEUE = "nw";
const FONTS =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400..700&family=Instrument+Sans:wght@400..700&display=swap";

// The widget is an ES module: its own URL says which server it came from.
const ORIGIN = new URL(import.meta.url).origin;

// @font-face is ignored inside a shadow root, so the fonts are loaded on the page.
function loadFonts() {
  if (document.querySelector(`link[href="${FONTS}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = FONTS;
  document.head.appendChild(link);
}

/** Runs after the widget's own effects (siblings run in order), so its listeners exist. */
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

function mount() {
  if (document.getElementById("northwind-widget")) return;
  setApiBase(ORIGIN);
  loadFonts();

  const host = document.createElement("div");
  host.id = "northwind-widget";
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = css;
  const root = document.createElement("div");
  root.setAttribute("data-nw-root", "");
  shadow.append(style, root);
  document.body.appendChild(host);

  const fire = (name: string, detail?: unknown) =>
    window.dispatchEvent(new CustomEvent(name, { detail }));
  const ready = () => {
    installQueue(window as unknown as Record<string, unknown>, QUEUE, {
      init: (options) => options?.open && fire(OPEN_CHAT_EVENT),
      open: () => fire(OPEN_CHAT_EVENT),
      close: () => fire(CLOSE_CHAT_EVENT),
      call: () => fire(START_CALL_EVENT),
      send: (text) => fire(SEND_TEXT_EVENT, text),
    });
    emitWidgetEvent(window, "ready");
  };

  createRoot(root).render(
    <>
      <ChatWidget />
      <Ready onReady={ready} />
    </>,
  );
}

if (document.readyState === "loading")
  document.addEventListener("DOMContentLoaded", mount);
else mount();
