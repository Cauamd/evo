import { z } from "zod";
import { onlyDigits } from "./format";

export function isValidCPF(value: string) {
  const c = onlyDigits(value);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
}

export function isValidCNPJ(value: string) {
  const c = onlyDigits(value);
  if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = w.reduce((s, wi, i) => s + Number(c[i]) * wi, 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
}

/** Gera dígitos verificadores (usado no seed para ter CPFs/CNPJs válidos) */
export function completeCPF(base9: string) {
  const d = base9.split("").map(Number);
  const dv = (arr: number[]) => {
    const sum = arr.reduce((s, n, i) => s + n * (arr.length + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  d.push(dv(d));
  d.push(dv(d));
  return d.join("");
}
export function completeCNPJ(base12: string) {
  const d = base12.split("").map(Number);
  const dv = (arr: number[]) => {
    const w = arr.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = arr.reduce((s, n, i) => s + n * w[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  d.push(dv(d));
  d.push(dv(d));
  return d.join("");
}

const phoneRule = z
  .string()
  .refine((v) => onlyDigits(v).length >= 10, "Digite o telefone com DDD, ex.: (14) 99112-1573");

export const loginSchema = z.object({
  email: z.string().min(1, "Digite seu e-mail").email("Esse e-mail parece incompleto. Confira o @ e o domínio"),
  password: z.string().min(6, "A senha tem pelo menos 6 caracteres"),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  name: z.string().min(3, "Digite seu nome completo"),
  business: z.string().min(2, "Digite o nome do seu negócio"),
  email: z.string().min(1, "Digite seu e-mail").email("Esse e-mail parece incompleto. Confira o @ e o domínio"),
  phone: phoneRule,
  password: z.string().min(8, "Use pelo menos 8 caracteres"),
  terms: z.boolean().refine((v) => v, "Aceite os termos para criar a conta"),
});
export type SignupValues = z.infer<typeof signupSchema>;

export function passwordStrength(p: string) {
  let s = 0;
  if (p.length >= 8) s++;
  if (p.length >= 12) s++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  const level = Math.min(4, s);
  const labels = ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"];
  return { level, label: labels[level] };
}

export const customerSchema = z
  .object({
    name: z.string().min(2, "Digite o nome do cliente"),
    phone: z.string().refine((v) => !v || onlyDigits(v).length >= 10, "Telefone com DDD, ex.: (14) 99112-1573"),
    email: z.string().refine((v) => !v || z.string().email().safeParse(v).success, "Esse e-mail parece incompleto"),
    cpf: z.string().refine((v) => !v || isValidCPF(v), "CPF inválido. Confira os números"),
    cnpj: z.string().refine((v) => !v || isValidCNPJ(v), "CNPJ inválido. Confira os números"),
    cep: z.string().refine((v) => !v || onlyDigits(v).length === 8, "O CEP tem 8 números"),
    street: z.string(),
    number: z.string(),
    district: z.string(),
    city: z.string(),
    stage: z.enum(["conversando", "andamento", "finalizado"]),
  });
export type CustomerValues = z.infer<typeof customerSchema>;

export const productSchema = z.object({
  name: z.string().min(2, "Digite o nome do produto"),
  category: z.string().min(1, "Escolha uma categoria"),
  cost: z.number({ message: "Digite o preço de compra" }).positive("O preço de compra precisa ser maior que zero"),
  price: z.number({ message: "Digite o preço de venda" }).positive("O preço de venda precisa ser maior que zero"),
  stock: z.number({ message: "Digite a quantidade" }).int("Use um número inteiro").min(0, "O estoque não pode ser negativo"),
});
export type ProductValues = z.infer<typeof productSchema>;
