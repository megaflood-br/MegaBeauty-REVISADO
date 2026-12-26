"use client";

import { useState } from "react";
import { AlertTriangle, CalendarPlus, Lock, Receipt, UserPlus } from "lucide-react";
import type { MobileBootstrapPayload } from "@/lib/mobile-api-server";
import { saveAppointment } from "@/app/actions/appointments";
import {
  filterServicesForProfessional,
  formatConflictSummary,
  professionalPerformsService,
  type AppointmentConflictInfo,
} from "@/lib/appointments";
import { parseHHmm } from "@/lib/dates";
import { validateWorkingSchedule } from "@/lib/work-days";
import { formatBRL } from "@/lib/money";
import { MobileBottomSheet } from "@/components/mobile/mobile-sheet";

export type MobileSheetType = "quick" | "appointment" | "comanda" | "client" | null;

export interface MobileAppointmentPrefill {
  time?: string;
  professionalId?: string;
}

export function MobileActionSheets({
  activeSheet,
  data,
  selectedDate,
  appointmentPrefill,
  onClose,
  onOpenSheet,
  onRefresh,
  onCreatedComanda,
  onToast,
}: {
  activeSheet: MobileSheetType;
  data: MobileBootstrapPayload;
  selectedDate: string;
  appointmentPrefill?: MobileAppointmentPrefill | null;
  onClose: () => void;
  onOpenSheet: (sheet: MobileSheetType) => void;
  onRefresh: () => Promise<void>;
  onCreatedComanda: (comandaId: string) => void;
  onToast: (message: string) => void;
}) {
  return (
    <>
      {/* Quick "+" Menu Sheet */}
      <MobileBottomSheet
        open={activeSheet === "quick"}
        onClose={onClose}
        title="Criar agora"
        subtitle="Ações rápidas do salão"
      >
        <div className="space-y-2.5">
          {data.permissions.agendaCreate ? (
            <button
              type="button"
              onClick={() => onOpenSheet("appointment")}
              className="flex min-h-[64px] w-full items-center gap-3.5 rounded-2xl border border-line bg-paper p-4 text-left transition active:scale-[0.98]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-wine text-white">
                <CalendarPlus size={20} />
              </div>
              <div>
                <div className="text-sm font-bold text-ink">Novo agendamento</div>
                <div className="text-xs text-ink-soft">Marcar cliente, serviço e horário</div>
              </div>
            </button>
          ) : null}

          {data.permissions.comandasCreate ? (
            <button
              type="button"
              onClick={() => onOpenSheet("comanda")}
              className="flex min-h-[64px] w-full items-center gap-3.5 rounded-2xl border border-line bg-paper p-4 text-left transition active:scale-[0.98]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-wine-deep">
                <Receipt size={20} />
              </div>
              <div>
                <div className="text-sm font-bold text-ink">Abrir comanda</div>
                <div className="text-xs text-ink-soft">Lançar serviços e fechar pagamento</div>
              </div>
            </button>
          ) : null}

          {data.permissions.clientsCreate ? (
            <button
              type="button"
              onClick={() => onOpenSheet("client")}
              className="flex min-h-[64px] w-full items-center gap-3.5 rounded-2xl border border-line bg-paper p-4 text-left transition active:scale-[0.98]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sand text-ink">
                <UserPlus size={20} />
              </div>
              <div>
                <div className="text-sm font-bold text-ink">Nova cliente</div>
                <div className="text-xs text-ink-soft">Cadastro rápido com nome e WhatsApp</div>
              </div>
            </button>
          ) : null}
        </div>
      </MobileBottomSheet>

      {activeSheet === "appointment" ? (
        <NewAppointmentSheet
          key={`appt-${selectedDate}-${appointmentPrefill?.time ?? ""}-${appointmentPrefill?.professionalId ?? ""}-${data.clients.length}`}
          data={data}
          defaultDate={selectedDate}
          defaultTime={appointmentPrefill?.time}
          defaultProfessionalId={appointmentPrefill?.professionalId}
          onClose={onClose}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      ) : null}

      {activeSheet === "comanda" ? (
        <NewComandaSheet
          key={`cmd-${data.clients.length}`}
          data={data}
          onClose={onClose}
          onRefresh={onRefresh}
          onCreatedComanda={onCreatedComanda}
          onToast={onToast}
        />
      ) : null}

      {activeSheet === "client" ? (
        <NewClientSheet
          key="new-client"
          onClose={onClose}
          onRefresh={onRefresh}
          onToast={onToast}
        />
      ) : null}
    </>
  );
}

