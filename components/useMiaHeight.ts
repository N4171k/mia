"use client";

import { useEffect, useRef } from "react";

export function useMiaHeight() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.parent === window) return;

    let frame = 0;
    const report = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const height = Math.ceil(el.scrollHeight + 12);
        window.parent.postMessage({ type: "mia-resize", height }, "*");
      });
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);

    window.parent.postMessage({ type: "mia-ready" }, "*");

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
