"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Expand,
  MessageCircle,
  RefreshCw,
  Search,
  User,
  Users,
  X,
  XCircle,
} from "lucide-react";
import {
  getPublicBookingBusySlots,
  submitPublicBooking,
  type PublicBookingReceipt,
} from "@/app/actions/booking";
import { Button, Field, Input } from "@/components/ui";
import { formatBRL } from "@/lib/money";
import {
  calendarDate,
  formatDayLabel,
  minutesToLabel,
  shiftCalendarDate,
  zonedDateTime,
} from "@/lib/dates";
import { bestPromotion, type PromoRule } from "@/lib/promotions";
import {
  PUBLIC_BOOKING_MAX_DAYS,
  buildUpcomingBookingDays,
  calculateSelectedServicesTotals,
  filterEligibleProfessionals,
  formatSlotEndTime,
  groupSlotsByPeriod,
  isDateInBookingWindow,
  publicBookingAggregateSlots,
  type BookingBusyInterval,
} from "@/lib/booking-availability";
import { ANY_PROFESSIONAL_ID, formatPhoneMaskBR } from "@/lib/public-booking";
import { cn, initials } from "@/lib/utils";

type Service = {
  id: string;
  name: string;
  description?: string | null;
  durationMin: number;
  priceCents: number;
  categoryName?: string | null;
  imageUrl?: string | null;
  color?: string | null;
};

type Professional = {
  id: string;
  name: string;
  specialty?: string | null;
  color: string;
  workStart?: string | null;
  workEnd?: string | null;
  workDays?: string | null;
  serviceIds: string[];
};

type WizardStep = 1 | 2 | 3;

const EMPTY_PROMOTIONS: PromoRule[] = [];
const DAYS_PER_PAGE = 7;

