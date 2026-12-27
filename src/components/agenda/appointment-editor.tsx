"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bot, CheckCircle2, Lock, MessageCircle, Plus, Trash2, X } from "lucide-react";
import { deleteAppointment, saveAppointment, updateAppointmentStatus } from "@/app/actions/appointments";
import { createComandaFromAppointment } from "@/app/actions/comandas";
import { Button, Select } from "@/components/ui";
import { useConfirm } from "@/components/confirm-dialog";
import { SearchSelect } from "@/components/search-select";
import { DURATION_OPTIONS, STATUS_COLOR, STATUS_LABEL, type AppointmentStatus } from "@/lib/constants";
import {
  defaultAgendaColorsConfig,
  resolveAppointmentColor,
  type AgendaColorsConfig,
} from "@/lib/agenda-colors";
import { formatTime, minutesInTz, minutesToLabel, parseHHmm } from "@/lib/dates";
import {
  filterServicesForProfessional,
  formatConflictSummary,
  professionalPerformsService,
  projectAppointmentsForBoard,
  type AppointmentConflictInfo,
} from "@/lib/appointments";
import { validateWorkingSchedule } from "@/lib/work-days";
import { formatBRL } from "@/lib/money";
import { displayPhoneBR, initials } from "@/lib/utils";
import type { AgendaAppointment, AgendaClient, AgendaProfessional, AgendaService } from "@/components/agenda/types";

type ItemRow = {
  key: string;
  serviceId: string;
  professionalId: string;
  time: string;
  durationMin: number;
};

function emptyRow(professionalId: string, time: string): ItemRow {
  return { key: Math.random().toString(36).slice(2), serviceId: "", professionalId, time, durationMin: 60 };
}

