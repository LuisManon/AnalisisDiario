"use client";

import { useEffect } from "react";
import { dominicanClock } from "../lib/draw-schedule";

export function PwaRuntime() {
  useEffect(() => {
    let timer: number;
    const sync = () => {
      window.clearTimeout(timer);
      const now = new Date();
      const { minutes } = dominicanClock(now);
      const night = minutes >= 19 * 60 || minutes < 7 * 60;
      document.documentElement.dataset.theme = night ? "night" : "day";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", night ? "#0c1423" : "#243650");
      const next = minutes < 420 ? 420 : minutes < 1140 ? 1140 : 1860;
      timer = window.setTimeout(sync, (next - minutes) * 60000 - now.getSeconds() * 1000 - now.getMilliseconds());
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Installation remains available when offline support is unavailable.
      });
    }
    const viewport = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const editing = document.activeElement?.matches("input, textarea, select, [contenteditable=true]");
        const keyboard = Boolean(editing && viewport && window.innerHeight - viewport.height > 120 && viewport.scale === 1);
        root.classList.toggle("keyboardOpen", keyboard);
        if (keyboard && viewport) {
          root.style.setProperty("--app-viewport-height", `${viewport.height}px`);
          document.activeElement?.scrollIntoView({ block: "nearest" });
        } else {
          root.style.removeProperty("--app-viewport-height");
        }
      });
    };
    viewport?.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      root.classList.remove("keyboardOpen");
      root.style.removeProperty("--app-viewport-height");
    };
  }, []);
  return null;
}