function NewAppointmentSheet({
  data,
  defaultDate,
  defaultTime,
  defaultProfessionalId,
  onClose,
  onRefresh,
  onToast,
}: {
  data: MobileBootstrapPayload;
  defaultDate: string;
  defaultTime?: string;
  defaultProfessionalId?: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const selectableProfessionals = data.permissions.agendaViewAll
    ? data.professionals
    : data.user.professionalId
      ? data.professionals.filter((p) => p.id === data.user.professionalId)
      : [];
  const initialProfessionalId =
    defaultProfessionalId && selectableProfessionals.some((p) => p.id === defaultProfessionalId)
      ? defaultProfessionalId
      : data.user.professionalId && selectableProfessionals.some((p) => p.id === data.user.professionalId)
        ? data.user.professionalId
        : selectableProfessionals[0]?.id || "";
  const [clientId, setClientId] = useState(data.clients[0]?.id ?? "");
  const [professionalId, setProfessionalId] = useState(initialProfessionalId);
  const [serviceId, setServiceId] = useState(() => {
    const initialProf = selectableProfessionals.find((p) => p.id === initialProfessionalId) ?? null;
    return filterServicesForProfessional(data.services, initialProf)[0]?.id ?? "";
  });
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(
    defaultTime && /^\d{2}:\d{2}$/.test(defaultTime) ? defaultTime : "10:00",
  );
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [pendingConflicts, setPendingConflicts] = useState<AppointmentConflictInfo[] | null>(null);

  const selectedProfessional = selectableProfessionals.find((p) => p.id === professionalId) ?? null;
  const availableServices = filterServicesForProfessional(data.services, selectedProfessional);
  const selectedService = data.services.find((s) => s.id === serviceId) ?? null;
  const scheduleCheck =
    date && time
      ? validateWorkingSchedule({
          date,
          startMin: parseHHmm(time),
          endMin: parseHHmm(time) + (selectedService?.durationMin || 30),
          salon: {
            openTime: data.tenant.openTime,
            closeTime: data.tenant.closeTime,
            workDays: data.tenant.workDays,
          },
          professional: selectedProfessional
            ? {
                name: selectedProfessional.nickname || selectedProfessional.name,
                workStart: selectedProfessional.workStart,
                workEnd: selectedProfessional.workEnd,
                workDays: selectedProfessional.workDays,
              }
            : null,
        })
      : { ok: true as const };

  function handleProfessionalChange(nextProfessionalId: string) {
    setPendingConflicts(null);
    setProfessionalId(nextProfessionalId);
    const nextProf = selectableProfessionals.find((p) => p.id === nextProfessionalId) ?? null;
    if (!professionalPerformsService(nextProf, serviceId)) {
      const nextServices = filterServicesForProfessional(data.services, nextProf);
      setServiceId(nextServices[0]?.id ?? "");
    }
  }

  async function submitBooking(allowOverlap: boolean) {
    if (!clientId || !professionalId || !serviceId) {
      onToast("Selecione cliente, profissional e serviço.");
      return;
    }
    if (!scheduleCheck.ok) {
      onToast(scheduleCheck.error);
      return;
    }
    setSaving(true);
    try {
      const srv = data.services.find((s) => s.id === serviceId);
      const res = await saveAppointment({
        clientId,
        date,
        status: "CONFIRMED",
        notes: notes.trim() || undefined,
        allowOverlap,
        items: [
          {
            serviceId,
            professionalId,
            time,
            durationMin: srv?.durationMin || 30,
          },
        ],
      });
      if (res && "conflict" in res && res.conflict) {
        setPendingConflicts(res.conflicts);
        return;
      }
      if (res && "error" in res && res.error) {
        onToast(res.error);
        return;
      }
      setPendingConflicts(null);
      onToast(allowOverlap ? "Encaixe agendado com sucesso!" : "Horário agendado com sucesso!");
      await onRefresh();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitBooking(false);
  }

  return (
    <MobileBottomSheet open={true} onClose={onClose} title="Novo agendamento">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Cliente</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          >
            {data.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Profissional</label>
          <select
            value={professionalId}
            onChange={(e) => handleProfessionalChange(e.target.value)}
            disabled={!data.permissions.agendaViewAll}
            required
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink disabled:opacity-75"
          >
            {selectableProfessionals.length === 0 ? (
              <option value="">Nenhuma profissional vinculada ao seu usuário</option>
            ) : (
              selectableProfessionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname || p.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Serviço</label>
          <select
            value={serviceId}
            onChange={(e) => {
              setPendingConflicts(null);
              setServiceId(e.target.value);
            }}
            required
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          >
            {availableServices.length === 0 ? (
              <option value="">Nenhum serviço vinculado a este profissional</option>
            ) : (
              availableServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.durationMin}m) — {formatBRL(s.priceCents)}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Data</label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setPendingConflicts(null);
                setDate(e.target.value);
              }}
              required
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Horário</label>
            <input
              type="time"
              value={time}
              onChange={(e) => {
                setPendingConflicts(null);
                setTime(e.target.value);
              }}
              required
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Observação (opcional)</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: prefere água morna, retoque de raiz..."
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>

        {!scheduleCheck.ok ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-950">
            <Lock size={16} className="mt-0.5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Horário bloqueado fora do expediente</p>
              <p className="mt-0.5">{scheduleCheck.error}</p>
            </div>
          </div>
        ) : null}

        {scheduleCheck.ok && pendingConflicts && pendingConflicts.length > 0 ? (
          <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">Horário sobreposto (encaixe)</p>
                <p className="mt-0.5">
                  Este horário coincide com {formatConflictSummary(pendingConflicts)}. Deseja agendar mesmo assim?
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingConflicts(null)}
                className="h-11 rounded-xl border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 active:scale-[0.98]"
              >
                Ajustar horário
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitBooking(true)}
                className="h-11 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white shadow-xs active:scale-[0.98] disabled:opacity-55"
              >
                {saving ? "Salvando..." : "Agendar mesmo assim"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="submit"
            disabled={saving || !scheduleCheck.ok}
            className="mt-2 h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white shadow-sm transition hover:bg-wine-deep active:scale-[0.98] disabled:opacity-55"
          >
            {saving ? "Salvando horário..." : "Confirmar agendamento"}
          </button>
        )}
      </form>
    </MobileBottomSheet>
  );
}

function NewComandaSheet({
  data,
  onClose,
  onRefresh,
  onCreatedComanda,
  onToast,
}: {
  data: MobileBootstrapPayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onCreatedComanda: (comandaId: string) => void;
  onToast: (message: string) => void;
}) {
  const [clientId, setClientId] = useState(data.clients[0]?.id ?? "");
  const [professionalId, setProfessionalId] = useState(
    data.user.professionalId || data.professionals[0]?.id || "",
  );
  const [serviceId, setServiceId] = useState(data.services[0]?.id ?? "");
  const [servicePriceInput, setServicePriceInput] = useState(() =>
    data.services[0] ? (data.services[0].priceCents / 100).toFixed(2).replace(".", ",") : "",
  );
  const [saving, setSaving] = useState(false);

  function handleSelectService(nextId: string) {
    setServiceId(nextId);
    const srv = data.services.find((s) => s.id === nextId);
    setServicePriceInput(srv ? (srv.priceCents / 100).toFixed(2).replace(".", ",") : "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) {
      onToast("Selecione uma cliente.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/mobile/comandas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          professionalId: professionalId || null,
          serviceId: serviceId || null,
          servicePrice: serviceId && servicePriceInput.trim() !== "" ? servicePriceInput.trim() : null,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        comanda?: { id: string; number: number };
        error?: string;
      };
      if (!res.ok || !json.comanda) {
        onToast(json.error || "Não foi possível abrir a comanda.");
        return;
      }
      onToast(`Comanda #${json.comanda.number} aberta!`);
      await onRefresh();
      onClose();
      onCreatedComanda(json.comanda.id);
    } catch {
      onToast("Erro de conexão ao abrir comanda.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <MobileBottomSheet open={true} onClose={onClose} title="Abrir nova comanda">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Cliente</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          >
            {data.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Profissional</label>
          <select
            value={professionalId}
            onChange={(e) => setProfessionalId(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          >
            {data.professionals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname || p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">
            Primeiro serviço (opcional)
          </label>
          <select
            value={serviceId}
            onChange={(e) => handleSelectService(e.target.value)}
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          >
            <option value="">Abrir sem item inicial</option>
            {data.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {formatBRL(s.priceCents)}
              </option>
            ))}
          </select>
        </div>

        {serviceId ? (
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">
              Valor do serviço (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={servicePriceInput}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setServicePriceInput(e.target.value)}
              placeholder="0,00"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm font-semibold tabular-nums text-ink"
            />
          </div>
        ) : null}

        <button
          type="submit"
          disabled={saving}
          className="mt-2 h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white shadow-sm transition hover:bg-wine-deep active:scale-[0.98] disabled:opacity-55"
        >
          {saving ? "Abrindo comanda..." : "Abrir comanda"}
        </button>
      </form>
    </MobileBottomSheet>
  );
}

function NewClientSheet({
  onClose,
  onRefresh,
  onToast,
}: {
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      onToast("Informe nome e WhatsApp da cliente.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/mobile/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          district: district.trim() || null,
          email: email.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        onToast(json.error || "Não foi possível cadastrar a cliente.");
        return;
      }
      onToast("Cliente cadastrada com sucesso!");
      await onRefresh();
      onClose();
    } catch {
      onToast("Erro de rede ao salvar cliente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <MobileBottomSheet open={true} onClose={onClose} title="Nova cliente">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Nome completo *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Ex.: Marina Duarte"
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">WhatsApp / Telefone *</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            placeholder="(11) 99999-9999"
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">Bairro</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              placeholder="Ex.: Moema"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-soft">E-mail</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="opcional"
              className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-soft">Observações</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferências, alergias..."
            className="h-12 w-full rounded-2xl border border-line bg-paper px-3.5 text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-2 h-13 w-full rounded-2xl bg-wine text-sm font-bold text-white shadow-sm transition hover:bg-wine-deep active:scale-[0.98] disabled:opacity-55"
        >
          {saving ? "Cadastrando..." : "Salvar cliente"}
        </button>
      </form>
    </MobileBottomSheet>
  );
}
