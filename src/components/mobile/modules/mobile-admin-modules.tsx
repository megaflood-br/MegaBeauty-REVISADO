"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Copy,
  FileText,
  FolderOpen,
  Headphones,
  Send,
  Truck,
  UserPlus,
} from "lucide-react";
import type { MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { formatBRL } from "@/lib/money";
import { upsertProfessional } from "@/app/actions/team";
import { createAnamnesisInvite } from "@/app/actions/anamnesis";
import { createSupportTicket, sendSupportMessage } from "@/app/actions/support";
import { saveCashbackSettings, saveSettings } from "@/app/actions/settings";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";
import { formatWorkDaysSummary } from "@/lib/work-days";

/* ============================================================================
 * 10. EQUIPE NATIVO
 * ========================================================================== */
export type MobileTeamPayload = {
  canEdit: boolean;
  professionals: {
    id: string;
    name: string;
    nickname: string | null;
    specialty: string | null;
    phone: string | null;
    color: string;
    workStart: string;
    workEnd: string;
    workDays?: string;
    commissionPct: number;
    active: boolean;
    onlineBooking: boolean;
  }[];
};

export function MobileTeamModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileTeamPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [openNew, setOpenNew] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [commissionPct, setCommissionPct] = useState("40");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("phone", phone);
      fd.set("specialty", specialty);
      fd.set("commissionPct", commissionPct);
      const res = await upsertProfessional(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Profissional cadastrada!");
      setOpenNew(false);
      setName("");
      setPhone("");
      setSpecialty("");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {payload.canEdit ? (
        <button
          type="button"
          onClick={() => setOpenNew(true)}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
        >
          <UserPlus size={18} />
          Nova profissional
        </button>
      ) : null}

      <div className="space-y-2.5">
        {payload.professionals.map((p) => (
          <div
            key={p.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 shadow-xs"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xs font-bold text-white"
                style={{ backgroundColor: p.color || "#b45309" }}
              >
                {(p.nickname || p.name).slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{p.name}</p>
                <p className="truncate text-xs text-ink-soft">
                  {p.specialty || "Equipe"} · {formatWorkDaysSummary(p.workDays)} · {p.workStart}–{p.workEnd}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <span className="rounded-lg bg-gold-soft/80 px-2 py-0.5 text-xs font-bold text-wine-deep">
                {p.commissionPct}%
              </span>
              <p className="mt-0.5 text-[10px] text-ink-soft">{p.active ? "Ativa" : "Inativa"}</p>
            </div>
          </div>
        ))}
      </div>

      <MobileBottomSheet open={openNew} onClose={() => setOpenNew(false)} title="Nova profissional">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Celular *</label>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(11) 99999-9999"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Especialidade</label>
              <input
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Ex.: Cabeleireira"
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-soft">Comissão (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Salvando..." : "Salvar profissional"}
          </button>
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 11. ANAMNESE NATIVO
 * ========================================================================== */
export type MobileAnamnesisPayload = {
  canCreate: boolean;
  forms: { id: string; name: string; area: string; description: string }[];
  records: {
    id: string;
    clientName: string;
    formName: string;
    area: string;
    status: string;
    signedName: string | null;
    occurredAt: string;
  }[];
};

export function MobileAnamnesisModule({
  payload,
  bootstrap,
  onReload,
  onToast,
}: {
  payload: MobileAnamnesisPayload;
  bootstrap: MobileBootstrapPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [openInvite, setOpenInvite] = useState(false);
  const [clientId, setClientId] = useState(bootstrap.clients[0]?.id ?? "");
  const [formId, setFormId] = useState(payload.forms[0]?.id ?? "");
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("clientId", clientId);
      fd.set("formId", formId);
      const res = await createAnamnesisInvite(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      if (res && "url" in res && res.url) {
        setInviteUrl(res.url);
        onToast("Link de anamnese gerado!");
        await onReload();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {payload.canCreate ? (
        <button
          type="button"
          onClick={() => {
            setInviteUrl(null);
            setOpenInvite(true);
          }}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
        >
          <ClipboardList size={18} />
          Gerar link de anamnese para cliente
        </button>
      ) : null}

      <div className="space-y-2.5">
        {payload.records.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
            Nenhuma ficha preenchida ainda.
          </div>
        ) : (
          payload.records.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 shadow-xs"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{rec.clientName}</p>
                <p className="truncate text-xs text-ink-soft">
                  {rec.formName} · {new Date(rec.occurredAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  rec.status === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {rec.status === "COMPLETED" ? "Assinada" : "Pendente"}
              </span>
            </div>
          ))
        )}
      </div>

      <MobileBottomSheet
        open={openInvite}
        onClose={() => setOpenInvite(false)}
        title="Link de anamnese"
      >
        <form onSubmit={(e) => void handleInvite(e)} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Cliente</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {bootstrap.clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Modelo de ficha</label>
            <select
              value={formId}
              onChange={(e) => setFormId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            >
              {payload.forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {saving ? "Gerando link..." : "Gerar link"}
          </button>

          {inviteUrl ? (
            <div className="rounded-2xl bg-sand p-3.5">
              <p className="break-all text-xs font-medium text-ink">{inviteUrl}</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(inviteUrl);
                  onToast("Link copiado!");
                }}
                className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand-secondary,#0f172a)] text-xs font-bold text-white"
              >
                <Copy size={14} />
                Copiar link
              </button>
            </div>
          ) : null}
        </form>
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 12. NOTAS FISCAIS NATIVO
 * ========================================================================== */
export type MobileInvoicesPayload = {
  invoices: {
    id: string;
    kind: string;
    status: string;
    number: number | null;
    amountCents: number;
    clientName: string;
    issuedAt: string;
    errorMessage: string | null;
  }[];
};

export function MobileInvoicesModule({ payload }: { payload: MobileInvoicesPayload }) {
  return (
    <div className="space-y-2.5 pb-6">
      {payload.invoices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-8 text-center">
          <FileText size={26} className="mx-auto text-ink-soft" />
          <p className="mt-2 text-sm font-bold text-ink">Nenhuma nota fiscal emitida</p>
          <p className="mt-1 text-xs text-ink-soft">
            As NFS-e e NFC-e emitidas ao fechar comandas aparecem aqui.
          </p>
        </div>
      ) : (
        payload.invoices.map((inv) => (
          <div
            key={inv.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 shadow-xs"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-gold-soft/80 px-2 py-0.5 text-[11px] font-bold text-wine-deep">
                  {inv.kind} {inv.number ? `#${inv.number}` : ""}
                </span>
                <span className="truncate text-sm font-bold text-ink">{inv.clientName}</span>
              </div>
              <p className="mt-1 text-xs text-ink-soft">
                {new Date(inv.issuedAt).toLocaleDateString("pt-BR")}
                {inv.errorMessage ? ` · ${inv.errorMessage}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold tabular-nums text-ink">{formatBRL(inv.amountCents)}</p>
              <span className="text-[10px] font-bold uppercase text-ink-soft">{inv.status}</span>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ============================================================================
 * 13. FORNECEDORES NATIVO
 * ========================================================================== */
export type MobileSuppliersPayload = {
  orders: {
    id: string;
    supplierName: string;
    status: string;
    totalCents: number;
    fulfillment: string;
    pickupCode: string | null;
    createdAt: string;
    itemsCount: number;
  }[];
};

export function MobileSuppliersModule({ payload }: { payload: MobileSuppliersPayload }) {
  return (
    <div className="space-y-2.5 pb-6">
      {payload.orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-8 text-center">
          <Truck size={26} className="mx-auto text-ink-soft" />
          <p className="mt-2 text-sm font-bold text-ink">Nenhum pedido de fornecedor</p>
          <p className="mt-1 text-xs text-ink-soft">Seus pedidos de reposição aparecem aqui.</p>
        </div>
      ) : (
        payload.orders.map((ord) => (
          <div
            key={ord.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 shadow-xs"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{ord.supplierName}</p>
              <p className="mt-0.5 text-xs text-ink-soft">
                {ord.itemsCount} item(ns) · {new Date(ord.createdAt).toLocaleDateString("pt-BR")}
              </p>
              {ord.pickupCode ? (
                <p className="mt-1 text-[11px] font-bold text-wine">Retirada: {ord.pickupCode}</p>
              ) : null}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-bold tabular-nums text-ink">{formatBRL(ord.totalCents)}</p>
              <span className="text-[10px] font-bold uppercase text-ink-soft">{ord.status}</span>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ============================================================================
 * 14. DOCUMENTAÇÃO & POPS NATIVO
 * ========================================================================== */
export type MobileDocsPayload = {
  pops: {
    id: string;
    title: string;
    slug: string;
    responsible: string;
    frequency: string;
    products: string;
    notes: string;
  }[];
  documents: {
    id: string;
    title: string;
    kind: string;
    issuer: string;
    expiresAt: string | null;
    fileName: string;
  }[];
};

export function MobileDocsModule({ payload }: { payload: MobileDocsPayload }) {
  const [tab, setTab] = useState<"POPS" | "DOCS">("POPS");
  const [selectedPop, setSelectedPop] = useState<MobileDocsPayload["pops"][number] | null>(null);

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-2 rounded-2xl border border-line bg-paper p-1">
        <button
          type="button"
          onClick={() => setTab("POPS")}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            tab === "POPS" ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
          }`}
        >
          POPs ({payload.pops.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("DOCS")}
          className={`min-h-[40px] rounded-xl text-xs font-bold ${
            tab === "DOCS" ? "bg-[var(--brand-secondary,#0f172a)] text-white" : "text-ink-soft"
          }`}
        >
          Documentos ({payload.documents.length})
        </button>
      </div>

      {tab === "POPS" ? (
        <div className="space-y-2">
          {payload.pops.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
              Nenhum POP cadastrado.
            </div>
          ) : (
            payload.pops.map((pop) => (
              <button
                key={pop.id}
                type="button"
                onClick={() => setSelectedPop(pop)}
                className="flex min-h-[68px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 text-left shadow-xs"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{pop.title}</p>
                  <p className="truncate text-xs text-ink-soft">
                    {[pop.responsible, pop.frequency].filter(Boolean).join(" · ") || "Procedimento padrão"}
                  </p>
                </div>
                <FolderOpen size={17} className="shrink-0 text-wine" />
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {payload.documents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
              Nenhum documento cadastrado.
            </div>
          ) : (
            payload.documents.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-line bg-paper p-4 shadow-xs"
              >
                <p className="text-sm font-bold text-ink">{doc.title}</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {doc.kind} {doc.issuer ? `· ${doc.issuer}` : ""}
                </p>
                {doc.expiresAt ? (
                  <p className="mt-1 text-[11px] font-semibold text-wine">
                    Vence em {new Date(doc.expiresAt).toLocaleDateString("pt-BR")}
                  </p>
                ) : null}
              </div>
            ))
          )}
        </div>
      )}

      <MobileBottomSheet
        open={Boolean(selectedPop)}
        onClose={() => setSelectedPop(null)}
        title={selectedPop?.title ?? "POP"}
      >
        {selectedPop ? (
          <div className="space-y-3 text-sm text-ink">
            {selectedPop.responsible ? (
              <div className="rounded-xl bg-sand p-3">
                <strong className="block text-xs text-ink-soft">Responsável</strong>
                {selectedPop.responsible}
              </div>
            ) : null}
            {selectedPop.frequency ? (
              <div className="rounded-xl bg-sand p-3">
                <strong className="block text-xs text-ink-soft">Frequência</strong>
                {selectedPop.frequency}
              </div>
            ) : null}
            {selectedPop.products ? (
              <div className="rounded-xl bg-sand p-3">
                <strong className="block text-xs text-ink-soft">Produtos utilizados</strong>
                {selectedPop.products}
              </div>
            ) : null}
            {selectedPop.notes ? (
              <div className="rounded-xl bg-sand p-3 whitespace-pre-wrap">
                <strong className="block text-xs text-ink-soft">Instruções</strong>
                {selectedPop.notes}
              </div>
            ) : null}
          </div>
        ) : null}
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 15. SUPORTE NATIVO
 * ========================================================================== */
export type MobileSupportPayload = {
  tickets: {
    id: string;
    number: number;
    subject: string;
    category: string;
    priority: string;
    status: string;
    unreadSalon: number;
    lastMessageAt: string;
    messages: { id: string; side: string; body: string; createdAt: string }[];
  }[];
};

export function MobileSupportModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileSupportPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [newOpen, setNewOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [activeTicket, setActiveTicket] = useState<MobileSupportPayload["tickets"][number] | null>(
    null,
  );
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const fd = new FormData();
      fd.set("subject", subject);
      fd.set("body", body);
      fd.set("category", "ajuda");
      fd.set("priority", "NORMAL");
      const res = await createSupportTicket(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      onToast("Chamado aberto com sucesso!");
      setNewOpen(false);
      setSubject("");
      setBody("");
      await onReload();
    } finally {
      setSending(false);
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTicket || !reply.trim()) return;
    setSending(true);
    try {
      const fd = new FormData();
      fd.set("ticketId", activeTicket.id);
      fd.set("body", reply);
      const res = await sendSupportMessage(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      setReply("");
      setActiveTicket(null);
      onToast("Mensagem enviada ao suporte!");
      await onReload();
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <button
        type="button"
        onClick={() => setNewOpen(true)}
        className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
      >
        <Headphones size={18} />
        Abrir chamado de suporte
      </button>

      <div className="space-y-2.5">
        {payload.tickets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper p-6 text-center text-xs text-ink-soft">
            Nenhum chamado aberto.
          </div>
        ) : (
          payload.tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTicket(t)}
              className="flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4 text-left shadow-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-gold-soft/80 px-2 py-0.5 text-[11px] font-bold text-wine-deep">
                    #{t.number}
                  </span>
                  <span className="truncate text-sm font-bold text-ink">{t.subject}</span>
                </div>
                <p className="mt-1 truncate text-xs text-ink-soft">
                  {t.messages[t.messages.length - 1]?.body || "Sem mensagens"}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-bold text-ink">
                {t.status}
              </span>
            </button>
          ))
        )}
      </div>

      <MobileBottomSheet open={newOpen} onClose={() => setNewOpen(false)} title="Novo chamado">
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Assunto *"
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
          <textarea
            required
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Descreva como podemos ajudar..."
            className="w-full rounded-2xl border border-line bg-paper p-3.5 text-sm text-ink"
          />
          <button
            type="submit"
            disabled={sending}
            className="h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white"
          >
            {sending ? "Enviando..." : "Abrir chamado"}
          </button>
        </form>
      </MobileBottomSheet>

      <MobileBottomSheet
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={activeTicket ? `#${activeTicket.number} · ${activeTicket.subject}` : "Chamado"}
      >
        {activeTicket ? (
          <div className="space-y-3">
            <div className="max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-cream p-3">
              {activeTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-2xl px-3.5 py-2 text-xs ${
                    m.side === "SALON"
                      ? "ml-6 bg-wine text-white"
                      : "mr-6 border border-line bg-paper text-ink"
                  }`}
                >
                  {m.body}
                </div>
              ))}
            </div>
            <form onSubmit={(e) => void handleReply(e)} className="flex gap-2">
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Escrever resposta..."
                className="h-12 flex-1 rounded-full border border-line bg-paper px-4 text-sm text-ink"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-wine text-white"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        ) : null}
      </MobileBottomSheet>
    </div>
  );
}

/* ============================================================================
 * 16. CONFIGURAÇÕES NATIVO
 * ========================================================================== */
export type MobileSettingsPayload = {
  canEdit: boolean;
  settings: {
    name: string;
    tradeName: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    openTime: string;
    closeTime: string;
    reminderHours: number;
    cashbackEnabled: boolean;
    cashbackEarnPct: number;
    cashbackMaxRedeemPct: number;
    cashbackExpireDays: number;
  };
};

export function MobileSettingsModule({
  payload,
  onReload,
  onToast,
}: {
  payload: MobileSettingsPayload;
  onReload: () => Promise<void>;
  onToast: (msg: string) => void;
}) {
  const [tradeName, setTradeName] = useState(payload.settings.tradeName || payload.settings.name);
  const [phone, setPhone] = useState(payload.settings.phone);
  const [address, setAddress] = useState(payload.settings.address);
  const [city, setCity] = useState(payload.settings.city);
  const [openTime, setOpenTime] = useState(payload.settings.openTime);
  const [closeTime, setCloseTime] = useState(payload.settings.closeTime);
  const [cashbackEnabled, setCashbackEnabled] = useState(payload.settings.cashbackEnabled);
  const [cashbackEarnPct, setCashbackEarnPct] = useState(String(payload.settings.cashbackEarnPct));
  const [saving, setSaving] = useState(false);

  async function handleSaveSalon(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", payload.settings.name);
      fd.set("tradeName", tradeName);
      fd.set("phone", phone);
      fd.set("email", payload.settings.email);
      fd.set("address", address);
      fd.set("city", city);
      fd.set("openTime", openTime);
      fd.set("closeTime", closeTime);
      fd.set("reminderHours", String(payload.settings.reminderHours));
      const res = await saveSettings(fd);
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }

      const cb = new FormData();
      if (cashbackEnabled) cb.append("cashbackEnabled", "1");
      cb.set("cashbackEarnPct", cashbackEarnPct);
      cb.append("cashbackOnServices", "1");
      cb.append("cashbackOnProducts", "1");
      cb.set("cashbackMaxRedeemPct", String(payload.settings.cashbackMaxRedeemPct));
      cb.set("cashbackExpireDays", String(payload.settings.cashbackExpireDays));
      await saveCashbackSettings(cb);

      onToast("Configurações do salão salvas!");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSaveSalon(e)} className="space-y-4 pb-6">
      <div className="space-y-3 rounded-[24px] border border-line bg-paper p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Dados do salão</p>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome do salão</label>
          <input
            value={tradeName}
            disabled={!payload.canEdit}
            onChange={(e) => setTradeName(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">WhatsApp / Telefone</label>
          <input
            value={phone}
            disabled={!payload.canEdit}
            onChange={(e) => setPhone(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Abre às</label>
            <input
              type="time"
              value={openTime}
              disabled={!payload.canEdit}
              onChange={(e) => setOpenTime(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Fecha às</label>
            <input
              type="time"
              value={closeTime}
              disabled={!payload.canEdit}
              onChange={(e) => setCloseTime(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3 text-sm text-ink"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Endereço</label>
          <input
            value={address}
            disabled={!payload.canEdit}
            onChange={(e) => setAddress(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Cidade</label>
          <input
            value={city}
            disabled={!payload.canEdit}
            onChange={(e) => setCity(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>
      </div>

      <div className="space-y-3 rounded-[24px] border border-line bg-paper p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-ink">Programa de Cashback</p>
            <p className="text-xs text-ink-soft">Devolva pontos nas comandas fechadas</p>
          </div>
          <button
            type="button"
            disabled={!payload.canEdit}
            onClick={() => setCashbackEnabled((v) => !v)}
            className={`h-8 w-14 rounded-full p-1 transition ${
              cashbackEnabled ? "bg-wine" : "bg-slate-300"
            }`}
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow transition ${
                cashbackEnabled ? "translate-x-6" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {cashbackEnabled ? (
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">
              Percentual de cashback (%)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              disabled={!payload.canEdit}
              value={cashbackEarnPct}
              onChange={(e) => setCashbackEarnPct(e.target.value)}
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-bold text-ink"
            />
          </div>
        ) : null}
      </div>

      {payload.canEdit ? (
        <button
          type="submit"
          disabled={saving}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-wine text-sm font-bold text-white"
        >
          <CheckCircle2 size={18} />
          {saving ? "Salvando..." : "Salvar configurações"}
        </button>
      ) : null}
    </form>
  );
}
