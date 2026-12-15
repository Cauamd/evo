"use client";

import { useState } from "react";
import { maskPhone, onlyDigits } from "@/lib/format";
import { enviarContato } from "./actions";

/** Formulário de contato do site público (estilo do modelo, cores da marca). */
export function ContactForm({ apelido, accent, accentText, panel, field, muted }: { apelido: string; accent: string; accentText: string; panel: string; field: string; muted: string }) {
  const [v, setV] = useState({ name: "", phone: "", message: "" });
  const [estado, setEstado] = useState<"idle" | "enviando" | "ok">("idle");
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.name.trim().length < 2 || onlyDigits(v.phone).length < 10 || !v.message.trim()) {
      setErro("Preencha nome, WhatsApp com DDD e a mensagem.");
      return;
    }
    setErro(null);
    setEstado("enviando");
    const r = await enviarContato(apelido, v);
    if (r.ok) setEstado("ok");
    else {
      setEstado("idle");
      setErro(r.error);
    }
  };

  if (estado === "ok")
    return (
      <div role="status" className="rounded-[12px] p-4 text-[15px]" style={{ background: panel }}>
        Mensagem enviada. Logo, logo a gente responde no seu WhatsApp.
      </div>
    );

  const input = "w-full min-h-11 rounded-[8px] px-3 text-[15px] outline-none focus-visible:ring-2";
  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="space-y-2 rounded-[12px] p-4" style={{ background: panel }} aria-label="Fale com a gente">
      <h2 className="text-[16px] font-semibold">Fale com a gente</h2>
      <label className="block text-[13px]" style={{ color: muted }}>
        Nome
        <input className={input} style={{ background: field }} value={v.name} maxLength={80} autoComplete="name" onChange={(e) => setV({ ...v, name: e.target.value })} />
      </label>
      <label className="block text-[13px]" style={{ color: muted }}>
        WhatsApp
        <input className={input} style={{ background: field }} type="tel" inputMode="tel" value={v.phone} autoComplete="tel" onChange={(e) => setV({ ...v, phone: maskPhone(e.target.value) })} />
      </label>
      <label className="block text-[13px]" style={{ color: muted }}>
        Mensagem
        <textarea className={`${input} py-2`} style={{ background: field }} rows={3} maxLength={600} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} />
      </label>
      {erro && (
        <p role="alert" className="text-[13px] font-medium">
          {erro}
        </p>
      )}
      <button type="submit" disabled={estado === "enviando"} className="min-h-11 w-full rounded-full px-4 text-[15px] font-medium disabled:opacity-60" style={{ background: accent, color: accentText }}>
        {estado === "enviando" ? "Enviando…" : "Enviar"}
      </button>
      <p className="text-[11px]" style={{ color: muted }}>
        Seu nome, WhatsApp e mensagem vão só para este negócio, para responder você.
      </p>
    </form>
  );
}
