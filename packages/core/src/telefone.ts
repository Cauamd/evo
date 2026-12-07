/** Telefone brasileiro para login por código. */

/** "(11) 99999-0001" ou "11999990001" -> "5511999990001". null se não for celular válido. */
export function telefoneE164(texto: string): string | null {
  let d = texto.replace(/\D/g, '');
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2);
  if (d.length !== 11 && d.length !== 10) return null;
  return `55${d}`;
}

/** Máscara enquanto digita: "(11) 99999-0001". */
export function mascararTelefone(texto: string): string {
  const d = texto.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
