"use client";

import { useEffect, useState, type RefObject } from "react";
import { isKeyboardOpen, isTextEntry } from "@/lib/chat/keyboard";

/** True while the visitor types in the panel with an on-screen keyboard open (phones only). */
export function useKeyboardOpen(panel: RefObject<HTMLElement | null>, active: boolean): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = panel.current;
    if (!el || !active) return;
    const vv = window.visualViewport;
    const height = () => vv?.height ?? window.innerHeight;
    // Read focus from the DOM each time rather than tracking events: focus events don't fire
    // when the page itself isn't focused. Inside a shadow root, document.activeElement is the host.
    const typing = () => {
      const focused = (el.getRootNode() as Document | ShadowRoot).activeElement;
      return isTextEntry(focused) && el.contains(focused);
    };
    let before = height(); // full height, kept current while nobody types
    const update = () => setOpen(isKeyboardOpen({ typing: typing(), heightBefore: before, heightNow: height() }));

    const onResize = () => {
      if (!typing()) before = height();
      update();
    };
    // After focus moves, look again once it has settled (moving between fields keeps the keyboard).
    const onFocusChange = () => requestAnimationFrame(update);

    el.addEventListener("focusin", onFocusChange);
    el.addEventListener("focusout", onFocusChange);
    (vv ?? window).addEventListener("resize", onResize);
    return () => {
      el.removeEventListener("focusin", onFocusChange);
      el.removeEventListener("focusout", onFocusChange);
      (vv ?? window).removeEventListener("resize", onResize);
      setOpen(false);
    };
  }, [panel, active]);

  return active && open;
}
