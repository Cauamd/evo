"use client";

import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { toast } from "sonner";
import { BookOpen, Crown, LifeBuoy, Mail, MessageCircle, Paperclip, Search, Timer } from "lucide-react";
import {
  EVO_CONTACT,
  evoWhatsAppLink,
  SUPPORT_ATTACHMENT_TYPES,
  SUPPORT_LIMITS,
  supportDueText,
  supportResponseHours,
  TICKET_STATUS_LABEL,
  ticketProblem,
  businessMinutesLeft,
  type SupportTicket,
} from "@evo/core";
import { useCompanyProfile, useFeature, useOpenTicket, usePlan, useReplyTicket, useResolveTicket, useSupportAttachmentLink, useSupportReplies, useSupportTickets } from "@evo/data";
import { cn, dateTimeBR } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";

const ARTICLES = [
  { id: "a1", title: "Como importar produtos por planilha", tags: "produtos excel csv importar", body: "Em Produtos, use “Importar planilha”. A Evo aceita CSV e Excel (.xlsx). Colunas: nome, categoria, custo, preço e estoque. Confira a prévia antes de confirmar." },
  { id: "a2", title: "Criar o login de um funcionário", tags: "equipe acesso senha usuario funcionario", body: "Em Equipe → Acessos, toque em “Criar acesso”. Informe o e-mail da pessoa e o perfil. Ela recebe um convite, cria a própria senha e entra pela tela de login." },
  { id: "a3", title: "Esconder lucro e custo do vendedor", tags: "permissao lucro custo vendedor caixa", body: "Os perfis Vendedor e Caixa já vêm sem “ver lucro e custo”. Para mudar, edite o acesso do funcionário e marque ou desmarque essa permissão." },
  { id: "a4", title: "Gerar uma cobrança Pix ou boleto", tags: "cobranca pix boleto cartao link", body: "Abra a venda a receber e toque em “Cobrar”, ou vá em Cobranças → Nova cobrança. Copie o Pix, a linha digitável ou o link e mande para o cliente." },
  { id: "a5", title: "Conciliar o extrato do banco", tags: "extrato ofx csv conciliacao banco", body: "Baixe o extrato em OFX no app do banco e importe em Conciliação. A Evo sugere o par de cada lançamento; é só aceitar ou criar um lançamento novo." },
  { id: "a6", title: "Fazer e restaurar backup", tags: "backup seguranca restaurar senha", body: "Em Configurações → Segurança, toque em “Fazer backup agora”. O arquivo sai criptografado com a senha que você escolher. Para conferir depois, abra o arquivo na mesma tela." },
  { id: "a7", title: "Colocar meu logo nos recibos", tags: "marca logo recibo personalizacao cor", body: "Em Perfil → Personalização, envie o logo e escolha as cores. Recibos, orçamentos e o site passam a usar a sua marca." },
  { id: "a8", title: "Como ter meu site", tags: "site dominio landing pagina", body: "Em Meu site, escolha o tipo de landing e o modelo, preencha as informações do negócio e toque em “Montar com a Evo no WhatsApp”. A gente monta a página com você, inclusive o domínio. Nos planos Completo e Deluxe a landing sai com desconto." },
];

function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function Countdown({ t }: { t: SupportTicket }) {
  const now = useNow();
  if (t.status !== "open" || !t.dueAt) return null;
  const due = new Date(t.dueAt);
  const m = businessMinutesLeft(now, due);
  return (
    <span className={cn("t-data inline-flex items-center gap-1 text-[12px]", m <= 0 ? "text-erro-ink" : m < 30 ? "text-aviso-ink" : "text-ink-soft")}>
      <Timer className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
      {m <= 0 ? "Prazo passou, já estamos vendo" : `Resposta: ${supportDueText(now, due)}`}
    </span>
  );
}

