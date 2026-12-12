"use client";

const KEY = "nw_session_id";

/** Anonymous per-browser id linking a visitor to their own leads. */
export function getSessionId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

export const OPEN_CHAT_EVENT = "nw:open-chat";
export function openChat() {
  window.dispatchEvent(new Event(OPEN_CHAT_EVENT));
}

/** The embed script's nw("close") and nw("send", text) reach the widget through these. */
export const CLOSE_CHAT_EVENT = "nw:close-chat";
export const SEND_TEXT_EVENT = "nw:send-text";
