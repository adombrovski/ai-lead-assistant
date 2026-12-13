"use client";

import { useEffect, useState, type RefObject } from "react";
import { fullHeight, isKeyboardOpen, isTextEntry } from "@/lib/chat/keyboard";

export type KeyboardState = { open: boolean; visibleHeight: number; visibleTop: number };
const CLOSED: KeyboardState = { open: false, visibleHeight: 0, visibleTop: 0 };

/**
 * Whether the visitor types in the panel with an on-screen keyboard open (phones only), and the
 * area still visible above it.
 */
export function useKeyboardOpen(panel: RefObject<HTMLElement | null>, active: boolean): KeyboardState {
  const [state, setState] = useState<KeyboardState>(CLOSED);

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
    const width = () => vv?.width ?? window.innerWidth;
    let before = height(); // height with no keyboard (see fullHeight)
    let beforeWidth = width();
    const update = () => {
      const open = isKeyboardOpen({ typing: typing(), heightBefore: before, heightNow: height() });
      setState(open ? { open, visibleHeight: height(), visibleTop: vv?.offsetTop ?? 0 } : CLOSED);
    };

    const onResize = () => {
      before = fullHeight({ known: before, knownWidth: beforeWidth, height: height(), width: width() });
      beforeWidth = width();
      update();
    };
    // After focus moves, look again once it has settled (moving between fields keeps the keyboard).
    const onFocusChange = () => requestAnimationFrame(update);

    el.addEventListener("focusin", onFocusChange);
    el.addEventListener("focusout", onFocusChange);
    (vv ?? window).addEventListener("resize", onResize);
    vv?.addEventListener("scroll", update); // iPhone scrolls the page under the keyboard
    return () => {
      el.removeEventListener("focusin", onFocusChange);
      el.removeEventListener("focusout", onFocusChange);
      (vv ?? window).removeEventListener("resize", onResize);
      vv?.removeEventListener("scroll", update);
      setState(CLOSED);
    };
  }, [panel, active]);

  return active ? state : CLOSED;
}