function NewTicket({ open, onClose, hours }: { open: boolean; onClose: () => void; hours: number | null }) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ subject?: string; description?: string; file?: string }>({});
  const create = useOpenTicket();
  const close = () => {
    setSubject("");
    setDescription("");
    setFile(null);
    setErrors({});
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title="Abrir chamado"
      description={hours ? `Resposta em até ${hours}h úteis (seg a sex, 9h às 18h).` : "Respondemos por ordem de chegada, em horário comercial."}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="tk-form" loading={create.isPending}>
            Enviar
          </Button>
        </>
      }
    >
      <form
        id="tk-form"
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const p = ticketProblem(subject, description);
          if (p.subject || p.description) return setErrors(p);
          create.mutate(
            {
              subject,
              description,
              attachment: file ? { name: file.name, type: file.type, body: file } : null,
            },
            {
              onSuccess: (r) => {
                toast.success(`Chamado nº ${r.number} aberto`, {
                  description: "A resposta aparece aqui e no sino.",
                });
                close();
              },
              onError: (er) => toast.error(errorText(er)),
            },
          );
        }}
      >
        <Field label="Assunto" htmlFor="tk-s" error={errors.subject}>
          <Input id="tk-s" data-autofocus maxLength={SUPPORT_LIMITS.subject[1]} value={subject} onChange={(e) => setSubject(e.target.value)} invalid={!!errors.subject} />
        </Field>
        <Field label="O que aconteceu?" htmlFor="tk-d" error={errors.description}>
          <Textarea id="tk-d" rows={4} maxLength={SUPPORT_LIMITS.description[1]} value={description} onChange={(e) => setDescription(e.target.value)} invalid={!!errors.description} />
        </Field>
        <Field label="Anexo (print da tela)" htmlFor="tk-f" optional hint="Imagem, PDF ou texto de até 5 MB." error={errors.file}>
          <label className="flex h-11 cursor-pointer items-center gap-2 rounded-ctl border border-dashed border-[var(--line-light-hover)] bg-white px-3 text-[14px] text-ink-soft">
            <Paperclip className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            <span className="truncate">{file?.name ?? "Escolher arquivo"}</span>
            <input
              id="tk-f"
              type="file"
              accept={SUPPORT_ATTACHMENT_TYPES.join(",")}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = "";
                if (f && (f.size > SUPPORT_LIMITS.attachmentBytes || !(SUPPORT_ATTACHMENT_TYPES as readonly string[]).includes(f.type))) {
                  setErrors((x) => ({ ...x, file: "Use imagem, PDF ou texto de até 5 MB." }));
                  return;
                }
                setErrors((x) => ({ ...x, file: undefined }));
                setFile(f);
              }}
            />
          </label>
        </Field>
      </form>
    </Modal>
  );
}

function TicketThread({ t }: { t: SupportTicket }) {
  const replies = useSupportReplies(t.id);
  const reply = useReplyTicket();
  const resolve = useResolveTicket();
  const link = useSupportAttachmentLink();
  const [text, setText] = useState("");
  return (
    <div className="mt-3 space-y-2">
      <p className="whitespace-pre-wrap rounded-ctl bg-white px-3 py-2 text-[14px] text-ink ring-1 ring-[var(--line-light)]">{t.description}</p>
      {t.attachmentPath && (
        <button
          type="button"
          className="t-caption inline-flex items-center gap-1 text-indigo underline-offset-2 hover:underline"
          onClick={async () => {
            try {
              window.open(await link.mutateAsync(t.attachmentPath!), "_blank", "noopener");
            } catch (e) {
              toast.error(errorText(e));
            }
          }}
        >
          <Paperclip className="h-3 w-3" aria-hidden /> Ver anexo
        </button>
      )}
      {replies.isError ? (
        <LoadError message="Não deu para carregar as respostas." onRetry={() => void replies.refetch()} />
      ) : (
        (replies.data ?? []).map((r) => (
          <p key={r.id} className={cn("whitespace-pre-wrap rounded-ctl px-3 py-2 text-[14px]", r.author === "evo" ? "bg-lav-clara text-ink" : "bg-white text-ink ring-1 ring-[var(--line-light)]")}>
            <strong>{r.author === "evo" ? "Evo" : "Você"}:</strong> {r.body}
            <span className="t-caption ml-2 text-ink-soft">{dateTimeBR(r.createdAt)}</span>
          </p>
        ))
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          reply.mutate({ ticketId: t.id, body: text }, { onSuccess: () => setText(""), onError: (er) => toast.error(errorText(er)) });
        }}
      >
        <Field label="Responder" htmlFor={`rp-${t.id}`} className="min-w-0 flex-1">
          <Input id={`rp-${t.id}`} value={text} maxLength={SUPPORT_LIMITS.reply[1]} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Button size="sm" variant="secondary" type="submit" loading={reply.isPending}>
          Enviar
        </Button>
        {t.status !== "resolved" && (
          <Button size="sm" variant="ghost" loading={resolve.isPending} onClick={() => resolve.mutate(t.id, { onError: (er) => toast.error(errorText(er)) })}>
            Já resolveu
          </Button>
        )}
      </form>
    </div>
  );
}

function HelpSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(ARTICLES[0].id);
  const art = ARTICLES.find((a) => a.id === open);
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<BookOpen className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Central de ajuda" subtitle="Respostas rápidas para as dúvidas mais comuns." />
      <Command label="Buscar na ajuda" className="mt-4" loop>
        <div className="flex h-11 items-center gap-2 rounded-ctl border border-[var(--line-light)] bg-white px-3 focus-within:border-indigo">
          <Search className="h-4 w-4 text-ink-soft" strokeWidth={1.75} aria-hidden />
          <Command.Input value={q} onValueChange={setQ} placeholder="Ex.: senha, boleto, backup…" className="h-full flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-soft/70" />
        </div>
        <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <Command.List className="max-h-[300px] overflow-y-auto">
            <Command.Empty className="py-4 text-[14px] text-ink-soft">Nada encontrado. Abra um chamado que a gente responde.</Command.Empty>
            {ARTICLES.map((a) => (
              <Command.Item key={a.id} value={`${a.title} ${a.tags}`} onSelect={() => setOpen(a.id)} className={cn("cursor-pointer rounded-[10px] px-3 py-2.5 text-[14px] text-ink data-[selected=true]:bg-lav-clara", open === a.id && "font-medium")}>
                {a.title}
              </Command.Item>
            ))}
          </Command.List>
          {art && (
            <article className="rounded-ctl bg-lav-clara/60 p-4" aria-live="polite">
              <h3 className="t-h6 text-ink">{art.title}</h3>
              <p className="mt-2 text-[14px] leading-6 text-ink-soft">{art.body}</p>
            </article>
          )}
        </div>
      </Command>
    </Card>
  );
}