export function AppointmentEditor({
  mode,
  date,
  openTime,
  closeTime,
  salonWorkDays,
  defaultProfessionalId,
  defaultTime,
  appointment,
  dayAppointments = [],
  clients,
  professionals,
  services,
  slots,
  agendaColors,
  onOpenColorsManager,
  canRemove = true,
  canCreateComanda = true,
  canViewComanda = true,
  hidePhones = false,
  onClose,
}: {
  mode: "create" | "edit";
  date: string;
  openTime?: string;
  closeTime?: string;
  salonWorkDays?: string | null;
  defaultProfessionalId: string;
  defaultTime: string;
  appointment: AgendaAppointment | null;
  dayAppointments?: AgendaAppointment[];
  clients: AgendaClient[];
  professionals: AgendaProfessional[];
  services: AgendaService[];
  slots: string[];
  agendaColors?: AgendaColorsConfig;
  onOpenColorsManager?: () => void;
  canRemove?: boolean;
  canCreateComanda?: boolean;
  canViewComanda?: boolean;
  hidePhones?: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const colors = agendaColors ?? defaultAgendaColorsConfig();
  const [clientId, setClientId] = useState(appointment?.client.id ?? "");
  const [status, setStatus] = useState<AppointmentStatus>(appointment?.status ?? "PENDING");
  const [colorId, setColorId] = useState<string>(appointment?.colorId ?? "");
  const [apptDate, setApptDate] = useState(date);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const autoStatusColor = resolveAppointmentColor(colors, status, null);

  const [items, setItems] = useState<ItemRow[]>(() => {
    if (appointment?.items.length) {
      return appointment.items.map((item) => ({
        key: Math.random().toString(36).slice(2),
        serviceId: item.serviceId,
        professionalId: item.professionalId ?? appointment.professionalId,
        time: item.startAt ? formatTime(new Date(item.startAt)) : formatTime(new Date(appointment.startAt)),
        durationMin: item.durationMin,
      }));
    }
    return [emptyRow(defaultProfessionalId, defaultTime)];
  });

  const client = clients.find((c) => c.id === clientId);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);
  const professionalById = useMemo(
    () => new Map(professionals.map((p) => [p.id, p])),
    [professionals],
  );

  const sameDayComandaGrouping = useMemo(() => {
    if (!clientId || apptDate !== date || appointment?.comandaId) {
      return { otherUnlinked: [] as AgendaAppointment[], existingOpenComandaId: null as string | null };
    }
    const siblings = dayAppointments.filter(
      (a) => a.client.id === clientId && a.id !== appointment?.id && a.status !== "CANCELLED",
    );
    const otherUnlinked = siblings.filter((a) => !a.comandaId);
    const existingOpen = siblings.find((a) => a.comandaId && a.comandaStatus === "OPEN") ?? null;
    return {
      otherUnlinked,
      existingOpenComandaId: existingOpen?.comandaId ?? null,
    };
  }, [appointment?.comandaId, appointment?.id, apptDate, clientId, date, dayAppointments]);

  const currentValidServicesCount = items.filter((item) => item.serviceId).length;
  const groupedServicesTotal =
    currentValidServicesCount +
    sameDayComandaGrouping.otherUnlinked.reduce((sum, appt) => sum + Math.max(1, appt.items.length), 0);

  const projectedDayAppointments = useMemo(
    () => projectAppointmentsForBoard(dayAppointments),
    [dayAppointments],
  );

  const distinctProfessionalCount = useMemo(
    () => new Set(items.filter((row) => row.serviceId && row.professionalId).map((row) => row.professionalId)).size,
    [items],
  );

  const liveConflicts = useMemo<AppointmentConflictInfo[]>(() => {
    if (apptDate !== date) return [];
    const found = new Map<string, AppointmentConflictInfo>();
    for (const row of items) {
      if (!row.professionalId || !row.time) continue;
      const startMin = parseHHmm(row.time);
      const dur = row.durationMin || serviceById.get(row.serviceId)?.durationMin || 30;
      const endMin = startMin + dur;
      for (const entry of projectedDayAppointments) {
        const existing = entry.appointment;
        if (existing.id === appointment?.id || existing.status === "CANCELLED") continue;
        if (entry.professionalId !== row.professionalId) continue;
        const exStart = new Date(entry.startAt);
        const exEnd = new Date(entry.endAt);
        const exStartMin = minutesInTz(exStart);
        const exEndMin = Math.max(exStartMin + 5, minutesInTz(exEnd));
        const conflictKey = `${existing.id}:${entry.professionalId}`;
        if (startMin < exEndMin && endMin > exStartMin && !found.has(conflictKey)) {
          found.set(conflictKey, {
            id: existing.id,
            clientName: existing.client.name,
            professionalName: professionalById.get(entry.professionalId)?.name ?? "Profissional",
            startTime: formatTime(exStart),
            endTime: formatTime(exEnd),
            services: entry.items.map((i) => i.service.name),
          });
        }
      }
    }
    return Array.from(found.values());
  }, [appointment?.id, apptDate, date, items, professionalById, projectedDayAppointments, serviceById]);

  const scheduleErrors = useMemo<string[]>(() => {
    const errors = new Set<string>();
    const salonSchedule =
      openTime || closeTime || salonWorkDays !== undefined
        ? { openTime, closeTime, workDays: salonWorkDays }
        : null;
    for (const row of items) {
      if (!row.professionalId || !row.time) continue;
      const prof = professionalById.get(row.professionalId);
      if (!prof) continue;
      const startMin = parseHHmm(row.time);
      const dur = row.durationMin || serviceById.get(row.serviceId)?.durationMin || 30;
      const check = validateWorkingSchedule({
        date: apptDate,
        startMin,
        endMin: startMin + dur,
        salon: salonSchedule,
        professional: {
          name: prof.name,
          workStart: prof.workStart,
          workEnd: prof.workEnd,
          workDays: prof.workDays,
        },
      });
      if (!check.ok) errors.add(check.error);
    }
    return Array.from(errors);
  }, [apptDate, closeTime, items, openTime, professionalById, salonWorkDays, serviceById]);

  function updateRow(key: string, patch: Partial<ItemRow>) {
    setItems((rows) =>
      rows.map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...patch };
        if (patch.professionalId !== undefined && next.serviceId) {
          const nextProf = professionalById.get(patch.professionalId);
          if (!professionalPerformsService(nextProf, next.serviceId)) {
            next.serviceId = "";
          }
        }
        if (patch.serviceId) {
          const service = serviceById.get(patch.serviceId);
          if (service) next.durationMin = service.durationMin;
        }
        return next;
      }),
    );
  }

  function save(thenComanda: boolean) {
    setError(null);
    const payload = items.filter((item) => item.serviceId);
    startTransition(async () => {
      let result = await saveAppointment({
        id: appointment?.id,
        clientId,
        date: apptDate,
        status,
        colorId: colorId || null,
        items: payload,
      });
      if ("conflict" in result && result.conflict) {
        const proceed = await confirm({
          title: "Horário sobreposto — confirmar encaixe?",
          description: `Este horário conflita com: ${formatConflictSummary(result.conflicts)}. Deseja agendar mesmo assim?`,
          confirmLabel: "Agendar mesmo assim",
          cancelLabel: "Voltar e ajustar",
          danger: false,
        });
        if (!proceed) return;
        result = await saveAppointment({
          id: appointment?.id,
          clientId,
          date: apptDate,
          status,
          colorId: colorId || null,
          allowOverlap: true,
          items: payload,
        });
      }
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      if (thenComanda && "ok" in result && result.ok) {
        const comanda = await createComandaFromAppointment(result.id);
        if ("error" in comanda && comanda.error) {
          setError(comanda.error);
          return;
        }
        if (comanda.ok) {
          router.push(`/comandas/${comanda.id}`);
          onClose();
          return;
        }
      }
      onClose();
      router.refresh();
    });
  }

  function hasFormChanges(): boolean {
    if (!appointment) return true;
    if (clientId !== appointment.client.id || apptDate !== date || (colorId || null) !== (appointment.colorId ?? null)) return true;
    const validItems = items.filter((item) => item.serviceId);
    if (validItems.length !== appointment.items.length) return true;
    return validItems.some((row, index) => {
      const original = appointment.items[index];
      const origProfId = original.professionalId ?? appointment.professionalId;
      const origTime = original.startAt
        ? formatTime(new Date(original.startAt))
        : formatTime(new Date(appointment.startAt));
      return (
        row.serviceId !== original.serviceId ||
        row.professionalId !== origProfId ||
        row.time !== origTime ||
        row.durationMin !== original.durationMin
      );
    });
  }

  function confirmAiBooking() {
    if (!appointment) return;
    setError(null);
    const payload = items.filter((item) => item.serviceId);
    startTransition(async () => {
      let result = hasFormChanges()
        ? await saveAppointment({
            id: appointment.id,
            clientId,
            date: apptDate,
            status: "CONFIRMED",
            colorId: colorId || null,
            items: payload,
          })
        : await updateAppointmentStatus(appointment.id, "CONFIRMED");
      if ("conflict" in result && result.conflict && "conflicts" in result && Array.isArray(result.conflicts)) {
        const proceed = await confirm({
          title: "Horário sobreposto — confirmar encaixe?",
          description: `Este horário conflita com: ${formatConflictSummary(result.conflicts)}. Deseja aprovar e encaixar mesmo assim?`,
          confirmLabel: "Agendar mesmo assim",
          cancelLabel: "Voltar e ajustar",
          danger: false,
        });
        if (!proceed) return;
        result = await saveAppointment({
          id: appointment.id,
          clientId,
          date: apptDate,
          status: "CONFIRMED",
          colorId: colorId || null,
          allowOverlap: true,
          items: payload,
        });
      }
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      setStatus("CONFIRMED");
      onClose();
      router.refresh();
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-6xl overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-slate-50 p-5 md:flex">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-wine text-xl font-semibold text-white">
              {initials(client?.name ?? "Cliente")}
            </div>
            <div className="mt-3 font-semibold">{client?.name ?? "Selecione o cliente"}</div>
            <div className="text-sm text-ink-soft">{displayPhoneBR(client?.phone, hidePhones)}</div>
            {client?.phone && !hidePhones ? (
              <a
                href={`https://wa.me/55${client.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white"
              >
                <MessageCircle size={16} /> Conversar
              </a>
            ) : null}
          </div>
          <div className="mt-6 space-y-2 text-sm">
            <div className="font-medium text-ink-soft">Informações</div>
            <p>Aniversário {client?.birthDate ? new Date(client.birthDate).toLocaleDateString("pt-BR") : "não definido"}</p>
            <p>{formatBRL(client?.cashbackCents ?? 0)} em cashback</p>
            <p>{formatBRL(client?.creditCents ?? 0)} em crédito</p>
            <p>
              {client?.openComandas ?? 0} comanda{(client?.openComandas ?? 0) === 1 ? "" : "s"} em aberto
            </p>
          </div>
          <div className="mt-6 space-y-2 text-sm">
            <div className="font-medium text-ink-soft">Pacotes</div>
            {client?.packages.length ? (
              client.packages.map((pack) => (
                <p key={pack.name}>
                  {pack.name} · {pack.remaining} sessões · {formatBRL(pack.priceCents)}
                </p>
              ))
            ) : (
              <p className="text-ink-soft">Nenhum pacote ativo</p>
            )}
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h2 className="text-lg font-semibold">{mode === "edit" ? "Editando agendamento" : "Novo agendamento"}</h2>
            <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-sand" aria-label="Fechar">
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {mode === "edit" && appointment && status === "AI_BOOKED" ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
                <div className="flex items-center gap-2">
                  <Bot size={16} className="shrink-0 text-violet-700" />
                  <span>
                    <strong>Agendado pela IA</strong> — confira serviço, profissional e horário e confirme para validar a ação da IA.
                  </span>
                </div>
                <Button
                  type="button"
                  variant="success"
                  disabled={pending}
                  onClick={confirmAiBooking}
                >
                  <CheckCircle2 size={15} />
                  {pending ? "Confirmando..." : "Confirmar agendamento"}
                </Button>
              </div>
            ) : null}
            {mode === "edit" && appointment && status === "PENDING" && appointment.source === "online" ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <div>
                  <strong>Solicitação pelo agendamento online</strong> — aguardando análise da recepção. Ao aprovar, o
                  cliente recebe a confirmação no WhatsApp.
                </div>
                <Button
                  type="button"
                  variant="success"
                  disabled={pending}
                  onClick={confirmAiBooking}
                >
                  <CheckCircle2 size={15} />
                  {pending ? "Aprovando..." : "Aprovar agendamento"}
                </Button>
              </div>
            ) : null}
            <div className="grid gap-3 md:grid-cols-4">
              <label className="grid gap-1 text-sm md:col-span-2">
                <span className="font-medium text-ink-soft">Cliente</span>
                <SearchSelect
                  required
                  placeholder="Buscar cliente..."
                  value={clientId}
                  onChange={setClientId}
                  options={clients.map((c) => ({ value: c.id, label: c.name, hint: hidePhones ? undefined : c.phone }))}
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-ink-soft">Data</span>
                <input
                  type="date"
                  value={apptDate}
                  onChange={(e) => setApptDate(e.target.value)}
                  className="h-11 rounded-lg border border-line px-3 text-sm"
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-ink-soft">Status</span>
                <Select value={status} onChange={(e) => setStatus(e.target.value as AppointmentStatus)}>
                  {Object.entries(STATUS_LABEL).map(([key, fallbackLabel]) => {
                    const resolved = resolveAppointmentColor(colors, key as AppointmentStatus, null);
                    return (
                      <option key={key} value={key}>
                        {resolved.label || fallbackLabel}
                      </option>
                    );
                  })}
                </Select>
              </label>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink-soft">Cor do agendamento</span>
                {onOpenColorsManager ? (
                  <button
                    type="button"
                    onClick={onOpenColorsManager}
                    className="inline-flex items-center gap-1 text-xs font-medium text-wine hover:underline"
                  >
                    <Plus size={13} />
                    Cadastrar / gerenciar cores
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setColorId("")}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    colorId === ""
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-line bg-white text-ink hover:bg-sand"
                  }`}
                >
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-xs border border-black/15"
                    style={{ backgroundColor: autoStatusColor.color }}
                  />
                  Automática ({autoStatusColor.label})
                </button>
                {colors.custom.map((item) => {
                  const selectedColor = colorId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setColorId(item.id)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        selectedColor
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-line bg-white text-ink hover:bg-sand"
                      }`}
                      title={`${item.name} — ${item.label}`}
                    >
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-xs border border-black/15"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6">
              <div className="mb-2 font-medium">Itens do agendamento</div>
              <div className="hidden grid-cols-[1.4fr_1.2fr_0.8fr_0.8fr_40px] gap-2 text-xs font-medium text-ink-soft md:grid">
                <span>Descrição</span>
                <span>Profissional</span>
                <span>Horário</span>
                <span>Duração</span>
                <span />
              </div>
              <div className="mt-2 space-y-2">
                {items.map((row) => {
                  const rowProfessional = professionalById.get(row.professionalId);
                  const rowServices = filterServicesForProfessional(
                    services,
                    rowProfessional,
                    row.serviceId,
                  );
                  return (
                    <div key={row.key} className="grid gap-2 md:grid-cols-[1.4fr_1.2fr_0.8fr_0.8fr_40px]">
                      <SearchSelect
                        placeholder="Buscar serviço..."
                        value={row.serviceId}
                        onChange={(serviceId) => updateRow(row.key, { serviceId })}
                        options={rowServices.map((s) => ({ value: s.id, label: s.name }))}
                      />
                      <SearchSelect
                        placeholder="Buscar profissional..."
                        value={row.professionalId}
                        onChange={(professionalId) => updateRow(row.key, { professionalId })}
                        options={professionals.map((p) => ({ value: p.id, label: p.name }))}
                      />
                    <Select value={row.time} onChange={(e) => updateRow(row.key, { time: e.target.value })}>
                      {(slots.includes(row.time) || !row.time
                        ? slots
                        : [...slots, row.time].sort((a, b) => parseHHmm(a) - parseHHmm(b))
                      ).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </Select>
                    <Select
                      value={String(row.durationMin)}
                      onChange={(e) => updateRow(row.key, { durationMin: Number(e.target.value) })}
                    >
                      {DURATION_OPTIONS.map((min) => (
                        <option key={min} value={min}>
                          {minutesToLabel(min)}
                        </option>
                      ))}
                    </Select>
                      <button
                        type="button"
                        className="flex h-11 items-center justify-center text-red-600"
                        onClick={() => {
                          void confirm({ title: "Remover este serviço do horário?", confirmLabel: "Remover" }).then((ok) => {
                            if (ok) setItems((rows) => (rows.length === 1 ? rows : rows.filter((r) => r.key !== row.key)));
                          });
                        }}
                        aria-label="Remover item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="text-sm font-medium text-wine"
                  onClick={() =>
                    setItems((rows) => {
                      const last = rows.at(-1);
                      let suggestedTime = last?.time || defaultTime;
                      if (last?.time) {
                        const nextMin = parseHHmm(last.time) + (last.durationMin || 60);
                        const nextHHmm = `${String(Math.floor(nextMin / 60)).padStart(2, "0")}:${String(
                          nextMin % 60,
                        ).padStart(2, "0")}`;
                        if (slots.includes(nextHHmm)) {
                          suggestedTime = nextHHmm;
                        }
                      }
                      return [
                        ...rows,
                        emptyRow(last?.professionalId || defaultProfessionalId, suggestedTime),
                      ];
                    })
                  }
                >
                  + Adicionar serviço
                </button>
                {distinctProfessionalCount > 1 ? (
                  <p className="text-xs text-ink-soft">
                    Serviços de profissionais diferentes serão lançados automaticamente na agenda de cada profissional.
                  </p>
                ) : null}
              </div>
            </div>
            {sameDayComandaGrouping.existingOpenComandaId || sameDayComandaGrouping.otherUnlinked.length > 0 ? (
              <div className="mt-4 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-950">
                {sameDayComandaGrouping.existingOpenComandaId ? (
                  <p>
                    <strong>Comanda agrupada:</strong> {client?.name ?? "Este cliente"} já possui uma comanda em aberto
                    neste dia. Ao clicar em <strong>Adicionar à comanda</strong>, os serviços deste agendamento serão
                    agrupados na comanda existente.
                  </p>
                ) : (
                  <p>
                    <strong>Comanda agrupada:</strong> {client?.name ?? "Este cliente"} possui mais{" "}
                    {sameDayComandaGrouping.otherUnlinked.length}{" "}
                    {sameDayComandaGrouping.otherUnlinked.length === 1 ? "agendamento" : "agendamentos"} neste dia (
                    {sameDayComandaGrouping.otherUnlinked
                      .map((appt) => {
                        const profName = professionalById.get(appt.professionalId)?.name;
                        const names = appt.items.map((i) => i.service.name).join(" + ") || "Serviço";
                        return `${names} · ${formatTime(new Date(appt.startAt))}${profName ? ` · ${profName}` : ""}`;
                      })
                      .join("; ")}
                    ). Ao criar a comanda, todos os serviços do dia serão agrupados em uma única comanda.
                  </p>
                )}
              </div>
            ) : null}
            {scheduleErrors.length > 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-950">
                <Lock size={16} className="mt-0.5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">Agendamento bloqueado fora do expediente</p>
                  <ul className="mt-0.5 space-y-0.5">
                    {scheduleErrors.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
            {liveConflicts.length > 0 && scheduleErrors.length === 0 ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Atenção: horário sobreposto (encaixe)</p>
                  <p className="mt-0.5">
                    Este horário coincide com {formatConflictSummary(liveConflicts)}. Você ainda pode salvar normalmente
                    se quiser encaixar o atendimento.
                  </p>
                </div>
              </div>
            ) : null}
            {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-slate-50 px-6 py-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            {mode === "edit" && appointment && canRemove ? (
              <Button
                type="button"
                variant="danger"
                disabled={pending}
                onClick={() => {
                  void confirm({
                    title: "Excluir este agendamento?",
                    description: "A comanda aberta ligada a este horário também será apagada.",
                  }).then((ok) => {
                    if (!ok) return;
                    startTransition(async () => {
                      const result = await deleteAppointment(appointment.id);
                      if (result?.error) setError(result.error);
                      else onClose();
                    });
                  });
                }}
              >
                Excluir
              </Button>
            ) : null}
            <Button type="button" disabled={pending || scheduleErrors.length > 0} onClick={() => save(false)}>
              {pending ? "Salvando..." : "Salvar"}
            </Button>
            {(canCreateComanda && !appointment?.comandaId) || (canViewComanda && appointment?.comandaId) ? (
              <Button
                type="button"
                variant="success"
                disabled={pending || (!appointment?.comandaId && scheduleErrors.length > 0)}
                onClick={() => {
                  if (appointment?.comandaId) {
                    if (!canViewComanda) return;
                    router.push(`/comandas/${appointment.comandaId}`);
                    onClose();
                    return;
                  }
                  if (!canCreateComanda) return;
                  save(true);
                }}
              >
                {appointment?.comandaId
                  ? "Abrir comanda"
                  : sameDayComandaGrouping.existingOpenComandaId
                    ? "Adicionar à comanda"
                    : sameDayComandaGrouping.otherUnlinked.length > 0
                      ? `Criar comanda agrupada (${groupedServicesTotal} serviços)`
                      : "Criar comanda"}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StatusDot({ status }: { status: AppointmentStatus }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLOR[status] }} />;
}
