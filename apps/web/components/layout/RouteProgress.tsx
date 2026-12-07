"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

/** Barra fina no topo durante a navegação (lavanda decorativa) */
export function RouteProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const last = useRef(pathname);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      setState("loading");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    setState("done");
    const t = setTimeout(() => setState("idle"), 380);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <AnimatePresence>
      {state !== "idle" && (
        <motion.div
          key="bar"
          className="fixed inset-x-0 top-0 z-[100] h-[2px] origin-left bg-lav-deco"
          style={{ boxShadow: "0 0 8px rgba(168,163,227,.6)" }}
          initial={{ scaleX: 0, opacity: 1 }}
          animate={state === "loading" ? { scaleX: 0.7, transition: { duration: 2.4, ease: [0.1, 0.8, 0.2, 1] } } : { scaleX: 1, transition: { duration: 0.2 } }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          aria-hidden
        />
      )}
    </AnimatePresence>
  );
}