export default function SupportPage() {
  const plan = usePlan();
  const priority = useFeature("suporte-prioritario");
  const whats = useFeature("suporte-whatsapp");
  const email = useFeature("suporte-email");
  const hours = supportResponseHours(plan);
  const profile = useCompanyProfile();
  const tickets = useSupportTickets();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  if (tickets.isLoading) return <PageSkeleton />;
  const list = tickets.data ?? [];
  const waMsg = `Oi, Evo! Sou da ${profile.data?.name ?? "minha empresa"}${priority ? " (Deluxe, suporte prioritário)" : ""}. Preciso de ajuda com: `;
  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Ajuda</SectionTag>}
        first="Suporte."
        second="A gente resolve junto com você."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {priority && (
              <Badge tone="indigo" className="gap-1">
                <Crown className="h-3.5 w-3.5" aria-hidden /> Suporte prioritário
              </Badge>
            )}
            <Button variant="secondary" icon={<LifeBuoy className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setCreating(true)}>
              Abrir chamado
            </Button>
          </div>
        }
      />

      {priority ? (
        <Card className="flex flex-wrap items-center gap-4 border-indigo/30 bg-[linear-gradient(160deg,#0A0B1E_0%,#12143A_100%)] p-5 text-lav-clara sm:p-6">
          <div className="min-w-0 flex-1">
            <p className="t-h5">WhatsApp prioritário</p>
            <p className="text-[14px] text-lav-suave">Fila na frente, resposta em até 2h úteis. {EVO_CONTACT.whatsappLabel}</p>
          </div>
          <Button variant="primary" size="lg" href={evoWhatsAppLink(waMsg)} external icon={<MessageCircle className="h-5 w-5" strokeWidth={1.75} />}>
            Chamar agora
          </Button>
        </Card>
      ) : (
        <Callout
          tone="info"
          title={hours ? `Seu plano tem resposta em até ${hours}h úteis.` : "Seu plano tem atendimento por ordem de chegada."}
          action={
            <Button size="sm" variant="secondary" href="/planos">
              Quero resposta em 2h
            </Button>
          }
        >
          {whats ? (
            <a className="underline" href={evoWhatsAppLink(waMsg)} target="_blank" rel="noreferrer">
              Chamar no WhatsApp
            </a>
          ) : email ? (
            <a className="inline-flex items-center gap-1 underline" href={`mailto:${EVO_CONTACT.email}`}>
              <Mail className="h-4 w-4" aria-hidden /> {EVO_CONTACT.email}
            </a>
          ) : (
            "Abra um chamado aqui. No Deluxe, a resposta vem em até 2h úteis."
          )}
        </Callout>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card className="p-5 sm:p-6">
        <CardHeader title="Meus chamados" subtitle={`${list.filter((t) => t.status === "open").length} aguardando o Evo`} />
        {tickets.isError ? (
          <div className="mt-4">
            <LoadError message={errorText(tickets.error)} onRetry={() => void tickets.refetch()} />
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            title="Nenhum chamado"
            description="Quando precisar, abra um chamado. A resposta aparece aqui e no sino."
            action={
              <Button variant="primary" onClick={() => setCreating(true)}>
                Abrir chamado
              </Button>
            }
          />
        ) : (
          <ul className="mt-3 divide-y divide-[var(--line-light)]">
            {list.map((t) => (
              <li key={t.id} className="py-3">
                <button type="button" className="flex w-full flex-wrap items-center gap-2 text-left" aria-expanded={openId === t.id} onClick={() => setOpenId(openId === t.id ? null : t.id)}>
                  <span className="t-data text-[13px] text-ink-soft">nº {t.number}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{t.subject}</span>
                  <Badge tone={t.status === "resolved" ? "sucesso" : t.status === "answered" ? "info" : "aviso"}>{TICKET_STATUS_LABEL[t.status]}</Badge>
                </button>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <span className="t-caption text-ink-soft">{dateTimeBR(t.createdAt)}</span>
                  <Countdown t={t} />
                </div>
                {openId === t.id && <TicketThread t={t} />}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <HelpSearch />
      </div>
      <NewTicket open={creating} onClose={() => setCreating(false)} hours={hours} />
    </div>
  );
}
