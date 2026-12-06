"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMounted } from "@/lib/useMounted";
import { motion, useReducedMotion } from "framer-motion";
import { create } from "zustand";

/** Confete discreto, nas cores da marca (sem coral). Dispare com confetti(x, y). */
interface ConfettiState {
  bursts: { id: number; x: number; y: number }[];
  fire: (x?: number, y?: number) => void;
  done: (id: number) => void;
}
export const useConfetti = create<ConfettiState>()((set) => ({
  bursts: [],
  fire: (x, y) =>
    set((s) => ({
      bursts: [...s.bursts, { id: Date.now() + Math.random(), x: x ?? window.innerWidth / 2, y: y ?? window.innerHeight / 3 }],
    })),
  done: (id) => set((s) => ({ bursts: s.bursts.filter((b) => b.id !== id) })),
}));
export const confetti = (x?: number, y?: number) => useConfetti.getState().fire(x, y);

const COLORS = ["#5F63F2", "#A8A3E3", "#C6C9E7", "#5FD3A0", "#8FA8FF", "#EAEDFE"];

function Burst({ id, x, y }: { id: number; x: number; y: number }) {
  const done = useConfetti((s) => s.done);
  const [pieces] = useState(() =>
    Array.from({ length: 26 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.4;
      const dist = 60 + Math.random() * 90;
      return {
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 40,
        rot: Math.random() * 360,
        color: COLORS[i % COLORS.length],
        w: 5 + Math.random() * 4,
        h: 8 + Math.random() * 6,
      };
    }),
  );
  useEffect(() => {
    const t = setTimeout(() => done(id), 1300);
    return () => clearTimeout(t);
  }, [id, done]);
  return (
    <>
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-[2px]"
          style={{ left: x, top: y, width: p.w, height: p.h, background: p.color }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: p.dx, y: [0, p.dy, p.dy + 120], opacity: [1, 1, 0], rotate: p.rot, scale: 1 }}
          transition={{ duration: 1.2, ease: "easeOut", times: [0, 0.45, 1] }}
        />
      ))}
    </>
  );
}

export function ConfettiLayer() {
  const mounted = useMounted();
  const bursts = useConfetti((s) => s.bursts);
  const reduce = useReducedMotion();
  if (!mounted || reduce) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[150] overflow-hidden" aria-hidden>
      {bursts.map((b) => (
        <Burst key={b.id} {...b} />
      ))}
    </div>,
    document.body,
  );
}
