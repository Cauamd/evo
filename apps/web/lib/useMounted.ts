"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** false no servidor e durante a hidratação; true depois. Evita diferença de HTML em portais. */
export function useMounted() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