export function BookingWizard({
  slug,
  salon,
  services,
  professionals,
  busy: initialBusy,
  openTime,
  closeTime,
  salonWorkDays,
  slotMinutes,
  today: initialToday,
  maxDays = PUBLIC_BOOKING_MAX_DAYS,
  hasSalonWhatsApp = true,
  promotions = EMPTY_PROMOTIONS,
}: {
  slug: string;
  salon: string;
  services: Service[];
  professionals: Professional[];
  busy: BookingBusyInterval[];
  openTime: string;
  closeTime: string;
  salonWorkDays?: string | null;
  slotMinutes: number;
  today?: string;
  maxDays?: number;
  hasSalonWhatsApp?: boolean;
  promotions?: PromoRule[];
}) {
  const today = useMemo(() => initialToday ?? calendarDate(), [initialToday]);
  const maxDate = useMemo(() => shiftCalendarDate(today, maxDays), [today, maxDays]);
  const upcomingDays = useMemo(() => buildUpcomingBookingDays(today, maxDays), [today, maxDays]);

  const [step, setStep] = useState<WizardStep>(1);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [serviceQuery, setServiceQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [professionalId, setProfessionalId] = useState<string>(ANY_PROFESSIONAL_ID);
  const [date, setDate] = useState(today);
  const [pageIndex, setPageIndex] = useState(0);
  const [time, setTime] = useState("");
  const [busyByDate, setBusyByDate] = useState<Record<string, BookingBusyInterval[]>>({});
  const [loadingDate, setLoadingDate] = useState<string | null>(null);

  // Quick registration fields
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientNotes, setClientNotes] = useState("");

  // Post-submit receipt & live status
  const [receipt, setReceipt] = useState<PublicBookingReceipt | null>(null);
  const [liveStatus, setLiveStatus] = useState<string>("PENDING");
  const [whatsappInitiated, setWhatsappInitiated] = useState(false);
  const [whatsappClicked, setWhatsappClicked] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [previewService, setPreviewService] = useState<Service | null>(null);
  const [pending, startTransition] = useTransition();

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const svc of services) {
      if (svc.categoryName?.trim()) unique.add(svc.categoryName.trim());
    }
    return Array.from(unique);
  }, [services]);

  const { selectedServices, totalDurationMin } = useMemo(
    () => calculateSelectedServicesTotals(services, selectedServiceIds),
    [services, selectedServiceIds],
  );

  const selectedServiceIdList = useMemo(
    () => selectedServices.map((item) => item.id),
    [selectedServices],
  );

  const filteredServices = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase();
    return services.filter((item) => {
      if (categoryFilter !== "ALL" && (item.categoryName?.trim() ?? "") !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        (item.categoryName ?? "").toLowerCase().includes(q)
      );
    });
  }, [services, serviceQuery, categoryFilter]);

  const eligiblePros = useMemo(
    () => filterEligibleProfessionals(professionals, selectedServiceIdList),
    [professionals, selectedServiceIdList],
  );

  const activeSpecificProfessional =
    professionalId !== ANY_PROFESSIONAL_ID
      ? eligiblePros.find((p) => p.id === professionalId) ?? null
      : null;

  const candidatePros = useMemo(() => {
    if (activeSpecificProfessional) return [activeSpecificProfessional];
    return eligiblePros;
  }, [activeSpecificProfessional, eligiblePros]);

  const activeBusy = busyByDate[date] ?? initialBusy;

  const selectedPricing = useMemo(() => {
    let totalBaseCents = 0;
    let totalFinalCents = 0;
    const appliedPromos: { serviceName: string; promoName: string; priceCents: number }[] = [];

    for (const item of selectedServices) {
      totalBaseCents += item.priceCents;
      const promo = bestPromotion(promotions, date, "SERVICE", item.id, item.priceCents);
      if (promo) {
        totalFinalCents += promo.priceCents;
        appliedPromos.push({
          serviceName: item.name,
          promoName: promo.promo.name,
          priceCents: promo.priceCents,
        });
      } else {
        totalFinalCents += item.priceCents;
      }
    }

    return {
      totalBaseCents,
      totalFinalCents,
      discountCents: Math.max(0, totalBaseCents - totalFinalCents),
      appliedPromos,
    };
  }, [selectedServices, promotions, date]);

  const freeSlots = useMemo(
    () =>
      candidatePros.length > 0 && totalDurationMin > 0
        ? publicBookingAggregateSlots({
            date,
            openTime,
            closeTime,
            salonWorkDays,
            slotMinutes,
            durationMin: totalDurationMin,
            professionals: candidatePros,
            busy: activeBusy,
            today,
          })
        : [],
    [candidatePros, totalDurationMin, date, openTime, closeTime, salonWorkDays, slotMinutes, activeBusy, today],
  );

  const groupedSlots = useMemo(() => groupSlotsByPeriod(freeSlots), [freeSlots]);

  const selectedSlot = freeSlots.find((option) => option.start === time) ?? null;
  const selectedTime = selectedSlot?.start ?? "";

  const totalPages = Math.ceil(upcomingDays.length / DAYS_PER_PAGE);
  const visibleDays = upcomingDays.slice(pageIndex * DAYS_PER_PAGE, (pageIndex + 1) * DAYS_PER_PAGE);

  const visibleAvailabilityCounts = useMemo(() => {
    if (!candidatePros.length || totalDurationMin <= 0) return null;
    return Object.fromEntries(
      visibleDays.map((day) => {
        const dayBusy = busyByDate[day.date] ?? initialBusy;
        const count = publicBookingAggregateSlots({
          date: day.date,
          openTime,
          closeTime,
          salonWorkDays,
          slotMinutes,
          durationMin: totalDurationMin,
          professionals: candidatePros,
          busy: dayBusy,
          today,
        }).length;
        return [day.date, count];
      }),
    );
  }, [candidatePros, totalDurationMin, visibleDays, busyByDate, initialBusy, openTime, closeTime, salonWorkDays, slotMinutes, today]);

  const refreshBookingStatus = useCallback(async () => {
    if (!receipt) return;
    setRefreshingStatus(true);
    try {
      const qs = new URLSearchParams({
        slug: receipt.salonSlug,
        id: receipt.appointmentId,
        token: receipt.statusToken,
      });
      const res = await fetch(`/api/public/booking-status?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        ok?: boolean;
        status?: string;
        whatsappInitiated?: boolean;
      };
      if (payload.ok && payload.status) {
        setLiveStatus(payload.status);
        setWhatsappInitiated(Boolean(payload.whatsappInitiated));
      }
    } catch {
      // Non-fatal network check
    } finally {
      setRefreshingStatus(false);
    }
  }, [receipt]);

  useEffect(() => {
    if (!receipt || liveStatus !== "PENDING") return;
    const timer = window.setInterval(() => {
      void refreshBookingStatus();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [receipt, liveStatus, refreshBookingStatus]);

  function selectDate(nextDate: string) {
    if (!isDateInBookingWindow(nextDate, today, maxDays)) {
      setError(`Escolha uma data entre hoje e os próximos ${maxDays} dias.`);
      return;
    }
    setError(null);
    setDate(nextDate);
    setTime("");

    const idx = upcomingDays.findIndex((item) => item.date === nextDate);
    if (idx >= 0) {
      setPageIndex(Math.floor(idx / DAYS_PER_PAGE));
    }

    setLoadingDate(nextDate);
    void getPublicBookingBusySlots({ slug, date: nextDate })
      .then((result) => {
        if ("busy" in result) {
          setBusyByDate((current) => ({ ...current, [result.date]: result.busy }));
        }
      })
      .finally(() => {
        setLoadingDate((current) => (current === nextDate ? null : current));
      });
  }

  function toggleService(targetId: string) {
    setError(null);
    const nextIds = selectedServiceIds.includes(targetId)
      ? selectedServiceIds.filter((id) => id !== targetId)
      : [...selectedServiceIds, targetId];
    setSelectedServiceIds(nextIds);

    if (professionalId !== ANY_PROFESSIONAL_ID) {
      const nextPros = filterEligibleProfessionals(professionals, nextIds);
      if (!nextPros.some((p) => p.id === professionalId)) {
        setProfessionalId(ANY_PROFESSIONAL_ID);
        setTime("");
      }
    }
  }

  function goToStep(nextStep: WizardStep) {
    setError(null);
    if (nextStep >= 2 && selectedServices.length === 0) {
      setError("Escolha pelo menos um serviço para ver os horários disponíveis.");
      return;
    }
    if (nextStep >= 2 && eligiblePros.length === 0) {
      setError("Nenhuma profissional realiza essa combinação de serviços junta. Remova um item ou agende separado.");
      return;
    }
    if (nextStep === 3 && !selectedTime) {
      setError("Escolha um horário disponível para continuar.");
      return;
    }
    setStep(nextStep);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit() {
    setError(null);
    const digits = clientPhone.replace(/\D/g, "");
    if (clientName.trim().length < 2) {
      setError("Informe seu nome completo.");
      return;
    }
    if (digits.length < 10 || digits.length > 15) {
      setError("Informe um WhatsApp válido com DDD.");
      return;
    }
    if (!selectedServices.length || !selectedTime) {
      setError("Selecione serviço e horário antes de finalizar.");
      return;
    }

    const formData = new FormData();
    formData.set("slug", slug);
    formData.set("professionalId", activeSpecificProfessional ? activeSpecificProfessional.id : ANY_PROFESSIONAL_ID);
    for (const svc of selectedServices) {
      formData.append("serviceIds", svc.id);
    }
    formData.set("serviceId", selectedServices[0].id);
    formData.set("startAt", zonedDateTime(date, selectedTime).toISOString());
    formData.set("name", clientName.trim());
    formData.set("phone", digits);
    if (clientEmail.trim()) formData.set("email", clientEmail.trim());
    if (clientNotes.trim()) formData.set("notes", clientNotes.trim());
    formData.set("website", "");

    startTransition(async () => {
      const result = await submitPublicBooking(formData);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setReceipt(result.booking);
      setLiveStatus(result.booking.status);
      setWhatsappInitiated(false);
      setWhatsappClicked(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function handleCopyMessage() {
    if (!receipt) return;
    void navigator.clipboard.writeText(receipt.whatsappMessage).then(() => {
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2500);
    });
  }

  function resetWizard() {
    setReceipt(null);
    setStep(1);
    setSelectedServiceIds([]);
    setProfessionalId(ANY_PROFESSIONAL_ID);
    setTime("");
    setClientNotes("");
    setError(null);
    setLiveStatus("PENDING");
    setWhatsappInitiated(false);
    setWhatsappClicked(false);
  }

  // POST-SUBMISSION CONFIRMATION & CLIENT-INITIATED WHATSAPP SCREEN
  if (receipt) {
    const isConfirmed = liveStatus === "CONFIRMED" || liveStatus === "IN_PROGRESS" || liveStatus === "COMPLETED";
    const isCancelled = liveStatus === "CANCELLED" || liveStatus === "NO_SHOW";

    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="rounded-3xl border border-line bg-paper p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-wide text-ink-soft">
                Pedido #{receipt.protocolCode} · {receipt.salonName}
              </p>
              <h2 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
                {isConfirmed
                  ? "Agendamento confirmado!"
                  : isCancelled
                    ? "Solicitação cancelada pela recepção"
                    : "Solicitação aguardando análise da recepção"}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-ink-soft">
                {isConfirmed
                  ? `Tudo certo, ${receipt.clientName.split(" ")[0]}! A recepção aprovou seu horário. Te esperamos no ${receipt.salonName}.`
                  : isCancelled
                    ? "Este horário precisou ser cancelado pela recepção. Você pode falar com o salão no WhatsApp ou escolher outro horário abaixo."
                    : `Recebemos seu pedido, ${receipt.clientName.split(" ")[0]}. O horário foi reservado para análise da recepção e será confirmado assim que nossa equipe validar.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshBookingStatus()}
              disabled={refreshingStatus}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-sand disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} className={refreshingStatus ? "animate-spin" : ""} />
              Atualizar status
            </button>
          </div>

          {/* 3-Step Live Progress Strip */}
          <div className="mt-6 grid gap-3 border-t border-line pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <Check size={14} />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">1. Pedido registrado</p>
                <p className="text-xs text-ink-soft">Código #{receipt.protocolCode}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  whatsappInitiated
                    ? "bg-emerald-600 text-white"
                    : whatsappClicked
                      ? "bg-wine text-white"
                      : "bg-amber-100 text-amber-800",
                )}
              >
                {whatsappInitiated ? <Check size={14} /> : "2"}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">2. Enviar no WhatsApp</p>
                <p className="text-xs text-ink-soft">
                  {whatsappInitiated
                    ? "Mensagem recebida pelo salão"
                    : whatsappClicked
                      ? "Envie a mensagem aberta no WhatsApp"
                      : "Inicie a conversa para agilizar"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  isConfirmed
                    ? "bg-emerald-600 text-white"
                    : isCancelled
                      ? "bg-rose-600 text-white"
                      : "bg-sand text-ink-soft",
                )}
              >
                {isConfirmed ? <CheckCircle2 size={14} /> : isCancelled ? <XCircle size={14} /> : "3"}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">3. Aprovação da recepção</p>
                <p className="text-xs text-ink-soft">
                  {isConfirmed
                    ? "Confirmado pela equipe"
                    : isCancelled
                      ? "Cancelado pela recepção"
                      : "Em análise pela equipe"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Primary Anti-Spam Client-Initiated WhatsApp Card */}
        {!isCancelled ? (
          <section className="rounded-3xl border border-emerald-200 bg-paper p-6 sm:p-8">
            <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
              <div className="space-y-3">
                <p className="text-xs font-semibold text-emerald-700">
                  Próximo passo recomendado
                </p>
                <h3 className="font-display text-xl font-semibold text-ink">
                  Envie seu pedido pelo WhatsApp do salão
                </h3>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Ao enviar a mensagem pronta abaixo pelo seu WhatsApp, você libera a conversa diretamente com{" "}
                  <strong className="text-ink">{receipt.salonName}</strong> e garante o recebimento da aprovação e dos
                  lembretes do seu horário sem bloqueios.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {receipt.whatsappUrl ? (
                    <a
                      href={receipt.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setWhatsappClicked(true)}
                      className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.98]"
                    >
                      <MessageCircle size={18} />
                      Enviar confirmação no WhatsApp
                    </a>
                  ) : null}

                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-line bg-white px-4 py-3 text-sm font-medium text-ink transition hover:bg-sand"
                  >
                    {copiedMsg ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                    {copiedMsg ? "Mensagem copiada" : "Copiar mensagem"}
                  </button>
                </div>

                {!receipt.whatsappUrl ? (
                  <p className="text-xs text-ink-soft">
                    Este salão ainda não configurou um número direto de WhatsApp. Copie a mensagem acima ou aguarde o
                    retorno da recepção.
                  </p>
                ) : null}
              </div>

              {receipt.whatsappQrDataUrl ? (
                <div className="hidden flex-col items-center rounded-2xl border border-line bg-sand/40 p-4 text-center md:flex">
                  <img
                    src={receipt.whatsappQrDataUrl}
                    alt="QR Code para enviar mensagem no WhatsApp do salão"
                    className="h-36 w-36 rounded-xl bg-white p-1.5"
                  />
                  <p className="mt-2.5 max-w-[160px] text-[11px] leading-snug text-ink-soft">
                    No computador? Aponte a câmera do celular para abrir o WhatsApp
                  </p>
                </div>
              ) : null}
            </div>

            <div className="mt-5 rounded-2xl border border-line bg-sand/35 p-4">
              <p className="text-xs font-medium text-ink-soft">Mensagem pronta para envio</p>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink">
                {receipt.whatsappMessage}
              </pre>
            </div>
          </section>
        ) : null}

        {/* Booking Details Summary */}
        <section className="rounded-3xl border border-line bg-paper p-6">
          <h3 className="text-sm font-semibold text-ink">Resumo do pedido</h3>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-soft">Serviços</dt>
              <dd className="mt-0.5 font-medium text-ink">{receipt.serviceNames.join(" + ")}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-soft">Data e horário</dt>
              <dd className="mt-0.5 font-medium capitalize text-ink tabular-nums">
                {receipt.dateLabel} · {receipt.startTime} às {receipt.endTime}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-soft">Profissional</dt>
              <dd className="mt-0.5 font-medium text-ink">
                {receipt.anyProfessional ? `${receipt.professionalName} (primeira disponível)` : receipt.professionalName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-soft">Valor estimado</dt>
              <dd className="mt-0.5 font-semibold text-ink tabular-nums">
                {formatBRL(receipt.totalPriceCents)} · {minutesToLabel(receipt.totalDurationMin)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <p className="text-xs text-ink-soft">
              {receipt.salonAddress || "Qualquer ajuste de horário pode ser combinado pelo WhatsApp."}
            </p>
            <Button type="button" variant="outline" onClick={resetWizard}>
              Fazer outro agendamento
            </Button>
          </div>
        </section>
      </div>
    );
  }

  // MAIN 3-STEP BOOKING FLOW
  const steps: { id: WizardStep; title: string; subtitle: string }[] = [
    { id: 1, title: "1. Serviços", subtitle: "O que você deseja fazer" },
    { id: 2, title: "2. Dia e horário", subtitle: "Escolha o melhor encaixe" },
    { id: 3, title: "3. Seus dados", subtitle: "Cadastro rápido" },
  ];

  return (
    <div className="space-y-6">
      {/* Stepper Bar */}
      <nav aria-label="Etapas do agendamento" className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-paper p-1.5">
        {steps.map((s) => {
          const isActive = step === s.id;
          const isCompleted =
            (s.id === 1 && selectedServices.length > 0 && step > 1) ||
            (s.id === 2 && Boolean(selectedTime) && step > 2);
          const canJump =
            s.id === 1 ||
            (s.id === 2 && selectedServices.length > 0 && eligiblePros.length > 0) ||
            (s.id === 3 && selectedServices.length > 0 && Boolean(selectedTime));

          return (
            <button
              key={s.id}
              type="button"
              disabled={!canJump && !isActive}
              onClick={() => goToStep(s.id)}
              className={cn(
                "flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-left transition sm:justify-start",
                isActive
                  ? "bg-wine text-white"
                  : isCompleted
                    ? "bg-sand/70 text-ink hover:bg-sand"
                    : "text-ink-soft hover:bg-sand/50 disabled:cursor-not-allowed disabled:opacity-50",
              )}
            >
              {isCompleted ? (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check size={12} />
                </span>
              ) : null}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold sm:text-sm">{s.title}</p>
                <p className={cn("hidden truncate text-[11px] sm:block", isActive ? "text-white/85" : "text-ink-soft")}>
                  {s.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:items-start">
        {/* Main Interactive Column */}
        <div className="rounded-3xl border border-line bg-paper p-5 sm:p-6">
          {step === 1 ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">Escolha o serviço</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Selecione um ou mais serviços para consultar os horários livres na hora.
                  </p>
                </div>
                {selectedServices.length > 0 ? (
                  <span className="text-xs font-medium text-wine tabular-nums">
                    {selectedServices.length} selecionado{selectedServices.length === 1 ? "" : "s"} ·{" "}
                    {minutesToLabel(totalDurationMin)}
                  </span>
                ) : null}
              </div>

              {services.length > 4 ? (
                <div className="relative">
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
                  <Input
                    type="search"
                    value={serviceQuery}
                    onChange={(e) => setServiceQuery(e.target.value)}
                    placeholder="Buscar corte, escova, manicure, coloração..."
                    className="min-h-[46px] pl-10 text-sm"
                  />
                </div>
              ) : null}

              {categories.length > 1 ? (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("ALL")}
                    className={cn(
                      "min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition whitespace-nowrap",
                      categoryFilter === "ALL"
                        ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                        : "bg-sand text-ink-soft hover:text-ink",
                    )}
                  >
                    Todos ({services.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={cn(
                        "min-h-[38px] rounded-xl px-3.5 text-xs font-medium transition whitespace-nowrap",
                        categoryFilter === cat
                          ? "bg-[var(--brand-secondary,#0f172a)] text-white"
                          : "bg-sand text-ink-soft hover:text-ink",
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="space-y-2.5">
                {filteredServices.map((item) => {
                  const checked = selectedServiceIds.includes(item.id);
                  const promo = bestPromotion(promotions, date, "SERVICE", item.id, item.priceCents);
                  const hasPhoto = Boolean(item.imageUrl && !brokenImageIds[item.id]);
                  const safeAccent = /^#[0-9a-f]{6}$/i.test(item.color ?? "") ? item.color! : "#64748b";
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={checked}
                      onClick={() => toggleService(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          toggleService(item.id);
                        }
                      }}
                      className={cn(
                        "group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wine/40 sm:gap-4 sm:p-3.5",
                        checked
                          ? "border-wine bg-wine/[0.04]"
                          : "border-line bg-white hover:border-slate-300 hover:bg-sand/30",
                      )}
                    >
                      {/* Service Photo / Studio Monogram Fallback */}
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-line/80 bg-sand sm:h-24 sm:w-24">
                        {hasPhoto ? (
                          <>
                            <img
                              src={item.imageUrl!}
                              alt={item.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                            />
                            <button
                              type="button"
                              aria-label={`Ampliar foto de ${item.name}`}
                              title="Ampliar foto"
                              onClick={(event) => {
                                event.stopPropagation();
                                setPreviewService(item);
                              }}
                              className="absolute bottom-1.5 right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950/65 text-white opacity-90 backdrop-blur-sm transition hover:bg-slate-950/90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                            >
                              <Expand size={13} />
                            </button>
                          </>
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center text-sm font-semibold tracking-tight text-white/95"
                            style={{ backgroundColor: safeAccent }}
                          >
                            {initials(item.name)}
                          </div>
                        )}
                      </div>

                      {/* Service Info & Unboxed Metadata */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold leading-snug text-ink sm:text-[15px]">
                              {item.name}
                            </p>
                            {item.description ? (
                              <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                                {item.description}
                              </p>
                            ) : null}
                          </div>

                          <div className="shrink-0 text-right tabular-nums">
                            {promo ? (
                              <>
                                <span className="block text-[11px] text-ink-soft line-through">
                                  {formatBRL(item.priceCents)}
                                </span>
                                <span className="text-sm font-semibold text-emerald-700 sm:text-[15px]">
                                  {formatBRL(promo.priceCents)}
                                </span>
                              </>
                            ) : (
                              <span className="text-sm font-semibold text-ink sm:text-[15px]">
                                {formatBRL(item.priceCents)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs text-ink-soft tabular-nums">
                            {minutesToLabel(item.durationMin)}
                            {item.categoryName ? ` · ${item.categoryName}` : ""}
                            {promo ? ` · ${promo.promo.name}` : ""}
                          </p>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 text-xs font-semibold transition whitespace-nowrap",
                              checked ? "text-wine" : "text-ink-soft group-hover:text-ink",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 items-center justify-center rounded border transition",
                                checked
                                  ? "border-wine bg-wine text-white"
                                  : "border-slate-300 bg-white",
                              )}
                            >
                              {checked ? <Check size={11} /> : null}
                            </span>
                            {checked ? "Selecionado" : "Selecionar"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!filteredServices.length ? (
                  <p className="rounded-2xl border border-line bg-white px-4 py-8 text-center text-sm text-ink-soft">
                    Nenhum serviço disponível encontrado{serviceQuery ? ` para "${serviceQuery}"` : ""}.
                  </p>
                ) : null}
              </div>

              {selectedServices.length > 1 && eligiblePros.length === 0 ? (
                <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>
                    Nenhuma profissional realiza todos os serviços selecionados juntos. Remova um item ou faça
                    solicitações separadas.
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">Escolha o dia e horário</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Exibindo horários livres para{" "}
                    <strong className="text-ink">{minutesToLabel(totalDurationMin)}</strong> de atendimento.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink"
                >
                  <ArrowLeft size={14} />
                  Alterar serviços
                </button>
              </div>

              {/* Optional Professional Selector (defaults to Any Available) */}
              {eligiblePros.length > 1 ? (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-ink-soft">Profissional (opcional)</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfessionalId(ANY_PROFESSIONAL_ID);
                        setTime("");
                      }}
                      className={cn(
                        "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition",
                        professionalId === ANY_PROFESSIONAL_ID
                          ? "border-wine bg-wine text-white"
                          : "border-line bg-white text-ink hover:bg-sand/60",
                      )}
                    >
                      <Users size={14} />
                      Qualquer disponível
                    </button>
                    {eligiblePros.map((pro) => {
                      const active = professionalId === pro.id;
                      return (
                        <button
                          key={pro.id}
                          type="button"
                          onClick={() => {
                            setProfessionalId(pro.id);
                            setTime("");
                          }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition",
                            active
                              ? "border-wine bg-wine text-white"
                              : "border-line bg-white text-ink hover:bg-sand/60",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold",
                              active ? "bg-white/20 text-white" : "bg-sand text-ink",
                            )}
                          >
                            {initials(pro.name)}
                          </span>
                          <span>{pro.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Day Picker Strip */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
                    <CalendarDays size={15} className="text-wine" />
                    <span className="capitalize">{formatDayLabel(date)}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="date"
                      aria-label="Escolher outra data"
                      value={date}
                      min={today}
                      max={maxDate}
                      onChange={(e) => {
                        if (e.target.value) selectDate(e.target.value);
                      }}
                      className="h-9 w-auto px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      aria-label="Semana anterior"
                      disabled={pageIndex === 0}
                      onClick={() => setPageIndex((current) => Math.max(0, current - 1))}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-soft transition hover:bg-sand disabled:opacity-40"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Próxima semana"
                      disabled={pageIndex >= totalPages - 1}
                      onClick={() => setPageIndex((current) => Math.min(totalPages - 1, current + 1))}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-ink-soft transition hover:bg-sand disabled:opacity-40"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {visibleDays.map((day) => {
                    const active = day.date === date;
                    const slotCount = visibleAvailabilityCounts ? visibleAvailabilityCounts[day.date] : null;
                    const soldOut = slotCount === 0;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => selectDate(day.date)}
                        className={cn(
                          "flex min-h-[72px] flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center transition tabular-nums",
                          active
                            ? "border-wine bg-wine text-white"
                            : soldOut
                              ? "border-line/60 bg-sand/40 text-ink-soft/60 hover:border-line"
                              : "border-line bg-white text-ink hover:border-wine/50 hover:bg-sand/40",
                        )}
                      >
                        <span className={cn("text-[10px] font-medium", active ? "text-white/85" : "text-ink-soft")}>
                          {day.isToday ? "Hoje" : day.weekdayShort}
                        </span>
                        <span className="mt-0.5 text-base font-bold">{day.dayNumber}</span>
                        <span className={cn("text-[10px]", active ? "text-white/85" : "text-ink-soft")}>
                          {slotCount !== null ? (soldOut ? "Lotado" : `${slotCount}h`) : day.monthShort}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Period-Grouped Time Slots */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">Horários disponíveis</span>
                  {selectedTime ? (
                    <span className="text-xs font-semibold text-wine tabular-nums">
                      Selecionado: {selectedTime} às {formatSlotEndTime(selectedTime, totalDurationMin)}
                    </span>
                  ) : null}
                </div>

                {loadingDate === date ? (
                  <p className="rounded-2xl border border-line bg-sand/30 px-4 py-6 text-center text-sm text-ink-soft">
                    Consultando disponibilidade da agenda...
                  </p>
                ) : groupedSlots.length > 0 ? (
                  <div className="space-y-4">
                    {groupedSlots.map((group) => (
                      <div key={group.period} className="space-y-2">
                        <p className="text-xs font-semibold text-ink-soft">
                          {group.label} · {group.slots.length} horário{group.slots.length === 1 ? "" : "s"}
                        </p>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                          {group.slots.map((slot) => {
                            const isSelected = slot.start === selectedTime;
                            return (
                              <button
                                key={slot.start}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                  setTime(slot.start);
                                  setError(null);
                                }}
                                className={cn(
                                  "flex min-h-[52px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition tabular-nums active:scale-[0.98]",
                                  isSelected
                                    ? "border-wine bg-wine text-white"
                                    : "border-line bg-white text-ink hover:border-wine/50 hover:bg-sand/40",
                                )}
                              >
                                <span className="text-sm font-semibold">{slot.start}</span>
                                <span className={cn("text-[10px]", isSelected ? "text-white/85" : "text-ink-soft")}>
                                  até {slot.end}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950">
                    <p className="font-semibold">
                      Sem horário livre de {minutesToLabel(totalDurationMin)} neste dia.
                    </p>
                    <p className="mt-1 text-xs text-amber-900/90">
                      Selecione outro dia na faixa acima ou escolha &ldquo;Qualquer disponível&rdquo; para ver mais
                      opções.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">Cadastro rápido</h2>
                  <p className="mt-1 text-sm text-ink-soft">
                    Informe seus dados para enviarmos a solicitação para análise da recepção.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-ink"
                >
                  <ArrowLeft size={14} />
                  Trocar horário
                </button>
              </div>

              {/* Honeypot field hidden from human users */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome completo">
                  <Input
                    name="name"
                    required
                    maxLength={120}
                    autoComplete="name"
                    placeholder="Como devemos te chamar?"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="min-h-[46px]"
                  />
                </Field>
                <Field label="WhatsApp (com DDD)">
                  <Input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    placeholder="(11) 99999-9999"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(formatPhoneMaskBR(e.target.value))}
                    className="min-h-[46px] tabular-nums"
                  />
                </Field>
              </div>

              <Field label="E-mail (opcional)">
                <Input
                  name="email"
                  type="email"
                  maxLength={120}
                  autoComplete="email"
                  placeholder="voce@email.com"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="min-h-[46px]"
                />
              </Field>

              <Field label="Observação para a recepção (opcional)">
                <textarea
                  name="notes"
                  rows={3}
                  maxLength={300}
                  placeholder="Ex.: cabelo comprido, alergia a algum produto, preferência de atendimento..."
                  value={clientNotes}
                  onChange={(e) => setClientNotes(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/70 focus:border-wine"
                />
              </Field>

              <div className="rounded-2xl border border-line bg-sand/40 px-4 py-3.5 text-xs leading-relaxed text-ink-soft">
                <p className="font-semibold text-ink">Como funciona a confirmação</p>
                <p className="mt-1">
                  Ao solicitar, seu horário fica reservado para <strong className="text-ink">análise da recepção</strong>
                  {hasSalonWhatsApp
                    ? ". Na próxima tela você terá um botão direto para enviar a mensagem pronta no WhatsApp do salão e acompanhar a aprovação por lá."
                    : ". A recepção conferirá o pedido e entrará em contato para confirmar."}
                </p>
              </div>

              <div className="hidden pt-2 lg:block">
                <Button type="submit" disabled={pending} className="min-h-[50px] w-full text-sm font-semibold">
                  {pending ? "Enviando solicitação..." : "Solicitar agendamento"}
                </Button>
              </div>
            </form>
          ) : null}
        </div>

        {/* Sticky Desktop Summary Rail */}
        <aside className="hidden rounded-3xl border border-line bg-paper p-5 lg:sticky lg:top-6 lg:block">
          <h3 className="text-sm font-semibold text-ink">Resumo do agendamento</h3>

          {selectedServices.length > 0 ? (
            <div className="mt-4 space-y-3">
              <ul className="space-y-2.5">
                {selectedServices.map((svc) => {
                  const showThumb = Boolean(svc.imageUrl && !brokenImageIds[svc.id]);
                  return (
                    <li key={svc.id} className="flex items-center justify-between gap-2.5 text-sm">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {showThumb ? (
                          <img
                            src={svc.imageUrl!}
                            alt={svc.name}
                            referrerPolicy="no-referrer"
                            onError={() => setBrokenImageIds((prev) => ({ ...prev, [svc.id]: true }))}
                            className="h-9 w-9 shrink-0 rounded-lg border border-line object-cover"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{svc.name}</p>
                          <p className="text-xs text-ink-soft tabular-nums">{minutesToLabel(svc.durationMin)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remover ${svc.name}`}
                        onClick={() => toggleService(svc.id)}
                        className="rounded-lg p-1 text-ink-soft transition hover:bg-sand hover:text-wine"
                      >
                        <X size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="space-y-1.5 border-t border-line pt-3 text-xs text-ink-soft">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <User size={13} />
                    Profissional
                  </span>
                  <span className="font-medium text-ink">
                    {activeSpecificProfessional ? activeSpecificProfessional.name : "Qualquer disponível"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={13} />
                    Data
                  </span>
                  <span className="font-medium capitalize text-ink">{formatDayLabel(date)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={13} />
                    Horário
                  </span>
                  <span className="font-medium text-ink tabular-nums">
                    {selectedTime
                      ? `${selectedTime} – ${formatSlotEndTime(selectedTime, totalDurationMin)}`
                      : "A escolher"}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-xs text-ink-soft">Total estimado</span>
                <div className="text-right tabular-nums">
                  {selectedPricing.discountCents > 0 ? (
                    <span className="block text-xs text-emerald-700">
                      Economia de {formatBRL(selectedPricing.discountCents)}
                    </span>
                  ) : null}
                  <span className="text-lg font-bold text-ink">{formatBRL(selectedPricing.totalFinalCents)}</span>
                </div>
              </div>

              <div className="pt-2">
                {step === 1 ? (
                  <Button
                    type="button"
                    disabled={selectedServices.length === 0 || eligiblePros.length === 0}
                    onClick={() => goToStep(2)}
                    className="min-h-[48px] w-full"
                  >
                    Ver horários disponíveis
                    <ArrowRight size={16} />
                  </Button>
                ) : step === 2 ? (
                  <Button
                    type="button"
                    disabled={!selectedTime}
                    onClick={() => goToStep(3)}
                    className="min-h-[48px] w-full"
                  >
                    Continuar para cadastro
                    <ArrowRight size={16} />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled={pending}
                    onClick={handleSubmit}
                    className="min-h-[48px] w-full"
                  >
                    {pending ? "Enviando solicitação..." : "Solicitar agendamento"}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Selecione um ou mais serviços à esquerda para consultar os horários livres no {salon}.
            </p>
          )}
        </aside>
      </div>

      {/* Compact Mobile Bottom Action Bar (<= 15% viewport height) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            <p className="text-sm font-bold text-ink">
              {selectedServices.length > 0 ? formatBRL(selectedPricing.totalFinalCents) : "Selecione um serviço"}
            </p>
            <p className="truncate text-xs text-ink-soft">
              {selectedServices.length > 0
                ? selectedTime
                  ? `${minutesToLabel(totalDurationMin)} · ${selectedTime}`
                  : `${selectedServices.length} item${selectedServices.length === 1 ? "" : "s"} · ${minutesToLabel(totalDurationMin)}`
                : `Horários livres em ${salon}`}
            </p>
          </div>

          {step === 1 ? (
            <Button
              type="button"
              disabled={selectedServices.length === 0 || eligiblePros.length === 0}
              onClick={() => goToStep(2)}
              className="min-h-[46px] shrink-0 px-5 whitespace-nowrap"
            >
              Ver horários
              <ArrowRight size={16} />
            </Button>
          ) : step === 2 ? (
            <Button
              type="button"
              disabled={!selectedTime}
              onClick={() => goToStep(3)}
              className="min-h-[46px] shrink-0 px-5 whitespace-nowrap"
            >
              Continuar
              <ArrowRight size={16} />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={pending}
              onClick={handleSubmit}
              className="min-h-[46px] shrink-0 px-5 whitespace-nowrap"
            >
              {pending ? "Enviando..." : "Solicitar"}
            </Button>
          )}
        </div>
      </div>

      {/* Service Photo Lightbox */}
      {previewService && previewService.imageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Foto do serviço ${previewService.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
          onClick={() => setPreviewService(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl bg-paper shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative aspect-[4/3] w-full bg-sand">
              <img
                src={previewService.imageUrl}
                alt={previewService.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                aria-label="Fechar foto"
                onClick={() => setPreviewService(null)}
                className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/65 text-white backdrop-blur-sm transition hover:bg-slate-950/90"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-semibold text-ink">{previewService.name}</h3>
                  <p className="mt-0.5 text-xs text-ink-soft tabular-nums">
                    {minutesToLabel(previewService.durationMin)}
                    {previewService.categoryName ? ` · ${previewService.categoryName}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-base font-bold text-ink tabular-nums">
                  {formatBRL(previewService.priceCents)}
                </span>
              </div>
              {previewService.description ? (
                <p className="text-xs leading-relaxed text-ink-soft">{previewService.description}</p>
              ) : null}
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setPreviewService(null)}>
                  Fechar
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    toggleService(previewService.id);
                    setPreviewService(null);
                  }}
                >
                  {selectedServiceIds.includes(previewService.id)
                    ? "Remover serviço"
                    : "Selecionar serviço"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
