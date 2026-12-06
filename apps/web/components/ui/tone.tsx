"use client";

import { createContext, useContext } from "react";

/** "light" = painel Lavanda Clara; "dark" = casca e telas de acesso */
export type Tone = "light" | "dark";
const ToneContext = createContext<Tone>("light");
export const ToneProvider = ToneContext.Provider;
export const useTone = () => useContext(ToneContext);
