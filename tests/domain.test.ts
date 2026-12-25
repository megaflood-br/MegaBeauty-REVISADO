import { describe, expect, it } from "vitest";
import {
  buildPlatformJsonLd,
  parsePlatformSeo,
  sanitizeCustomMetaTags,
  sanitizeEmbedScripts,
  sanitizeTrackingId,
  serializePlatformSeo,
  serializeSafeJsonLd,
} from "@/lib/platform-seo";
import {
  buildMarketingHandoffReply,
  buildMarketingLineSystemPromptAddon,
  buildOfficialWhatsAppHandoffLink,
  computeEffectiveDailyLimit,
  defaultMarketingWhatsAppConfig,
  evaluateMarketingLineScope,
  findOutOfScopeMarketingServices,
  isMarketingOptOutMessage,
  parseMarketingQueueHealth,
  parseMarketingWhatsAppConfig,
  pruneDisconnects24h,
  randomHumanDelayMs,
  resolveOfficialWhatsAppDigits,
  serializeMarketingWhatsAppConfig,
} from "@/lib/whatsapp-marketing-line";
import {
  asksClinicalOrSensitiveQuestion,
  asksServiceDetails,
  formatServiceKnowledgeForPrompt,
  formatSingleServiceKnowledge,
  isServiceKnowledgeActive,
  parseServiceKnowledge,
  serializeServiceKnowledge,
  suggestServiceKnowledgeTemplate,
} from "@/lib/service-knowledge";
import { marketingInstanceNameForTenant } from "@/lib/integrations";
import {
  aggregateConsumedProducts,
  calculateAssistantCommission,
  calculateCommission,
  computeCommissionDeductions,
  consumedProductCents,
  availableCommission,
  formatAdminFeePct,
  formatCommissionReceiptText,
  parseAdminFeePctToBps,
  parseProfessionalCommissionSettings,
  proratePaymentFeeCents,
  resolveCommissionRecordFinancials,
  serializeProfessionalCommissionSettings,
  sumCommissions,
} from "@/lib/commissions";
import {
  filterServicesForProfessional,
  hasConflict,
  professionalPerformsService,
  validateScheduleBlockWindow,
} from "@/lib/appointments";
import {
  costPerOutputUnitCents,
  formatEquivalentUnits,
  formatStockQty,
  isLowStock,
  nextStock,
  stockQtyToUnits,
  unitsToStockQty,
} from "@/lib/stock";
import {
  answerAssistantIntent,
  answerFreeSlots,
  answerLowStock,
  assistantIntent,
  formatAssistantContext,
  formatLowStockLine,
  freeSlotsForProfessional,
  lowStockProducts,
  matchProfessional,
  mentionedPerson,
} from "@/lib/assistant";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { slugify, formatPhoneBR, displayPhoneBR, HIDDEN_PHONE_LABEL } from "@/lib/utils";
import {
  aggregateStockReversal,
  allocatePayments,
  collectLinkedAppointmentIds,
  comandaTotal,
  computeReopenedBalances,
  deleteComandaGuards,
  paymentChange,
  reopenComandaGuards,
  resolveLinkedComanda,
  selectAppointmentsToGroupForComanda,
} from "@/lib/comandas";
import { centsToPoints, defaultCashbackConfig, earnCashbackCents, maxRedeemCents, pointsToCents } from "@/lib/cashback";
import { parseSettingsTab, settingsPath } from "@/lib/settings";
import {
  ALL_RESET_SCOPES,
  dependencyReasons,
  expandResetScopes,
  isValidResetConfirmation,
  normalizeResetScopes,
  OPERATIONAL_RESET_SCOPES,
} from "@/lib/data-reset";
import {
  DEFAULT_SYSTEM_AGENDA_COLORS,
  isLightHexColor,
  normalizeAgendaColorsConfig,
  parseAgendaColorsConfig,
  resolveAppointmentColor,
  resolveBlockColor,
  serializeAgendaColorsConfig,
} from "@/lib/agenda-colors";
import {
  appointmentStatusTrigger,
  CAMPAIGN_CATALOG,
  campaignPreferredLine,
  isPromotionalCampaignTrigger,
  normalizeCampaignTrigger,
  normalizeWhatsAppPhone,
  parseWhatsAppTab,
  renderCampaignTemplate,
  toEvolutionNumber,
  whatsappPhoneCandidates,
  evolutionSendFailure,
} from "@/lib/whatsapp-campaigns";
import { CLIENT_IMPORT_HEADERS, compactImportTable, mapClientImportRows, normalizeImportPhone, parseImportDate } from "@/lib/client-import";
import { parseImportResponse } from "@/lib/client-import-response";
import { matchesClientSearch } from "@/lib/client-search";
import { clientDeleteCopy, parseClientIds } from "@/lib/client-delete";
import { calendarDate, calendarMonth, daysBetween, eachCalendarDate, formatMonthLabel, formatTime, minutesInTz, minutesToLabel, monthStartEnd, parseHHmm, shiftCalendarDate, shiftCalendarMonth, zonedDateTime } from "@/lib/dates";
import { buildClientMetrics } from "@/lib/client-metrics";
import { financeOrigin, financeTitular } from "@/lib/finance";
import {
  averageTicket,
  bucketAppointmentStatus,
  buildLast7DaysRevenue,
  buildMovementHeat,
  buildProfessionalOfTheDay,
  buildTodayOverview,
  conversionRate,
  heatHours,
  movementEventParts,
  percentDelta,
  previousPeriod,
  rankProfessionals,
} from "@/lib/dashboard";
import { accountBalanceDelta, availableAt, feeCents, netAmountCents, settlementLabel, summarizeAccountBalances } from "@/lib/ledger";
import {
  canChangeSupplierOrder,
  canReceiveSupplierOrder,
  orderLineCents,
  orderTotalCents,
  parseOrderQty,
  parseSupplierPayMethods,
  quoteSupplierFulfillment,
  serializeSupplierPayMethods,
  supplierOrderStatusLabel,
} from "@/lib/supplier-market";
import { parseServedCities, resolveCityLabel, supplierServesSalon } from "@/lib/br-cities";
import { applySupplierPromo, bundlePayableQty } from "@/lib/supplier-promo";
import { buildLowStockAlerts, productsLookAlike } from "@/lib/supplier-alerts";
import {
  anamnesisAreasFromText,
  anamnesisDocumentItems,
  anamnesisInviteMessage,
  anamnesisInvitePath,
  anamnesisInviteUrl,
  collectAlerts,
  createAnamnesisInviteToken,
  DEFAULT_ANAMNESIS_FORMS,
  formAllowedByAreas,
  formatAnamnesisAnswer,
  missingRequired,
  parseQuestions,
  professionalAnamnesisAreas,
  sanitizeAnamnesisToken,
  serializeQuestions,
} from "@/lib/anamnesis";
import { homePath, isPlatformAdmin } from "@/lib/auth";
import { brandLogoSrc, SYSTEM_LOGO, SYSTEM_LOGO_DARK } from "@/lib/branding";
import {
  commissionCents,
  conversionRate as partnerConversionRate,
  firstTouchPartnerId,
  hostSlugFromHost,
  isPublicBrandPath,
  parseCommissionPercent,
  partnerBrandIsLive,
  partnerAffiliatePath,
  partnerAffiliateUrl,
  partnerCustomUrl,
  partnerHostCandidates,
  partnerLandingPath,
  partnerRefForBrand,
  shouldApplyPartnerBrand,
  partnerSlugFromPath,
  partnerSubdomainUrl,
  parseLandingFeatures,
  resolveHqLanding,
  resolvePartnerLanding,
  sanitizePartnerHost,
  sanitizePartnerSlug,
  summarizePartnerLedger,
} from "@/lib/partners";
import { nextCommissionStatusAfterRefund, shouldCreateReversal } from "@/lib/partner-commission";
import { getPitchDeck, listPitchDecks, megaWhatsAppHref, PITCH_CTA_LABEL, pitchDeckSlugs } from "@/lib/pitch-decks";
import { publicAppOrigin } from "@/lib/public-url";
import { LANDING_CATALOG, LANDING_STEPS, landingCatalogTitles } from "@/lib/landing-catalog";
import { TENANT_STATUS_LABEL } from "@/lib/constants";
import { featuresFromText, formatPlanPrice, nextPlanSlug, parsePlanFeatures, planLabel, serializePlanFeatures } from "@/lib/plans";
import {
  formatSupportWhen,
  isPresenceOnline,
  nextTicketNumberFromLast,
  reopenOnSalonReply,
  shouldExpireRinging,
  supportSide,
  ticketUnreadFor,
} from "@/lib/support";
import {
  EVOLUTION_WEBHOOK_EVENTS,
  evolutionWebhookKind,
  extractEvolutionInstance,
  extractEvolutionMessageId,
  extractEvolutionNumber,
  extractInboundText,
  extractPhone,
  extractQrBase64,
  extractWebhookMessagePayloads,
  isEvolutionConfigured,
  isEvolutionFromMe,
  parseEvolutionState,
} from "@/lib/evolution";
import { evolutionWebhookToken, verifyEvolutionWebhookAuth } from "@/lib/evolution-webhook-auth";
import {
  DEFAULT_RECEPTIONIST,
  RECEPTIONIST_FEATURES,
  asksAvailability,
  asksOwnAppointments,
  asksPrices,
  buildReceptionistSystemPrompt,
  findActiveRequestedProfessional,
  formatClientAppointmentsForPrompt,
  formatReceptionistCatalog,
  hasClientConfirmedServiceInTurn,
  localReceptionistReply,
  looksLikeBookingConfirmationClaim,
  matchCatalogProfessional,
  matchCatalogService,
  normalizeReceptionist,
  resolveAvailabilityIntentFromMessages,
  sliceActiveBookingHistory,
  wantsCancelOrReschedule,
  wantsHumanHandover,
} from "@/lib/receptionist";
import { formatAppointmentStatusMessage } from "@/lib/appointment-status-notify";
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/constants";
import {
  contiguousSlotsForDuration,
  formatAvailabilityForPrompt,
  formatAvailabilitySlots,
  parseExplicitDurationMin,
  parseRequestedDate,
  parseRequestedTime,
} from "@/lib/receptionist-availability";
import { buildReceptionistHistory } from "@/lib/receptionist-runtime";
import {
  PUBLIC_BOOKING_MAX_DAYS,
  buildUpcomingBookingDays,
  calculateSelectedServicesTotals,
  filterEligibleProfessionals,
  formatSlotEndTime,
  isContiguousBlockAvailable,
  isDateInBookingWindow,
  publicBookingRange,
  publicBookingSlotOptions,
  publicBookingSlotsForDate,
} from "@/lib/booking-availability";
import {
  fillPopText,
  matchServicePop,
  popDisclaimer,
  popPublicPath,
  popPublicUrl,
  absolutePopUrl,
  popSignerLabel,
  effectivePopSigner,
  salonCompany,
  uniquePopSlug,
  POP_CATALOG,
} from "@/lib/pops";
import {
  compareDocuments,
  documentFileHref,
  documentationPath,
  documentValidity,
  downloadFileName,
  kindForTab,
  parseDocumentKind,
  parseDocumentationTab,
} from "@/lib/documentation";
import {
  clientHasTag,
  isEligibleMarketingClient,
  isInactiveSince,
  isMarketingReply,
  marketingLane,
  nextCampaignStatus,
  parseMarketingTab,
  marketingPath,
  atendimentoPath,
  parseRecipientIds,
  phonesMatch,
  pickMarketingAudience,
  renderMarketingBody,
  summarizeMarketing,
} from "@/lib/marketing";
import { brandFromPartner, brandTheme, mixHex, parseHexColor, resolveSystemPrimary, SYSTEM_PRIMARY } from "@/lib/branding";
import { evolutionWebhookUrl, instanceNameForTenant, maskSecret, metaWebhookUrl, parseIntegrationTab } from "@/lib/integrations";
import {
  extractMetaInbound,
  isMetaConfigured,
  metaGraphUrl,
  metaSignatureOk,
  metaVerifyChallenge,
  normalizeWhatsAppProvider,
} from "@/lib/whatsapp-meta";
import { isSalonWhatsAppConnected } from "@/lib/whatsapp-send";
import {
  BOT_PAUSE_HOURS,
  HUMAN_TYPING_DELAY_MS,
  botPausedUntilFromNow,
  isConfirmReply,
  isConversationBotPaused,
  looksLikeReminderPrompt,
  spin,
  typingDelayMs,
} from "@/lib/whatsapp-copy";
import { currentForMetric, expectedPacePct, goalProgress, professionalFacts, summarizeGoalStatuses } from "@/lib/goals";
import {
  canAssignTenantRole,
  canEditTenantUser,
  isValidUserEmail,
  parseTenantRole,
  wouldRemoveLastOwner,
  wouldRemoveLastPlatformAdmin,
} from "@/lib/users";
import {
  DASHBOARD_WIDGET_FLAGS,
  agendaScopeLabel,
  allowedNavHrefs,
  canAccess,
  canBlockAgendaSlots,
  canManageCommissions,
  canReopenComandas,
  canViewAllAgenda,
  canViewAllAnamnesis,
  canViewAllCommissions,
  canViewAllGoals,
  moduleFromPath,
  phonesScopeLabel,
  resolveAccess,
  resolveDashboardWidgets,
  roleDefaultGrants,
  sanitizeGrants,
  serializeAccess,
  shouldHidePhones,
} from "@/lib/permissions";
import {
  buildOnboardingState,
  buildPartnerOnboardingState,
  buildSupplierOnboardingState,
  canRunOnboardingTour,
  isLocationMatchingStep,
  normalizeTourStatus,
} from "@/lib/onboarding";
import {
  applyCatalogPrice,
  bestPromotion,
  parseWeekdays,
  promoPriceCents,
  weekdayFromCalendarDate,
  weekdayHeat,
} from "@/lib/promotions";
import {
  accessKeyCheckDigit,
  amountForKind,
  buildAccessKey,
  formatCnpj,
  isValidCnpj,
  suggestKinds,
  taxCentsForKind,
} from "@/lib/fiscal";
import {
  companyPayload,
  contoraArtifactPath,
  hasContoraArtifacts,
  mapContoraStatus,
  nationalTaxCode,
  nfseDraftPayload,
  parseIssuerAddress,
  paymentMethodCode,
  taxRegimeFromCrt,
} from "@/lib/contora";
import {
  effectiveClientPackageStatus,
  formatBirthdayLabel,
  isClientPackageExpired,
  matchAvailablePackageItem,
  packageItemDiscountCents,
  packageItemLineTotalCents,
  packageTotalCents,
  type ClientPackageBalanceItem,
} from "@/lib/packages-shared";
import {
  buildImageSearchQuery,
  detectSafeRasterImageMime,
  isPrivateOrReservedIp,
  parseSafePublicHttpsUrl,
} from "@/lib/web-image-search";
import {
  buildSupplierTemplateCsv,
  detectSupplierColumnMapping,
  mapSupplierTableRows,
  mergeSupplierImportDrafts,
  parseNfeXml,
  parseSupplierPriceCents,
  supplierProductMatchKey,
} from "@/lib/supplier-import";
import {
  choosePartnerLogoUrl,
  computeLogoPlacementRect,
  detectAllowedMarketingMedia,
  renderMarketingCaption,
  sanitizeDownloadFilename,
} from "@/lib/marketing-drive";

describe("comissões", () => {
  it("usa percentual do serviço quando existe", () => {
    expect(calculateCommission({ priceCents: 10000, professionalPct: 40, servicePct: 50 })).toEqual({
      percent: 50,
      amountCents: 5000,
    });
  });

  it("cai no percentual do profissional", () => {
    expect(calculateCommission({ priceCents: 8000, professionalPct: 45 })).toEqual({
      percent: 45,
      amountCents: 3600,
    });
  });

  it("separa pendente e pago", () => {
    expect(
      sumCommissions([
        { amountCents: 1000, status: "PENDING" },
        { amountCents: 2500, status: "PAID" },
      ]),
    ).toEqual({ total: 3500, paid: 2500, pending: 1000 });
  });

  it("abate produtos e custo extra do disponível", () => {
    expect(consumedProductCents([{ quantity: 0.2, costCents: 9150 }])).toBe(1830);
    expect(
      availableCommission({
        amountCents: 7350,
        extraCostCents: 200,
        consumedCents: 183,
      }),
    ).toBe(6967);
    expect(availableCommission({ amountCents: 60, extraCostCents: 200 })).toBe(-140);
  });
});

describe("agenda", () => {
  it("detecta conflito no mesmo horário", () => {
    const start = new Date("2026-08-26T12:00:00");
    const end = new Date("2026-08-26T13:00:00");
    expect(
      hasConflict({ start, end }, [{ id: "a", start: new Date("2026-08-26T12:30:00"), end: new Date("2026-08-26T13:30:00") }]),
    ).toBe(true);
  });

  it("ignora o próprio agendamento na edição", () => {
    const start = new Date("2026-08-26T12:00:00");
    const end = new Date("2026-08-26T13:00:00");
    expect(hasConflict({ id: "a", start, end }, [{ id: "a", start, end }])).toBe(false);
  });
});

describe("estoque", () => {
  it("baixa e entra estoque", () => {
    expect(nextStock(10, "OUT", 2)).toBe(8);
    expect(nextStock(10, "IN", 5)).toBe(15);
    expect(nextStock(10, "ADJUST", 3)).toBe(3);
  });

  it("marca estoque mínimo", () => {
    expect(isLowStock(2, 4)).toBe(true);
    expect(isLowStock(8, 4)).toBe(false);
    expect(isLowStock(1, 0)).toBe(true);
    expect(isLowStock(3, 0)).toBe(false);
  });

  it("formata quantidade com unidade", () => {
    expect(formatStockQty(1, "un")).toBe("1 unidade");
    expect(formatStockQty(3, "un")).toBe("3 unidades");
    expect(formatStockQty(100, "ml")).toBe("100 ml");
  });
});

describe("assistente", () => {
  const products = [
    { name: "Tintura 6.0", stock: 1, minStock: 4, unit: "un" },
    { name: "Shampoo", stock: 12, minStock: 4, unit: "un" },
    { name: "Algodão", stock: 0, minStock: 2, unit: "un" },
  ];

  it("reconhece pergunta de estoque baixo e lista os produtos", () => {
    expect(assistantIntent("qual produto esta em baixa no estoque?")).toBe("low_stock");
    expect(assistantIntent("Quais produtos estão em baixa?")).toBe("low_stock");
    expect(assistantIntent("Como recuperar clientes inativos?")).toBe("general");
    expect(lowStockProducts(products).map((item) => item.name)).toEqual(["Algodão", "Tintura 6.0"]);
    expect(answerLowStock(products)).toContain("Algodão");
    expect(answerLowStock(products)).toContain("Tintura 6.0");
    expect(answerLowStock(products)).not.toMatch(/verificar a lista|olhar no estoque/i);
    expect(formatLowStockLine(products[0])).toContain("Tintura 6.0");
  });

  it("monta contexto com os nomes em baixa e responde a intenção", () => {
    const snapshot = {
      salon: "Studio Aurora",
      dayLabel: "hoje",
      revenueCents: 15000,
      occupancy: 40,
      noShows: 1,
      appointments: [{ time: "09:00", end: "10:00", client: "Ana", professional: "Bruno", status: "Confirmado" }],
      products,
      professionals: [
        { name: "Bruno", appointmentsToday: 1, workStart: "09:00", workEnd: "19:00", freeSlots: ["11:00"] },
        { name: "Camila", appointmentsToday: 0, workStart: "09:00", workEnd: "19:00", freeSlots: ["09:00"] },
      ],
    };
    expect(formatAssistantContext(snapshot)).toContain("Tintura 6.0");
    expect(formatAssistantContext(snapshot)).toContain("Bruno");
    expect(answerAssistantIntent("low_stock", snapshot)).toContain("Algodão");
    expect(answerAssistantIntent("idle_team", snapshot)).toContain("Camila");
    expect(answerAssistantIntent("revenue", snapshot)).toContain("R$");
    expect(answerAssistantIntent("general", snapshot)).toBe("");
  });

  it("responde horário livre da profissional sem dizer que não tem a informação", () => {
    const names = ["Kelly Souza", "Cami"];
    expect(assistantIntent("tem horário disponível na agenda da Kelly?", names)).toBe("free_slot");
    expect(assistantIntent("a Kelly tem disponibilidade hoje?", names)).toBe("free_slot");
    expect(assistantIntent("agenda da Kelly", names)).toBe("free_slot");
    expect(assistantIntent("a Kelly está livre?", names)).toBe("free_slot");
    expect(assistantIntent("como está a agenda hoje?", ["Ana Souza", "Kelly Souza"])).toBe("today_agenda");
    expect(matchProfessional("como está a agenda hoje?", [
      { name: "Ana Souza", appointmentsToday: 0, workStart: "09:00", workEnd: "19:00", freeSlots: ["09:00"] },
    ])).toBeNull();
    expect(mentionedPerson("tem horário disponível na agenda de hoje")).toBe("");
    expect(mentionedPerson("tem horário na agenda da Kelly")).toBe("kelly");

    const snapshot = {
      salon: "Studio Aurora",
      dayLabel: "hoje",
      revenueCents: 0,
      occupancy: 20,
      noShows: 0,
      appointments: [{ time: "09:00", end: "10:00", client: "Ana", professional: "Kelly Souza", status: "Confirmado" }],
      products,
      professionals: [
        {
          name: "Kelly Souza",
          nickname: "Kelly",
          appointmentsToday: 1,
          workStart: "09:00",
          workEnd: "19:00",
          freeSlots: ["10:00", "10:30", "11:00", "14:00"],
        },
        {
          name: "Camila Ferreira",
          nickname: "Cami",
          appointmentsToday: 0,
          workStart: "09:00",
          workEnd: "19:00",
          freeSlots: ["09:00", "09:30"],
        },
      ],
    };

    expect(matchProfessional("agenda da Kelly", snapshot.professionals)?.name).toBe("Kelly Souza");
    expect(matchProfessional("tem horário com a Cami", snapshot.professionals)?.name).toBe("Camila Ferreira");
    const answer = answerFreeSlots(snapshot, "tem horário disponível na agenda da Kelly?");
    expect(answer).toContain("Kelly Souza");
    expect(answer).toContain("10:00");
    expect(answer).toContain("Ana");
    expect(answer).not.toMatch(/não (tenho|tinha) essa informação|abrir a agenda/i);
    expect(formatAssistantContext(snapshot)).toContain("Kelly Souza");
    expect(formatAssistantContext(snapshot)).toContain("10:00");
    expect(answerAssistantIntent("free_slot", snapshot, "tem horário disponível na agenda da Kelly?")).toContain("10:00");
  });

  it("calcula horários livres fora dos ocupados e do passado", () => {
    expect(
      freeSlotsForProfessional({
        openTime: "09:00",
        closeTime: "11:00",
        slotMinutes: 30,
        nowHHmm: "09:10",
        busy: [{ start: "10:00", end: "10:30" }],
      }),
    ).toEqual(["09:30", "10:30"]);
  });
});

describe("helpers", () => {
  it("formata e faz parse de reais", () => {
    expect(formatBRL(12345)).toContain("123,45");
    expect(parseBRLToCents("R$ 1.230,50")).toBe(123050);
  });

  it("gera slug de tenant", () => {
    expect(slugify("Studio Aurora Belém")).toBe("studio-aurora-belem");
  });

  it("formata celular brasileiro", () => {
    expect(formatPhoneBR("11970001111")).toBe("+55 (11) 97000-1111");
    expect(formatPhoneBR("+55 11 97000-1111")).toBe("+55 (11) 97000-1111");
    expect(displayPhoneBR("11970001111", true)).toBe(HIDDEN_PHONE_LABEL);
    expect(displayPhoneBR("11970001111", false)).toBe("+55 (11) 97000-1111");
  });
});

describe("comandas", () => {
  it("soma itens e aplica desconto", () => {
    expect(
      comandaTotal({
        items: [
          { quantity: 1, priceCents: 18000 },
          { quantity: 2, priceCents: 4500 },
        ],
        discountCents: 2000,
      }),
    ).toBe(25000);
  });

  it("abate desconto do item, crédito e cashback", () => {
    expect(
      comandaTotal({
        items: [{ quantity: 1, priceCents: 10000, discountCents: 1000 }],
        discountCents: 500,
        creditCents: 200,
        cashbackCents: 300,
      }),
    ).toBe(8000);
  });

  it("calcula cashback por percentual e limita o resgate", () => {
    const config = defaultCashbackConfig({ enabled: true, earnPct: 10, onProducts: false, maxRedeemPct: 50 });
    expect(
      earnCashbackCents(
        [
          { type: "SERVICE", quantity: 1, priceCents: 10000 },
          { type: "PRODUCT", quantity: 1, priceCents: 5000 },
        ],
        config,
      ),
    ).toBe(1000);
    expect(earnCashbackCents([{ type: "SERVICE", quantity: 1, priceCents: 10000 }], { ...config, enabled: false })).toBe(0);
    expect(maxRedeemCents(10000, config, 8000)).toBe(5000);
    expect(pointsToCents(10, 100)).toBe(1000);
    expect(centsToPoints(1990, 100)).toBe(19);
    expect(parseSettingsTab("cashback")).toBe("cashback");
    expect(parseSettingsTab("fiscal")).toBe("fiscal");
    expect(parseSettingsTab("importar")).toBe("importar");
    expect(parseSettingsTab("whatsapp")).toBe("whatsapp");
    expect(parseSettingsTab("outro")).toBe("salao");
    expect(settingsPath("whatsapp")).toBe("/configuracoes?tab=whatsapp");
    expect(parseWhatsAppTab("campanhas")).toBe("campanhas");
    expect(parseWhatsAppTab("outro")).toBe("inbox");
    expect(parseMarketingTab("inbox")).toBe("listas");
    expect(parseMarketingTab("conexao")).toBe("listas");
    expect(parseMarketingTab("campanhas")).toBe("campanhas");
    expect(parseMarketingTab("outro")).toBe("listas");
    expect(marketingPath("campanhas")).toBe("/marketing?tab=campanhas");
    expect(marketingPath("listas")).toBe("/marketing");
    expect(atendimentoPath("abc")).toBe("/atendimento?c=abc");
    expect(parseHexColor("#FF0447")).toBe("#ff0447");
    expect(parseHexColor("#f47")).toBe("#ff4477");
    expect(parseHexColor("azul")).toBe(SYSTEM_PRIMARY);
    expect(resolveSystemPrimary("#2563EB")).toBe(SYSTEM_PRIMARY);
    expect(resolveSystemPrimary("#00aa88")).toBe("#00aa88");
    expect(mixHex("#ff0447", "#000000", 0.22)).toBe("#c70337");
    expect(brandTheme("#ff0447").wine).toBe("#ff0447");
    expect(brandTheme("#ff0447").wineDeep).toBe("#c70337");
    expect(brandTheme("#ff0447").faviconUrl).toBeNull();
    expect(atendimentoPath()).toBe("/atendimento");
    expect(normalizeCampaignTrigger("APPOINTMENT_CREATED")).toBe("INFORMED");
    expect(CAMPAIGN_CATALOG).toHaveLength(19);
    expect(appointmentStatusTrigger("CONFIRMED")).toBe("APPOINTMENT_CONFIRMED");
    expect(appointmentStatusTrigger("CANCELLED")).toBe("APPOINTMENT_CANCELLED");
    expect(appointmentStatusTrigger("IN_PROGRESS")).toBe("APPOINTMENT_IN_PROGRESS");
    expect(appointmentStatusTrigger("COMPLETED")).toBe("APPOINTMENT_COMPLETED");
    expect(appointmentStatusTrigger("NO_SHOW")).toBe("APPOINTMENT_NO_SHOW");
    expect(CAMPAIGN_CATALOG.find((item) => item.trigger === "REMINDER")?.template).toMatch(/responder com 1/i);
    expect(
      renderCampaignTemplate("Oi {{nome}} no {{salao}}{{profissional}} ({{status}})", {
        nome: "Ana",
        salao: "Aurora",
        profissional: "Bruno",
        status: "Confirmado",
      }),
    ).toBe("Oi Ana no Aurora com Bruno (Confirmado)");
    expect(normalizeWhatsAppPhone("55 11 98552-1672")).toBe("11985521672");
    expect(normalizeWhatsAppPhone("11985521672")).toBe("11985521672");
    expect(whatsappPhoneCandidates("11985521672")).toEqual(["11985521672", "5511985521672"]);
    expect(toEvolutionNumber("11 98552-1672")).toBe("5511985521672");
    expect(evolutionSendFailure(new Error('Evolution API 404: {"message":"not found"}'))).toMatch(
      /não encontrou a conexão/,
    );
    expect(evolutionSendFailure(new Error("timeout"))).toMatch(/timeout/);
    expect(parseClientIds("a, b  a,c")).toEqual(["a", "b", "c"]);
    expect(clientDeleteCopy(1, "one").title).toMatch(/este cliente/);
    expect(clientDeleteCopy(3, "selected").title).toMatch(/3 clientes selecionados/);
    expect(clientDeleteCopy(12, "all").title).toMatch(/12 clientes deste salão/);
    expect(parseIntegrationTab("contora")).toBe("contora");
    expect(parseIntegrationTab("evolution")).toBe("evolution");
    expect(parseIntegrationTab("meta")).toBe("meta");
    expect(parseIntegrationTab("outro")).toBe("openai");
  });

  it("calcula troco e rateia pagamentos no total", () => {
    expect(paymentChange(10000, 15000)).toBe(5000);
    expect(paymentChange(10000, 8000)).toBe(0);
    const allocated = allocatePayments(10000, [{ amountCents: 4000 }, { amountCents: 9000 }]);
    expect(allocated.map((p) => p.appliedCents)).toEqual([4000, 6000]);
  });
});

describe("fuso da agenda", () => {
  it("grava 09:00 de São Paulo como UTC correto", () => {
    expect(zonedDateTime("2026-08-26", "09:00").toISOString()).toBe("2026-08-26T12:00:00.000Z");
  });

  it("lê o relógio do salão, não o do servidor", () => {
    const start = zonedDateTime("2026-08-26", "09:00");
    expect(formatTime(start)).toBe("09:00");
    expect(minutesInTz(start)).toBe(9 * 60);
    expect(parseHHmm("08:00")).toBe(8 * 60);
  });

  it("formata duração em minutos", () => {
    expect(minutesToLabel(15)).toBe("15 min");
    expect(minutesToLabel(90)).toBe("1h 30 min");
  });

  it("navega o dia civil sem virar a data no UTC", () => {
    expect(shiftCalendarDate("2026-08-26", -1)).toBe("2026-08-25");
    expect(calendarDate(zonedDateTime("2026-08-26", "00:30"))).toBe("2026-08-26");
    expect(eachCalendarDate("2026-08-12", "2026-08-14")).toEqual(["2026-08-12", "2026-08-13", "2026-08-14"]);
  });
});

describe("painel do cliente", () => {
  it("soma faturamento e débito das comandas", () => {
    const metrics = buildClientMetrics({
      createdAt: new Date("2026-01-01T12:00:00Z"),
      creditCents: 1500,
      cashbackCents: 400,
      appointments: [
        {
          status: "COMPLETED",
          startAt: new Date("2026-08-01T12:00:00Z"),
          comanda: { id: "c1", status: "CLOSED" },
          items: [{ priceCents: 12000 }],
        },
      ],
      packages: [{ remaining: 3 }, { remaining: 0 }],
      comandas: [
        { status: "CLOSED", discountCents: 0, items: [{ priceCents: 12000, quantity: 1 }] },
        { status: "OPEN", discountCents: 0, items: [{ priceCents: 9000, quantity: 1 }] },
      ],
    });
    expect(metrics.revenueCents).toBe(12000);
    expect(metrics.debitCents).toBe(9000);
    expect(metrics.openPackages).toBe(1);
    expect(metrics.creditCents).toBe(1500);
    expect(daysBetween(new Date("2026-08-01T12:00:00Z"), new Date("2026-08-11T12:00:00Z"))).toBe(10);
  });
});

describe("financeiro", () => {
  it("monta titular e origem da comanda", () => {
    const tx = {
      type: "INCOME",
      category: "comanda",
      description: "Comanda #12",
      supplier: null,
      comanda: { id: "abc", number: 12, client: { name: "Verônica Rodrigues" } },
    };
    expect(financeTitular(tx)).toBe("Verônica Rodrigues");
    expect(financeOrigin(tx)).toEqual({ label: "C#12", href: "/comandas/abc" });
  });
});

describe("ledger", () => {
  it("calcula taxa e líquido em bps", () => {
    expect(feeCents(10000, 536)).toBe(536);
    expect(netAmountCents(10000, 536)).toBe(9464);
    expect(feeCents(10000, 0)).toBe(0);
    expect(netAmountCents(18000, 189)).toBe(17660);
  });

  it("descreve prazo de recebimento", () => {
    expect(settlementLabel(0)).toBe("À vista");
    expect(settlementLabel(1)).toBe("Disponível em 1 dia");
    expect(settlementLabel(2)).toBe("Disponível em 2 dias");
  });

  it("agenda disponibilidade e saldo da conta", () => {
    const day = new Date("2026-08-26T12:00:00Z");
    expect(availableAt(day, 1).toISOString()).toBe("2026-08-27T12:00:00.000Z");
    expect(accountBalanceDelta({ type: "INCOME", netCents: 9464, settled: true })).toBe(9464);
    expect(accountBalanceDelta({ type: "EXPENSE", netCents: 16200, settled: true })).toBe(-16200);
    expect(accountBalanceDelta({ type: "INCOME", netCents: 9464, settled: false })).toBe(0);
  });

  it("soma saldo por conta vinculada à forma de pagamento", () => {
    const rows = summarizeAccountBalances({
      accounts: [
        { id: "caixa", name: "Caixa", details: "Caixa", isDefault: true, active: true, sortOrder: 0 },
        { id: "itau", name: "Itau Emps", details: "", isDefault: false, active: true, sortOrder: 1 },
        { id: "cora", name: "Cora", details: "", isDefault: false, active: true, sortOrder: 2 },
        { id: "cofre", name: "Cofre", details: "", isDefault: false, active: true, sortOrder: 3 },
      ],
      methods: [
        { accountId: "caixa", name: "Dinheiro", active: true },
        { accountId: "itau", name: "CC Elo 1x", active: true },
        { accountId: "itau", name: "Amex", active: true },
        { accountId: "cora", name: "Boleto", active: true },
      ],
      transactions: [
        { accountId: "itau", type: "INCOME", settled: true, netCents: 6656, amountCents: 7000, feeCents: 344 },
        { accountId: "caixa", type: "EXPENSE", settled: true, netCents: 3500, amountCents: 3500 },
        { accountId: "pix", type: "INCOME", settled: true, netCents: 8900, amountCents: 8900 },
      ],
    });
    expect(rows.map((r) => r.name)).toEqual(["Caixa", "Itau Emps", "Cora"]);
    expect(rows[0]).toMatchObject({ settledCents: -3500, methodNames: ["Dinheiro"], expenseCents: 3500 });
    expect(rows[1]).toMatchObject({ settledCents: 6656, incomeCents: 6656, methodNames: ["CC Elo 1x", "Amex"] });
    expect(rows[2]).toMatchObject({ settledCents: 0, methodNames: ["Boleto"] });
  });
});

describe("painel", () => {
  it("calcula variação, conversão e ticket médio", () => {
    expect(percentDelta(113, 100)).toBe(13);
    expect(percentDelta(10, 0)).toBe(100);
    expect(conversionRate(140, 287)).toBe(49);
    expect(averageTicket(1907849, 140)).toBe(13627);
  });

  it("classifica status e monta o ranking", () => {
    expect(bucketAppointmentStatus("PENDING")).toBe("unconfirmed");
    expect(bucketAppointmentStatus("NO_SHOW")).toBe("cancelled");
    expect(bucketAppointmentStatus("CONFIRMED")).toBe("confirmed");
    const ranking = rankProfessionals([
      { professionalId: "b", name: "Bruno", priceCents: 7000 },
      { professionalId: "a", name: "Camila", priceCents: 8000 },
      { professionalId: "a", name: "Camila", priceCents: 38000 },
    ]);
    expect(ranking[0]).toMatchObject({ name: "Camila", services: 2, place: 1, avgCents: 23000 });
    expect(previousPeriod("2026-08-12", "2026-08-26")).toEqual({ from: "2026-07-28", to: "2026-08-11" });
  });

  it("monta o mapa de calor por dia e hora", () => {
    expect(heatHours("08:00", "20:00")).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(movementEventParts(zonedDateTime("2026-10-24", "10:00"))).toEqual({ weekday: 6, hour: 10 });
    const heat = buildMovementHeat(
      [
        { weekday: 6, hour: 10 },
        { weekday: 6, hour: 10 },
        { weekday: 5, hour: 15 },
      ],
      heatHours("08:00", "20:00"),
    );
    expect(heat.days[6].hours.find((cell) => cell.hour === 10)?.count).toBe(2);
    expect(heat.days[5].hours.find((cell) => cell.hour === 15)?.count).toBe(1);
    expect(heat.peak).toMatchObject({ label: "Sáb 10h", count: 2 });
  });
});

describe("usuários do tenant", () => {
  it("valida perfil, e-mail e o último proprietário", () => {
    expect(parseTenantRole("MANAGER")).toBe("MANAGER");
    expect(parseTenantRole("SUPER_ADMIN")).toBeNull();
    expect(canAssignTenantRole("OWNER", "MANAGER")).toBe(true);
    expect(canAssignTenantRole("MANAGER", "OWNER")).toBe(false);
    expect(canEditTenantUser({ role: "MANAGER", userId: "m" }, { id: "o", role: "OWNER" })).toBe(false);
    expect(canEditTenantUser({ role: "OWNER", userId: "o" }, { id: "m", role: "MANAGER" })).toBe(true);
    expect(isValidUserEmail("yuki.t@example.com")).toBe(true);
    expect(isValidUserEmail("invalido")).toBe(false);
    expect(wouldRemoveLastOwner({ currentRole: "OWNER", nextActive: false, ownerCount: 1 })).toBe(true);
    expect(wouldRemoveLastOwner({ currentRole: "OWNER", nextRole: "MANAGER", ownerCount: 2 })).toBe(false);
    expect(wouldRemoveLastPlatformAdmin({ currentRole: "SUPER_ADMIN", nextActive: false, adminCount: 1 })).toBe(true);
    expect(wouldRemoveLastPlatformAdmin({ currentRole: "SUPER_ADMIN", nextActive: false, adminCount: 2 })).toBe(false);
  });
});

describe("permissões do salão", () => {
  it("profissional vê só a própria agenda e o dono vê todas", () => {
    const professional = resolveAccess({ role: "PROFESSIONAL", professionalId: "pro-1" });
    const owner = resolveAccess({ role: "OWNER" });
    const reception = resolveAccess({ role: "RECEPTIONIST" });
    expect(canViewAllAgenda(professional)).toBe(false);
    expect(agendaScopeLabel(professional)).toBe("Só a própria agenda");
    expect(canAccess(professional, "agenda")).toBe(true);
    expect(canAccess(professional, "agenda", "create")).toBe(false);
    expect(canAccess(professional, "agenda", "edit")).toBe(false);
    expect(canAccess(professional, "comandas")).toBe(true);
    expect(canAccess(professional, "comandas", "create")).toBe(false);
    expect(canAccess(professional, "comandas", "edit")).toBe(false);
    expect(canAccess(reception, "agenda", "create")).toBe(true);
    expect(canAccess(reception, "comandas", "create")).toBe(true);
    expect(canAccess(professional, "finance")).toBe(false);
    expect(canAccess(professional, "users")).toBe(false);
    expect(canViewAllAgenda(reception)).toBe(true);
    expect(canViewAllAgenda(owner)).toBe(true);
    expect(owner.isAdmin).toBe(true);
    expect(canAccess(owner, "finance", "remove")).toBe(true);
    expect(canAccess(professional, "commissions")).toBe(true);
    expect(canAccess(professional, "goals")).toBe(true);
    expect(canViewAllGoals(professional)).toBe(false);
    expect(canViewAllGoals(reception)).toBe(false);
    expect(canViewAllGoals(owner)).toBe(true);
    expect(canAccess(professional, "anamnesis")).toBe(true);
    expect(canAccess(professional, "receptionist")).toBe(false);
    expect(canAccess(reception, "receptionist")).toBe(true);
    expect(canAccess(reception, "receptionist", "edit")).toBe(true);
    expect(canViewAllAnamnesis(professional)).toBe(false);
    expect(canViewAllAnamnesis(reception)).toBe(true);
    expect(canViewAllAnamnesis(owner)).toBe(true);
    expect(canManageCommissions(professional)).toBe(false);
    expect(canViewAllCommissions(professional)).toBe(false);
    expect(canManageCommissions(owner)).toBe(true);
    expect(canViewAllCommissions(owner)).toBe(true);
    expect(canManageCommissions(reception)).toBe(false);
    expect(shouldHidePhones(professional)).toBe(true);
    expect(shouldHidePhones(reception)).toBe(false);
    expect(shouldHidePhones(owner)).toBe(false);
    expect(phonesScopeLabel(professional)).toBe("Telefones ocultos");
    expect(phonesScopeLabel(owner)).toBe("Telefones visíveis");
  });

  it("perfil e personalizado substituem o padrão do cargo", () => {
    const profile = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "pro-1",
      profile: {
        id: "p1",
        name: "Recepção extra",
        isAdmin: false,
        grants: serializeAccess({
          admin: false,
          modules: { agenda: { access: true, create: true, edit: true, remove: true, viewAll: true } },
        }),
      },
    });
    expect(profile.profileName).toBe("Recepção extra");
    expect(canViewAllAgenda(profile)).toBe(true);
    const custom = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "pro-1",
      accessJson: serializeAccess({
        admin: false,
        modules: { agenda: { access: true, viewAll: false }, clients: { access: true } },
      }),
    });
    expect(custom.custom).toBe(true);
    expect(canViewAllAgenda(custom)).toBe(false);
    expect(canAccess(custom, "clients")).toBe(true);
    expect(canAccess(custom, "comandas")).toBe(false);
    expect(shouldHidePhones(custom)).toBe(false);
    const hidden = resolveAccess({
      role: "RECEPTIONIST",
      accessJson: serializeAccess({
        admin: false,
        modules: { clients: { access: true, hidePhones: true } },
      }),
    });
    expect(shouldHidePhones(hidden)).toBe(true);
  });

  it("esconde do menu o que não tem acesso", () => {
    expect(moduleFromPath("/permissoes")).toBe("users");
    expect(moduleFromPath("/agenda")).toBe("agenda");
    expect(moduleFromPath("/recepcionista")).toBe("receptionist");
    const professional = resolveAccess({ role: "PROFESSIONAL" });
    expect(allowedNavHrefs(professional, ["/agenda", "/financeiro", "/usuarios", "/clientes", "/recepcionista"])).toEqual([
      "/agenda",
      "/clientes",
    ]);
    expect(allowedNavHrefs(resolveAccess({ role: "RECEPTIONIST" }), ["/recepcionista", "/atendimento"])).toEqual([
      "/recepcionista",
      "/atendimento",
    ]);
    expect(roleDefaultGrants("MANAGER").admin).toBe(false);
    expect(canAccess(resolveAccess({ role: "MANAGER" }), "users", "edit")).toBe(true);
  });

  it("controla blocos do painel principal por permissão e oculta por padrão para colaboradores", () => {
    expect(DASHBOARD_WIDGET_FLAGS).toEqual([
      "showRevenue",
      "showOpenComandas",
      "showAttendances",
      "showUnreadChats",
      "showStockAlerts",
    ]);

    expect(resolveDashboardWidgets(resolveAccess({ role: "OWNER" }))).toEqual({
      revenue: true,
      openComandas: true,
      attendances: true,
      unreadChats: true,
      stockAlerts: true,
    });

    expect(resolveDashboardWidgets(resolveAccess({ role: "MANAGER" }))).toEqual({
      revenue: true,
      openComandas: true,
      attendances: true,
      unreadChats: true,
      stockAlerts: true,
    });

    expect(resolveDashboardWidgets(resolveAccess({ role: "RECEPTIONIST" }))).toEqual({
      revenue: false,
      openComandas: true,
      attendances: true,
      unreadChats: true,
      stockAlerts: true,
    });

    expect(resolveDashboardWidgets(resolveAccess({ role: "PROFESSIONAL", professionalId: "pro-1" }))).toEqual({
      revenue: false,
      openComandas: false,
      attendances: false,
      unreadChats: false,
      stockAlerts: false,
    });

    // Acesso personalizado antigo sem flags de blocos do painel oculta os 5 blocos
    const legacyCustom = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "pro-1",
      accessJson: serializeAccess({
        admin: false,
        modules: {
          dashboard: { access: true },
          agenda: { access: true },
        },
      }),
    });
    expect(resolveDashboardWidgets(legacyCustom)).toEqual({
      revenue: false,
      openComandas: false,
      attendances: false,
      unreadChats: false,
      stockAlerts: false,
    });

    // Ativando blocos específicos no painel personalizado
    const selectiveCustom = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "pro-1",
      accessJson: serializeAccess({
        admin: false,
        modules: {
          dashboard: { access: true, showAttendances: true, showStockAlerts: true },
          agenda: { access: true },
        },
      }),
    });
    expect(resolveDashboardWidgets(selectiveCustom)).toEqual({
      revenue: false,
      openComandas: false,
      attendances: true,
      unreadChats: false,
      stockAlerts: true,
    });

    // Desativando acesso ao painel desliga todos os blocos mesmo se houver flag salva
    const dashboardOff = resolveAccess({
      role: "PROFESSIONAL",
      accessJson: JSON.stringify({
        admin: false,
        modules: {
          dashboard: { access: false, showRevenue: true, showOpenComandas: true },
        },
      }),
    });
    expect(resolveDashboardWidgets(dashboardOff)).toEqual({
      revenue: false,
      openComandas: false,
      attendances: false,
      unreadChats: false,
      stockAlerts: false,
    });

    // sanitizeGrants preserva widget flags apenas no módulo dashboard
    const sanitized = sanitizeGrants({
      dashboard: { access: true, showRevenue: true },
      agenda: { access: true, showRevenue: true },
    });
    expect(sanitized.dashboard?.showRevenue).toBe(true);
    expect(sanitized.agenda?.showRevenue).toBeUndefined();
  });
});

describe("importação de clientes", () => {
  it("lê o formato da planilha do salão", () => {
    expect(normalizeImportPhone("5511961938720")).toBe("11961938720");
    expect(parseImportDate("09/05/2022")).toBe("2022-05-09");
    expect(parseImportDate(44690)).toBe("2022-05-09");
    const { drafts, errors } = mapClientImportRows([
      [...CLIENT_IMPORT_HEADERS],
      [
        "Ana Camila",
        "Cliente fiel",
        "",
        "5511961938720",
        "ana@example.com",
        "123.456.789-00",
        "",
        "12/01/1977",
        "Alameda C",
        "208",
        "Jardim Est",
        "Atibaia",
        "São Paulo",
        "60",
        "09/05/2022",
        "vip",
      ],
      ["Sem telefone", "", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    ]);
    expect(drafts[0]).toMatchObject({
      name: "Ana Camila",
      phone: "11961938720",
      city: "Atibaia",
      state: "São Paulo",
      district: "Jardim Est",
      addressNumber: "208",
      creditCents: 6000,
      birthDate: "1977-01-12",
      createdAt: "2022-05-09",
      tags: "vip",
    });
    expect(errors.some((item) => item.message.includes("Celular"))).toBe(true);
  });

  it("ignora o intervalo vazio que o Excel costuma marcar", () => {
    const blanks = Array.from({ length: 4000 }, () => ["", "", "", "", ""]);
    const compacted = compactImportTable([[...CLIENT_IMPORT_HEADERS], ...blanks, ["Maria", "", "", "11988887777"]]);
    expect(compacted).toHaveLength(2);
    const { drafts, errors } = mapClientImportRows(compacted);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.name).toBe("Maria");
    expect(errors).toEqual([]);
  });

  it("explica resposta HTML ou vazia da importação", () => {
    expect(parseImportResponse(200, "").error).toMatch(/confira o total/i);
    expect(parseImportResponse(500, "<html>erro</html>").error).toMatch(/interrompeu/i);
    expect(parseImportResponse(200, '{"ok":true,"created":3,"updated":1,"skipped":0}').created).toBe(3);
  });
});

describe("busca de clientes", () => {
  it("filtra por nome e pedaço do celular", () => {
    const client = { name: "Ana Camila", nickname: null, phone: "11961938720", landline: null, email: "ana@example.com", tags: "vip", cpf: null, rg: null, city: "Atibaia" };
    expect(matchesClientSearch(client, "camila")).toBe(true);
    expect(matchesClientSearch(client, "96193")).toBe(true);
    expect(matchesClientSearch(client, "vip")).toBe(true);
    expect(matchesClientSearch(client, "pedro")).toBe(false);
  });
});

describe("anamnese", () => {
  it("detecta alertas clínicos em respostas Sim", () => {
    const questions = DEFAULT_ANAMNESIS_FORMS[0].questions;
    const alerts = collectAlerts(questions, {
      alergia: { value: "yes", detail: "Látex" },
      gestante: { value: "no" },
    });
    expect(alerts.some((item) => item.includes("Látex") || item.includes("Possui alguma alergia"))).toBe(true);
    expect(alerts.some((item) => item.toLowerCase().includes("gestante"))).toBe(false);
  });

  it("lista perguntas obrigatórias em branco", () => {
    const questions = DEFAULT_ANAMNESIS_FORMS[0].questions;
    const missing = missingRequired(questions, { alergia: { value: "no" } });
    expect(missing.length).toBeGreaterThan(3);
    expect(
      missingRequired(
        questions,
        Object.fromEntries(questions.filter((q) => q.required).map((q) => [q.id, { value: "no" }])),
      ),
    ).toEqual([]);
  });

  it("formata respostas da ficha para o documento", () => {
    const questions = DEFAULT_ANAMNESIS_FORMS[0].questions;
    expect(formatAnamnesisAnswer(questions[0], { value: "yes", detail: "Látex" })).toBe("Sim — Látex");
    expect(formatAnamnesisAnswer(questions[0], { value: "no" })).toBe("Não");
    expect(formatAnamnesisAnswer(questions[0])).toBe("—");
    const items = anamnesisDocumentItems(questions, { alergia: { value: "yes", detail: "Látex" } });
    expect(items[0]?.alert).toBe(true);
    expect(items[0]?.value).toBe("Sim — Látex");
  });

  it("serializa e lê perguntas da ficha", () => {
    const json = serializeQuestions(DEFAULT_ANAMNESIS_FORMS[1].questions);
    const parsed = parseQuestions(json);
    expect(parsed.find((q) => q.id === "ppd")?.alertOn).toBe("yes");
    expect(parseQuestions("não-é-json")).toEqual([]);
  });

  it("manicure não acessa anamnese de estética", () => {
    expect(anamnesisAreasFromText("Manicure")).toEqual(["unhas"]);
    expect(anamnesisAreasFromText("Esteticista")).toEqual(["estetica"]);
    const manicure = professionalAnamnesisAreas({
      specialty: "Manicure",
      services: [{ name: "Esmaltação em gel", categoryName: "Unhas" }],
    });
    expect(manicure).toEqual(expect.arrayContaining(["geral", "unhas"]));
    expect(manicure).not.toContain("estetica");
    expect(formAllowedByAreas(manicure, "unhas")).toBe(true);
    expect(formAllowedByAreas(manicure, "estetica")).toBe(false);
    expect(formAllowedByAreas(null, "estetica")).toBe(true);
  });

  it("monta o link público da ficha para a cliente preencher", () => {
    const token = createAnamnesisInviteToken();
    expect(sanitizeAnamnesisToken(token)).toBe(token);
    expect(sanitizeAnamnesisToken("../x")).toBe("");
    expect(anamnesisInvitePath(token)).toBe(`/anamnese/${token}`);
    expect(anamnesisInviteUrl(token, "https://beauty.megaflood.app")).toBe(
      `https://beauty.megaflood.cloud/anamnese/${token}`,
    );
    expect(anamnesisInviteMessage("Desiree Lima", "Renove Estética", "https://x/anamnese/abc")).toContain("Desiree");
    expect(anamnesisInviteMessage("Desiree Lima", "Renove Estética", "https://x/anamnese/abc")).toContain(
      "https://x/anamnese/abc",
    );
  });
});

describe("plataforma", () => {
  it("reconhece o administrador da operação", () => {
    expect(isPlatformAdmin("SUPER_ADMIN")).toBe(true);
    expect(isPlatformAdmin("OWNER")).toBe(false);
    expect(TENANT_STATUS_LABEL.SUSPENDED).toBe("Suspensa");
  });

  it("serializa tipos de plano e preço", () => {
    expect(parsePlanFeatures('["Agenda","Caixa"]')).toEqual(["Agenda", "Caixa"]);
    expect(parsePlanFeatures("Agenda\n- Caixa")).toEqual(["Agenda", "Caixa"]);
    expect(serializePlanFeatures([" Agenda ", ""])).toBe('["Agenda"]');
    expect(JSON.parse(featuresFromText("WhatsApp\nAnamnese"))).toEqual(["WhatsApp", "Anamnese"]);
    expect(formatPlanPrice(0)).toBe("Grátis");
    expect(formatPlanPrice(19900, "monthly")).toContain("199");
    expect(nextPlanSlug("Profissional", ["profissional"])).toBe("profissional-2");
    expect(planLabel("premium", [{ slug: "premium", name: "Premium" }])).toBe("Premium");
    expect(planLabel("avulso", [])).toBe("avulso");
  });
});

describe("suporte", () => {
  it("numera tickets e isola o lado da conversa", () => {
    expect(nextTicketNumberFromLast(null)).toBe(1);
    expect(nextTicketNumberFromLast(7)).toBe(8);
    expect(supportSide("SUPER_ADMIN")).toBe("PLATFORM");
    expect(supportSide("OWNER")).toBe("SALON");
    expect(ticketUnreadFor("PLATFORM", { unreadAdmin: 3, unreadSalon: 1 })).toBe(3);
    expect(ticketUnreadFor("SALON", { unreadAdmin: 3, unreadSalon: 1 })).toBe(1);
  });

  it("considera presença recente e reabre ticket respondido", () => {
    const now = new Date("2026-10-24T18:00:00Z");
    expect(isPresenceOnline(new Date("2026-10-24T17:59:30Z"), now)).toBe(true);
    expect(isPresenceOnline(new Date("2026-10-24T17:58:00Z"), now)).toBe(false);
    expect(shouldExpireRinging(new Date("2026-10-24T17:59:30Z"), now)).toBe(false);
    expect(shouldExpireRinging(new Date("2026-10-24T17:59:00Z"), now)).toBe(true);
    expect(reopenOnSalonReply("RESOLVED")).toBe(true);
    expect(reopenOnSalonReply("OPEN")).toBe(false);
    expect(formatSupportWhen(now, now)).toBe("agora");
  });
});

describe("integrações da plataforma", () => {
  it("nomeia a instância Evolution pelo slug do salão", () => {
    expect(instanceNameForTenant("studio-aurora")).toBe("mb-studio-aurora");
    expect(instanceNameForTenant("Studio Aurora!!!")).toBe("mb-studio-aurora");
    expect(instanceNameForTenant("")).toBe("mb-salao");
  });

  it("monta webhook público por tenant", () => {
    expect(evolutionWebhookUrl("https://app.megabeauty.com.br/", "studio-aurora")).toBe(
      "https://app.megabeauty.com.br/api/webhooks/evolution?tenant=studio-aurora",
    );
    expect(evolutionWebhookUrl("https://beauty.megaflood.cloud/api/webhooks/evolution", "renove")).toBe(
      "https://beauty.megaflood.cloud/api/webhooks/evolution?tenant=renove",
    );
    expect(evolutionWebhookUrl("", "studio-aurora")).toBe("");
    expect(metaWebhookUrl("https://beauty.megaflood.cloud", "studio-aurora")).toBe(
      "https://beauty.megaflood.cloud/api/webhooks/meta?tenant=studio-aurora",
    );
  });

  it("mascara segredos e lê QR/estado da Evolution", () => {
    expect(maskSecret("sk-abcdefghij")).toBe("sk-••••ij");
    expect(maskSecret("abc")).toBe("••••");
    expect(parseIntegrationTab("contora")).toBe("contora");
    expect(parseIntegrationTab("evolution")).toBe("evolution");
    expect(parseIntegrationTab("meta")).toBe("meta");
    expect(parseIntegrationTab("outro")).toBe("openai");
    expect(isEvolutionConfigured({ url: "https://evo", apiKey: "k", instance: "mb-x" })).toBe(true);
    expect(isEvolutionConfigured({ url: "https://evo", apiKey: "k", instance: "" })).toBe(false);
    expect(extractQrBase64({ base64: "data:image/png;base64,AAAA" })).toBe("data:image/png;base64,AAAA");
    expect(extractQrBase64({ qrcode: { base64: "BBBB".repeat(25) } })).toMatch(/^data:image\/png;base64,/);
    expect(parseEvolutionState({ instance: { state: "open" } })).toBe("open");
    expect(parseEvolutionState({ status: "qrcode" })).toBe("connecting");
    expect(parseEvolutionState({})).toBe("close");
    expect(extractEvolutionNumber({ instance: { owner: "5511999999999@s.whatsapp.net" } })).toBe("5511999999999");
  });
});

describe("metas de profissionais", () => {
  it("navega o mês civil", () => {
    expect(calendarMonth("2026-10-24")).toBe("2026-10");
    expect(monthStartEnd("2026-02")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthStartEnd("2026-10")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(shiftCalendarMonth("2026-01", -1)).toBe("2025-12");
    expect(formatMonthLabel("2026-10")).toBe("Outubro de 2026");
  });

  it("atribui faturamento e atendimentos da comanda ao profissional do item", () => {
    const facts = professionalFacts(
      [
        {
          professionalId: "camila",
          comandaProfessionalId: "camila",
          comandaId: "c1",
          clientId: "ju",
          type: "SERVICE",
          quantity: 1,
          priceCents: 18000,
        },
        {
          professionalId: "bruno",
          comandaProfessionalId: "camila",
          comandaId: "c1",
          clientId: "ju",
          type: "PRODUCT",
          quantity: 1,
          priceCents: 4500,
        },
        {
          professionalId: null,
          comandaProfessionalId: "camila",
          comandaId: "c2",
          clientId: "ana",
          type: "SERVICE",
          quantity: 1,
          priceCents: 12000,
        },
      ],
      [
        { professionalId: "camila", amountCents: 5400 },
        { professionalId: "bruno", amountCents: 900 },
      ],
      "camila",
    );
    expect(facts.revenueCents).toBe(30000);
    expect(facts.productCents).toBe(0);
    expect(facts.serviceCount).toBe(2);
    expect(facts.clientCount).toBe(2);
    expect(facts.commissionCents).toBe(5400);
    expect(currentForMetric("REVENUE", facts)).toBe(30000);
    expect(currentForMetric("SERVICES", facts)).toBe(2);
  });

  it("classifica ritmo da meta no mês", () => {
    expect(expectedPacePct("2026-10-01", "2026-10-31", "2026-10-01")).toBe(3);
    expect(goalProgress(10000, 10000, 50)).toMatchObject({ status: "hit", pct: 100, remaining: 0 });
    expect(goalProgress(10000, 4000, 30)).toMatchObject({ status: "on_track", pct: 40 });
    expect(goalProgress(10000, 2000, 50)).toMatchObject({ status: "behind", pct: 20 });
    expect(summarizeGoalStatuses(["hit", "on_track", "behind", "behind"])).toEqual({
      total: 4,
      hit: 1,
      onTrack: 1,
      behind: 2,
    });
  });
});

describe("notas fiscais", () => {
  it("valida CNPJ e monta chave de acesso", () => {
    expect(isValidCnpj("12.345.678/0001-95")).toBe(true);
    expect(isValidCnpj("12.345.678/0001-90")).toBe(false);
    expect(formatCnpj("12345678000195")).toBe("12.345.678/0001-95");
    const key = buildAccessKey({
      uf: "SP",
      issuedAt: new Date("2026-10-24T15:00:00Z"),
      cnpj: "12345678000195",
      kind: "NFCE",
      series: "1",
      number: 17,
      code: "12345678",
    });
    expect(key).toHaveLength(44);
    expect(key.startsWith("35")).toBe(true);
    expect(accessKeyCheckDigit(key.slice(0, 43))).toBe(key.slice(-1));
  });

  it("separa serviço e produto e calcula ISS", () => {
    const lines = [
      { type: "SERVICE", description: "Corte", quantity: 1, priceCents: 10000 },
      { type: "PRODUCT", description: "Máscara", quantity: 1, priceCents: 4500 },
    ];
    expect(suggestKinds(lines)).toEqual(["NFSE", "NFCE"]);
    expect(amountForKind("NFSE", lines)).toBe(10000);
    expect(amountForKind("NFCE", lines)).toBe(4500);
    expect(taxCentsForKind("NFSE", 10000, 5)).toBe(500);
    expect(taxCentsForKind("NFCE", 4500, 5)).toBe(0);
  });
});

describe("fiscal contora", () => {
  it("monta empresa, DPS e status da Contora", () => {
    expect(taxRegimeFromCrt("1")).toBe("simples");
    expect(taxRegimeFromCrt("3")).toBe("presumido");
    expect(nationalTaxCode("6.01")).toBe("0601");
    expect(paymentMethodCode("PIX")).toBe("17");
    expect(parseIssuerAddress("Rua Harmonia, 240", "São Paulo, SP")).toEqual({
      street: "Rua Harmonia",
      number: "240",
      city: "São Paulo",
    });
    expect(mapContoraStatus("authorized")).toBe("AUTHORIZED");
    expect(mapContoraStatus("queued")).toBe("PROCESSING");
    const config = {
      enabled: true,
      cnpj: "12345678000195",
      ie: null,
      im: "123456",
      crt: "1",
      uf: "SP",
      ibge: "3550308",
      issPct: 5,
      serviceCode: "6.01",
      series: "1",
      nextNumber: 1,
      provider: "contora",
      providerUrl: null,
      providerToken: null,
      environment: "homolog",
      autoIssue: false,
      issuerName: "Studio Aurora",
      tradeName: "Aurora",
      phone: "11999999999",
      email: null,
      address: "Rua Harmonia, 240",
      city: "São Paulo, SP",
      street: "Rua Harmonia",
      number: "240",
      district: "Vila Madalena",
      zip: "05435000",
      cscId: null,
      cscToken: null,
      companyId: null,
      certificateUntil: null,
    };
    const payload = companyPayload(config);
    expect(payload.document).toBe("12345678000195");
    expect(payload.tax_regime).toBe("simples");
    expect(payload.default_environment).toBe("homologacao");
    const draft = nfseDraftPayload({
      config,
      description: "Corte masculino",
      amountCents: 8000,
      recipient: { name: "Lucas", document: "39053344705" },
    });
    expect(draft.payload.service.national_tax_code).toBe("0601");
    expect(draft.payload.amounts.service_amount).toBe(80);
    expect(contoraArtifactPath("NFSE", "doc-1", "pdf")).toBe("/nfse/drafts/doc-1/artifacts/pdf_nfse");
    expect(contoraArtifactPath("NFSE", "doc-1", "xml")).toBe("/nfse/drafts/doc-1/artifacts/xml_nfse");
    expect(contoraArtifactPath("NFCE", "doc-2", "xml")).toBe("/nfe/drafts/doc-2/artifacts/xml_authorized");
    expect(hasContoraArtifacts({ provider: "contora", providerRef: "abc", status: "AUTHORIZED" })).toBe(true);
    expect(hasContoraArtifacts({ provider: "local", providerRef: "abc", status: "AUTHORIZED" })).toBe(false);
  });
});

describe("promoções", () => {
  const promo = {
    id: "p1",
    name: "Fim de semana do corte",
    startsOn: "2026-10-01",
    endsOn: "2026-10-31",
    weekdays: [0, 6],
    discountType: "PERCENT" as const,
    discountValue: 20,
    active: true,
    items: [{ type: "SERVICE", serviceId: "corte", productId: null }],
  };

  it("aplica desconto só no dia e no item da promoção", () => {
    expect(promoPriceCents(8000, "PERCENT", 20)).toBe(6400);
    expect(promoPriceCents(8000, "CENTS", 1500)).toBe(6500);
    expect(parseWeekdays("0,6")).toEqual([0, 6]);
    expect(weekdayFromCalendarDate("2026-10-24")).toBe(6);
    expect(bestPromotion([promo], "2026-10-24", "SERVICE", "corte", 8000)?.priceCents).toBe(6400);
    expect(bestPromotion([promo], "2026-10-23", "SERVICE", "corte", 8000)).toBeNull();
    expect(applyCatalogPrice([promo], "2026-10-24", "SERVICE", "corte", 8000).priceCents).toBe(6400);
    expect(applyCatalogPrice([promo], "2026-10-24", "SERVICE", "corte", 8000, 8000).priceCents).toBe(6400);
    expect(applyCatalogPrice([promo], "2026-10-24", "SERVICE", "corte", 8000, 6400).promoName).toBe("Fim de semana do corte");
    expect(applyCatalogPrice([promo], "2026-10-24", "SERVICE", "corte", 8000, 7000).priceCents).toBe(7000);
    expect(applyCatalogPrice([promo], "2026-10-24", "SERVICE", "corte", 8000, 0).priceCents).toBe(0);
    expect(applyCatalogPrice([], "2026-10-24", "SERVICE", "corte", 8000, 12500).priceCents).toBe(12500);
    expect(weekdayHeat([10, 4, 2, 8, 9, 12, 3]).find((day) => day.id === 2)?.weak).toBe(true);
  });
});

describe("pedidos de fornecedor", () => {
  it("calcula linhas e total", () => {
    expect(parseOrderQty("2,5", 1)).toBe(2.5);
    expect(orderLineCents(2, 2490)).toBe(4980);
    expect(orderTotalCents([{ lineCents: 8900 }, { lineCents: 4980 }])).toBe(13880);
  });

  it("restringe a troca de status", () => {
    expect(canChangeSupplierOrder("SUBMITTED", "CONFIRMED", "supplier")).toBe(true);
    expect(canChangeSupplierOrder("SUBMITTED", "CANCELLED", "salon")).toBe(true);
    expect(canChangeSupplierOrder("CONFIRMED", "CANCELLED", "salon")).toBe(false);
    expect(canChangeSupplierOrder("SHIPPED", "DELIVERED", "supplier")).toBe(true);
    expect(canReceiveSupplierOrder("SHIPPED", null)).toBe(true);
    expect(canReceiveSupplierOrder("SUBMITTED", null)).toBe(false);
    expect(canReceiveSupplierOrder("DELIVERED", new Date())).toBe(false);
  });

  it("bloqueia entrega abaixo do mínimo e soma a taxa", () => {
    const below = quoteSupplierFulfillment({
      subtotalCents: 8900,
      fulfillment: "DELIVERY",
      deliveryMinCents: 15000,
      deliveryFeeCents: 1500,
    });
    expect(below.ok).toBe(false);
    expect(below.missingCents).toBe(6100);
    const ok = quoteSupplierFulfillment({
      subtotalCents: 15000,
      fulfillment: "DELIVERY",
      deliveryMinCents: 15000,
      deliveryFeeCents: 1500,
    });
    expect(ok).toEqual({ ok: true, fulfillment: "DELIVERY", feeCents: 1500, totalCents: 16500, missingCents: 0 });
    const pickup = quoteSupplierFulfillment({
      subtotalCents: 8900,
      fulfillment: "PICKUP",
      deliveryMinCents: 15000,
      deliveryFeeCents: 1500,
    });
    expect(pickup).toEqual({ ok: true, fulfillment: "PICKUP", feeCents: 0, totalCents: 8900, missingCents: 0 });
  });

  it("normaliza formas de pagamento e rótulos de retirada", () => {
    expect(parseSupplierPayMethods("PIX,CASH")).toEqual(["PIX", "CASH"]);
    expect(serializeSupplierPayMethods(["PIX", "BOLETO", "TRANSFER"])).toBe("PIX,TRANSFER");
    expect(supplierOrderStatusLabel("SHIPPED", "PICKUP")).toBe("Pronto para retirada");
    expect(supplierOrderStatusLabel("SHIPPED", "DELIVERY")).toBe("Saiu para entrega");
    expect(supplierOrderStatusLabel("DELIVERED", "PICKUP")).toBe("Retirado");
  });

  it("mostra o fornecedor só na cidade que ele atende", () => {
    expect(resolveCityLabel("atibaia, sp")).toBe("Atibaia/SP");
    expect(parseServedCities('["Atibaia/SP","Campinas/SP"]')).toEqual(["Atibaia/SP", "Campinas/SP"]);
    expect(supplierServesSalon('["Atibaia/SP","Bragança Paulista/SP"]', "Atibaia, SP")).toBe(true);
    expect(supplierServesSalon('["Atibaia/SP"]', "Campinas/SP")).toBe(false);
    expect(supplierServesSalon("", "Atibaia/SP")).toBe(false);
  });

  it("calcula leve 5 pague 3 e casa estoque baixo com o catálogo", () => {
    expect(bundlePayableQty(5, 5, 3)).toBe(3);
    expect(bundlePayableQty(7, 5, 3)).toBe(5);
    expect(bundlePayableQty(4, 5, 3)).toBe(4);
    const rule = {
      id: "1",
      name: "Só hoje",
      note: null,
      startsOn: "2026-10-27",
      endsOn: "2026-10-27",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      dealType: "BUNDLE" as const,
      discountValue: 0,
      buyQty: 5,
      payQty: 3,
      active: true,
      productIds: ["p1"],
    };
    expect(applySupplierPromo([rule], "p1", 1000, 5, "2026-10-27").lineCents).toBe(3000);
    expect(productsLookAlike({ name: "Máscara hidratação 500ml", brand: "Lumina" }, { name: "Máscara hidratação 500ml", brand: "Lumina" })).toBe(true);
    const alerts = buildLowStockAlerts(
      [{ id: "s1", name: "Máscara hidratação 500ml", brand: "Lumina", stock: 1, minStock: 2, unit: "un", active: true }],
      [{ id: "p1", name: "Máscara hidratação 500ml", brand: "Lumina", supplierName: "Beauty Supply SP", priceCents: 8900 }],
    );
    expect(alerts[0]?.supplierName).toBe("Beauty Supply SP");
  });

  it("monta público de marketing e marca resposta depois do envio", () => {
    expect(parseRecipientIds("a, b  a,c")).toEqual(["a", "b", "c"]);
    expect(renderMarketingBody("Oi {{nome}} no {{salao}}", { nome: "Ana", salao: "Aurora" })).toBe("Oi Ana no Aurora");
    expect(clientHasTag("vip, coloracao", "VIP")).toBe(true);
    expect(clientHasTag("vip", "ouro")).toBe(false);
    expect(isEligibleMarketingClient({ phone: "11 98552-1672", active: true, notifications: true })).toBe(true);
    expect(isEligibleMarketingClient({ phone: "11985521672", active: true, notifications: false })).toBe(false);
    expect(phonesMatch("11985521672", "55 11 98552-1672")).toBe(true);
    expect(phonesMatch("11985521672", "11988887777")).toBe(false);
    const sentAt = new Date("2026-10-27T15:00:00.000Z");
    expect(isMarketingReply(sentAt, new Date("2026-10-27T15:00:01.000Z"))).toBe(true);
    expect(isMarketingReply(sentAt, new Date("2026-10-27T14:59:59.000Z"))).toBe(false);
    expect(isMarketingReply(null, new Date())).toBe(false);
    expect(isInactiveSince(new Date("2026-09-01T12:00:00.000Z"), 30, new Date("2026-10-27T12:00:00.000Z"))).toBe(true);
    expect(isInactiveSince(new Date("2026-10-20T12:00:00.000Z"), 30, new Date("2026-10-27T12:00:00.000Z"))).toBe(false);
    expect(marketingLane("PENDING")).toBe("pending");
    expect(marketingLane("SENT")).toBe("sent");
    expect(marketingLane("REPLIED")).toBe("replied");
    expect(marketingLane("RESOLVED")).toBe("resolved");
    expect(nextCampaignStatus(12, true)).toBe("SENDING");
    expect(nextCampaignStatus(0, true)).toBe("SENT");
    const picked = pickMarketingAudience(
      [
        { id: "1", name: "Ana", phone: "11985521672", tags: "vip", active: true, notifications: true, serviceIds: ["dep"] },
        { id: "2", name: "Bia", phone: "119", tags: "vip", active: true, notifications: true, serviceIds: ["dep"] },
        { id: "3", name: "Cris", phone: "11988887777", tags: "ouro", active: true, notifications: true, serviceIds: ["corte"] },
      ],
      { audience: "SERVICE", serviceId: "dep", cap: 400 },
    );
    expect(picked.map((row) => row.id)).toEqual(["1"]);
    expect(summarizeMarketing([{ status: "SENT" }, { status: "REPLIED" }, { status: "FAILED" }, { status: "PENDING" }, { status: "RESOLVED" }])).toEqual({
      pending: 1,
      queued: 0,
      sent: 1,
      failed: 1,
      replied: 1,
      resolved: 1,
      optedOut: 0,
      waiting: 2,
      total: 5,
    });
  });

  it("monta POP com dados da empresa e casa serviço com o modelo da vigilância", () => {
    expect(POP_CATALOG.length).toBeGreaterThanOrEqual(7);
    expect(POP_CATALOG.every((item) => item.signer === "COMPANY")).toBe(true);
    expect(matchServicePop("Depilação com cera").key).toBe("servico-depilacao");
    expect(matchServicePop("Depilação com cera").signer).toBe("COMPANY");
    expect(matchServicePop("Esmaltação em gel").key).toBe("servico-unhas");
    expect(matchServicePop("Manicure").signer).toBe("COMPANY");
    expect(matchServicePop("Corte feminino").signer).toBe("COMPANY");
    expect(matchServicePop("Extensão de cílios").key).toBe("servico-cilios");
    expect(matchServicePop("Extensão de cílios").signer).toBe("COMPANY");
    expect(matchServicePop("Limpeza de pele").key).toBe("servico-estetica-facial");
    expect(matchServicePop("Limpeza de pele").signer).toBe("TECHNICAL");
    expect(matchServicePop("Massagem modeladora").signer).toBe("TECHNICAL");
    expect(matchServicePop("Micropigmentação de sobrancelha").key).toBe("servico-micropigmentacao");
    expect(matchServicePop("Micropigmentação de sobrancelha").signer).toBe("TECHNICAL");
    expect(matchServicePop("Depilação a laser").signer).toBe("TECHNICAL");
    expect(matchServicePop("Day spa exclusivo").key).toBe("servico-geral");
    expect(popSignerLabel("COMPANY")).toBe("Responsável da empresa");
    expect(popSignerLabel("TECHNICAL")).toBe("Responsável técnico");
    expect(popDisclaimer("COMPANY")).toContain("responsável da empresa");
    expect(popDisclaimer("TECHNICAL")).toContain("responsável técnico");
    expect(fillPopText("POP do {{salao}} para {{servico}}", { salao: "Renove", servico: "depilação" })).toBe(
      "POP do Renove para depilação",
    );
    expect(popPublicPath("renove", "lavagem-maos")).toBe("/pop/renove/lavagem-maos");
    expect(popPublicUrl("https://beauty.megaflood.cloud/api/webhooks/evolution", "renove", "manicure")).toBe(
      "https://beauty.megaflood.cloud/pop/renove/manicure",
    );
    expect(absolutePopUrl("https://beauty.megaflood.cloud/api/webhooks/evolution/pop/renove/manicure")).toBe(
      "https://beauty.megaflood.cloud/pop/renove/manicure",
    );
    const used = new Set(["limpeza-de-pele"]);
    expect(uniquePopSlug("Limpeza de pele", used)).toBe("limpeza-de-pele-2");
    const company = salonCompany({
      name: "Renove Estética Ltda",
      tradeName: "Renove Estética e Bem Estar",
      fiscalCnpj: "12345678000190",
      fiscalStreet: "Rua das Flores",
      fiscalNumber: "10",
      city: "Atibaia",
      fiscalUf: "SP",
      logoUrl: "/uploads/logo/1/marca.png",
    });
    expect(company.tradeName).toBe("Renove Estética e Bem Estar");
    expect(company.address).toContain("Rua das Flores");
    expect(company.logoUrl).toBe("/uploads/logo/1/marca.png");
    expect(
      effectivePopSigner("TECHNICAL", { responsible: "", registry: "" }, { technicalResponsible: "Dra. Ana", technicalRegistry: "CRBM 123" })
        .responsible,
    ).toBe("Dra. Ana");
    expect(
      effectivePopSigner("TECHNICAL", { responsible: "Outro RT", registry: "CRBM 9" }, { technicalResponsible: "Dra. Ana", technicalRegistry: "CRBM 123" })
        .registry,
    ).toBe("CRBM 123");
    expect(
      effectivePopSigner("TECHNICAL", { responsible: "Outro RT", registry: "CRBM 9" }, { technicalResponsible: "", technicalRegistry: "" })
        .responsible,
    ).toBe("Outro RT");
    expect(
      effectivePopSigner("COMPANY", { responsible: "" }, { companyResponsible: "Maria Dona", technicalResponsible: "Dra. Ana" })
        .responsible,
    ).toBe("Maria Dona");
    expect(parseDocumentationTab("certificado")).toBe("certificado");
    expect(parseDocumentationTab("clcb")).toBe("clcb");
    expect(parseDocumentationTab("outro")).toBe("outro");
    expect(parseDocumentationTab("inbox")).toBe("pops");
    expect(documentationPath("pops")).toBe("/documentacao");
    expect(documentationPath("alvara")).toBe("/documentacao?tab=alvara");
    expect(kindForTab("certificado")).toBe("CERTIFICADO");
    expect(parseDocumentKind("contrato")).toBe("CONTRATO");
    expect(parseDocumentKind("x")).toBe(null);
    expect(documentFileHref("abc", true)).toBe("/documentacao/arquivo/abc?download=1");
    expect(downloadFileName("CLCB 2026/A.pdf")).toBe("CLCB 2026 A.pdf");
    const today = calendarDate();
    expect(documentValidity(null)).toBe("none");
    expect(documentValidity(shiftCalendarDate(today, -1))).toBe("expired");
    expect(documentValidity(shiftCalendarDate(today, 10))).toBe("expiring");
    expect(documentValidity(shiftCalendarDate(today, 60))).toBe("valid");
    expect(
      compareDocuments({ title: "B", expiresAt: shiftCalendarDate(today, 60) }, { title: "A", expiresAt: shiftCalendarDate(today, -1) }),
    ).toBeGreaterThan(0);
  });
});

describe("parceiros", () => {
  it("sanitiza slug e reserva caminhos do sistema", () => {
    expect(sanitizePartnerSlug("Ana Silva")).toBe("ana-silva");
    expect(sanitizePartnerSlug("www")).toBe("");
    expect(sanitizePartnerSlug("plataforma")).toBe("");
    expect(sanitizePartnerSlug("p")).toBe("");
    expect(sanitizePartnerSlug("apresentacao")).toBe("");
    expect(sanitizePartnerSlug("a")).toBe("");
    expect(partnerRefForBrand({ pathname: "/", cookieRef: "teste" })).toBe("");
    expect(partnerRefForBrand({ pathname: "/", headerRef: "teste" })).toBe("teste");
    expect(partnerRefForBrand({ pathname: "/apresentacao/salao", cookieRef: "teste" })).toBe("");
    expect(partnerRefForBrand({ pathname: "/login", cookieRef: "teste" })).toBe("");
    expect(partnerRefForBrand({ pathname: "/login", headerRef: "teste" })).toBe("teste");
    expect(partnerRefForBrand({ pathname: "/cadastro", cookieRef: "teste" })).toBe("teste");
    expect(shouldApplyPartnerBrand({ pathname: "/agenda", hasSession: true })).toBe(false);
    expect(shouldApplyPartnerBrand({ pathname: "/comandas", hasSession: true })).toBe(false);
    expect(shouldApplyPartnerBrand({ pathname: "/login", hasSession: false })).toBe(true);
    expect(shouldApplyPartnerBrand({ pathname: "/cadastro", hasSession: false })).toBe(true);
    expect(isPublicBrandPath("/cadastro")).toBe(true);
    expect(isPublicBrandPath("/apresentacao/parceiros")).toBe(true);
    expect(isPublicBrandPath("/parceiro/aparencia")).toBe(false);
    expect(partnerBrandIsLive("PENDING", true)).toBe(true);
    expect(partnerBrandIsLive("PENDING", false)).toBe(false);
    expect(partnerBrandIsLive("SUSPENDED", true)).toBe(false);
  });

  it("calcula comissão em bps sem arredondar para cima", () => {
    expect(parseCommissionPercent("20")).toBe(2000);
    expect(parseCommissionPercent("30")).toBe(3000);
    expect(commissionCents(19900, 2000)).toBe(3980);
    expect(commissionCents(100, 2000)).toBe(20);
    expect(commissionCents(0, 2000)).toBe(0);
  });

  it("mantém first-touch e resolve host do subdomínio", () => {
    expect(firstTouchPartnerId(null, "p1")).toBe("p1");
    expect(firstTouchPartnerId("p1", "p2")).toBe("p1");
    expect(hostSlugFromHost("ana.beauty.megaflood.cloud", "beauty.megaflood.cloud")).toBe("ana");
    expect(hostSlugFromHost("beauty.megaflood.cloud", "beauty.megaflood.cloud")).toBe("");
    expect(partnerAffiliatePath("ana-silva")).toBe("/cadastro?ref=ana-silva");
    expect(publicAppOrigin("https://beauty.megaflood.app")).toBe("https://beauty.megaflood.cloud");
    expect(publicAppOrigin("https://www.beauty.megaflood.app/cadastro")).toBe("https://beauty.megaflood.cloud");
    expect(partnerAffiliateUrl("teste", "https://beauty.megaflood.app")).toBe(
      "https://beauty.megaflood.cloud/cadastro?ref=teste",
    );
    expect(partnerSubdomainUrl("teste", "https://beauty.megaflood.app")).toBe("https://teste.beauty.megaflood.cloud");
    expect(sanitizePartnerHost("https://www.App.MinhaMarca.com.br/cadastro")).toBe("app.minhamarca.com.br");
    expect(sanitizePartnerHost("beauty.megaflood.cloud")).toBe("");
    expect(partnerHostCandidates("www.app.minhamarca.com.br:443")).toEqual([
      "app.minhamarca.com.br",
      "www.app.minhamarca.com.br",
    ]);
    expect(partnerCustomUrl("https://crm.parceiro.com")).toBe("https://crm.parceiro.com");
    expect(partnerLandingPath("teste")).toBe("/p/teste");
    expect(partnerSlugFromPath("/p/teste")).toBe("teste");
    expect(parseLandingFeatures('[{"title":"Agenda","text":"Sem conflito"}]')).toEqual([
      { title: "Agenda", text: "Sem conflito" },
    ]);
    expect(resolvePartnerLanding("Ana Beauty", {}).headline).toContain("Ana Beauty");
    expect(resolveHqLanding("MegaBeauty", {}).headline).toContain("agenda");
    expect(resolveHqLanding("MegaBeauty", {}).features).toHaveLength(6);
    expect(resolveHqLanding("MegaBeauty", { headline: "Home nova", kicker: "CRM" }).headline).toBe("Home nova");
    expect(resolveHqLanding("MegaBeauty", { headline: "Home nova", kicker: "CRM" }).kicker).toBe("CRM");
    expect(LANDING_CATALOG.map((group) => group.id)).toEqual(["atendimento", "operacao", "gestao", "crescimento"]);
    expect(landingCatalogTitles()).toEqual(
      expect.arrayContaining([
        "Agenda",
        "Atendimento WhatsApp",
        "Comandas",
        "Clientes",
        "Anamnese",
        "Equipe",
        "Usuários",
        "Serviços",
        "Estoque",
        "Fornecedores",
        "Promoções",
        "Cadastros",
        "Painel",
        "Financeiro",
        "Comissões",
        "Metas",
        "Notas fiscais",
        "Cashback",
        "Marketing",
        "Documentação e POPs",
        "Assistente IA",
        "Avisos",
        "Suporte",
        "Configurações",
      ]),
    );
    expect(landingCatalogTitles()).toHaveLength(24);
    expect(LANDING_STEPS).toHaveLength(3);
    expect(brandFromPartner({ name: "Parceiro", faviconUrl: "/uploads/logo/x-favicon/icon.png" }).faviconUrl).toBe(
      "/uploads/logo/x-favicon/icon.png",
    );
    expect(brandLogoSrc({ logoUrl: SYSTEM_LOGO, logoDarkUrl: SYSTEM_LOGO_DARK }, true)).toBe(SYSTEM_LOGO_DARK);
    expect(brandLogoSrc({ logoUrl: "/uploads/light.png", logoDarkUrl: "/uploads/dark.png" }, true)).toBe("/uploads/dark.png");
    expect(brandLogoSrc({ logoUrl: "/uploads/light.png", logoDarkUrl: null }, true)).toBe("/uploads/light.png");
    expect(brandLogoSrc({ logoUrl: "/uploads/light.png", logoDarkUrl: "/uploads/dark.png" }, false)).toBe("/uploads/light.png");
  });

  it("resume saldo e converte indicados em taxa", () => {
    expect(
      summarizePartnerLedger([
        { status: "AVAILABLE", type: "SALE", commissionCents: 1000 },
        { status: "PENDING", type: "SALE", commissionCents: 400 },
        { status: "PAID", type: "SALE", commissionCents: 200 },
        { status: "CANCELED", type: "SALE", commissionCents: 999 },
      ]),
    ).toEqual({ earned: 1600, available: 1000, pending: 400, paid: 200 });
    expect(partnerConversionRate(10, 3)).toBe(30);
    expect(nextCommissionStatusAfterRefund("PENDING")).toBe("CANCELED");
    expect(shouldCreateReversal("PAID")).toBe(true);
    expect(homePath("PARTNER", "PARTNER")).toBe("/parceiro");
  });
});

describe("apresentações", () => {
  it("mantém os três decks com capa e fechamento", () => {
    expect(pitchDeckSlugs()).toEqual(["salao", "fornecedores", "parceiros"]);
    expect(listPitchDecks()).toHaveLength(3);
    for (const slug of pitchDeckSlugs()) {
      const deck = getPitchDeck(slug);
      expect(deck?.slides[0]?.kind).toBe("cover");
      expect(deck?.slides.at(-1)?.kind).toBe("close");
      expect((deck?.slides.length ?? 0) >= 8).toBe(true);
    }
    expect(getPitchDeck("salao")?.slides[0]?.title).toMatch(/WhatsApp da recepção/);
    expect(getPitchDeck("salao")?.slides[0]?.image).toContain("/apresentacao/");
    expect(getPitchDeck("fornecedores")?.slides[0]?.title).toMatch(/estoque de cada salão/);
    expect(getPitchDeck("parceiros")?.slides[0]?.title).toMatch(/sua marca/);
    expect(getPitchDeck("inexistente")).toBeNull();
    expect(listPitchDecks().every((deck) => deck.coverImage.startsWith("/apresentacao/"))).toBe(true);
    expect(megaWhatsAppHref("reunião")).toContain("https://wa.me/5511985521672");
    for (const slug of pitchDeckSlugs()) {
      const deck = getPitchDeck(slug);
      expect(deck?.cta).toBe(PITCH_CTA_LABEL);
      expect(deck?.ctaHref).toContain("https://wa.me/5511985521672");
      expect(deck?.ctaHref).not.toContain("/cadastro");
    }
  });
});

describe("recepcionista virtual", () => {
  const catalog = {
    salon: "Studio Aurora",
    city: "Atibaia",
    hours: "09:00 às 19:00",
    services: [
      { name: "Escova", durationMin: 45, price: "R$ 80,00", professionals: ["Camila Ferreira"] },
      { name: "Corte feminino", durationMin: 60, price: "R$ 120,00", professionals: ["Camila Ferreira"] },
    ],
    professionals: [
      {
        name: "Camila Ferreira",
        nickname: "Cami",
        specialty: "Cabelo",
        today: ["14:00", "15:00", "16:30"],
        tomorrow: ["09:00", "10:30"],
      },
      {
        name: "Kelly Souza",
        nickname: null,
        specialty: "Coloração",
        today: [],
        tomorrow: ["11:00", "13:00"],
      },
    ],
  };

  it("reconhece pedido de pessoa e não marca sozinha", () => {
    expect(wantsHumanHandover("quero falar com alguém da recepção")).toBe(true);
    expect(wantsHumanHandover("não é robô, chama a recepção")).toBe(true);
    expect(wantsHumanHandover("tem horário de escova amanhã?")).toBe(false);
    expect(asksAvailability("tem horário disponível na agenda da Kelly?")).toBe(true);
    expect(asksPrices("quanto custa a escova?")).toBe(true);
    expect(matchCatalogProfessional("horário da Kelly", catalog.professionals)?.name).toBe("Kelly Souza");
    expect(matchCatalogProfessional("agenda da Cami", catalog.professionals)?.name).toBe("Camila Ferreira");

    const config = normalizeReceptionist({ name: "Luna", emoji: "nenhum" });
    expect(config.name).toBe("Luna");
    expect(config.enabled).toBe(false);

    const handover = localReceptionistReply({ config, catalog, incoming: "quero falar com uma pessoa" });
    expect(handover.handover).toBe(true);
    expect(handover.text).toMatch(/equipe/);

    const slots = localReceptionistReply({
      config,
      catalog,
      incoming: "tem horário disponível na agenda da Kelly?",
    });
    expect(slots.handover).toBe(false);
    expect(slots.text).toMatch(/Kelly/);
    expect(slots.text).toMatch(/11:00/);
    expect(slots.text).not.toMatch(/marquei|agendado|confirmado/);

    const price = localReceptionistReply({ config, catalog, incoming: "quanto custa a escova?" });
    expect(price.text).toMatch(/R\$ 80,00/);

    const prompt = buildReceptionistSystemPrompt({ ...DEFAULT_RECEPTIONIST, name: "Luna" }, catalog);
    expect(prompt).toMatch(/create_appointment/);
    expect(prompt).toMatch(/Agendado pela IA/);
    expect(prompt).toMatch(/NUNCA pode cancelar, desmarcar, trocar, remarcar/);
    expect(prompt).toMatch(/Varie as palavras/);
    expect(prompt).toMatch(/Só responda porque a cliente escreveu/);
    expect(prompt).toMatch(/11:00/);
    expect(prompt).not.toMatch(/Juliana/);
  });

  it("transfere cancelamento e troca de horário para humano e reconhece status Agendado pela IA", () => {
    expect(STATUS_LABEL.AI_BOOKED).toBe("Agendado pela IA");
    expect(STATUS_COLOR.AI_BOOKED).toBeTruthy();
    expect(bucketAppointmentStatus("AI_BOOKED")).toBe("unconfirmed");

    // Pedidos de cancelar, desmarcar, trocar ou remarcar devem acionar handover humano
    expect(wantsCancelOrReschedule("quero cancelar meu horário de amanhã")).toBe(true);
    expect(wantsCancelOrReschedule("preciso desmarcar minha escova")).toBe(true);
    expect(wantsCancelOrReschedule("dá pra remarcar para sexta?")).toBe(true);
    expect(wantsCancelOrReschedule("quero trocar o horário de hoje")).toBe(true);
    expect(wantsCancelOrReschedule("posso mudar o dia do meu agendamento?")).toBe(true);
    expect(wantsCancelOrReschedule("não vou conseguir ir amanhã")).toBe(true);

    // Novos agendamentos e consultas NÃO devem disparar handover de cancelamento
    expect(wantsCancelOrReschedule("quero agendar escova amanhã às 14h")).toBe(false);
    expect(wantsCancelOrReschedule("tem horário com a Kelly hoje?")).toBe(false);
    expect(wantsCancelOrReschedule("quanto custa o corte?")).toBe(false);

    const config = normalizeReceptionist({ name: "Luna", emoji: "nenhum" });
    const cancelReply = localReceptionistReply({
      config,
      catalog,
      incoming: "preciso cancelar meu horário de amanhã",
    });
    expect(cancelReply.handover).toBe(true);
    expect(cancelReply.text).toMatch(/equipe/i);

    const swapReply = localReceptionistReply({
      config,
      catalog,
      incoming: "posso trocar meu horário para sexta?",
    });
    expect(swapReply.handover).toBe(true);
    expect(swapReply.text).toMatch(/equipe/i);

    // Detecta falsas confirmações da IA quando a ferramenta create_appointment não foi chamada
    expect(
      looksLikeBookingConfirmationClaim(
        "O horário de 15:00 com a Ana Clara está disponível. Vou registrar seu agendamento! 😊",
      ),
    ).toBe(true);
    expect(looksLikeBookingConfirmationClaim("Prontinho! Seu agendamento foi confirmado com a Ana Clara às 15:00.")).toBe(true);
    expect(looksLikeBookingConfirmationClaim("Agendei Manicure com a Ana Clara hoje às 15:00.")).toBe(true);
    expect(
      looksLikeBookingConfirmationClaim(
        "A Ana Clara tem horário disponível para manicure às 15:00. Você gostaria de confirmar esse agendamento? 😊",
      ),
    ).toBe(false);
    expect(looksLikeBookingConfirmationClaim("A Ana Clara tem horário livre às 15:00 hoje.")).toBe(false);

    // Casa nome conciso de serviço único no catálogo (ex.: "manicure" -> "Manicure Tradicional")
    const manicureCatalog = [
      { name: "Manicure Tradicional", durationMin: 45, price: "R$ 45,00", professionals: ["Ana Clara"] },
      { name: "Escova", durationMin: 45, price: "R$ 80,00", professionals: ["Camila Ferreira"] },
    ];
    expect(matchCatalogService("manicure", manicureCatalog)?.name).toBe("Manicure Tradicional");
    expect(matchCatalogService("Manicure Tradicional", manicureCatalog)?.name).toBe("Manicure Tradicional");

    // Detecta consultas sobre o próprio agendamento sem confundir com novo agendamento
    expect(asksOwnAppointments("Pode verificar qual meu horario hoje?")).toBe(true);
    expect(asksOwnAppointments("Quando seria o meu agendamento?")).toBe(true);
    expect(asksOwnAppointments("Que horas é o meu horário?")).toBe(true);
    expect(asksOwnAppointments("Tenho algum horário marcado?")).toBe(true);
    expect(asksOwnAppointments("Agende manicure com a aline hoje as 15hs")).toBe(false);
    expect(asksOwnAppointments("Quero marcar meu horário amanhã às 10h")).toBe(false);
    expect(asksOwnAppointments("A Aline tem horário hoje?")).toBe(false);

    // Ao perguntar "qual meu horario hoje?" após agendar às 15h, NÃO deve herdar pedido de slot livre às 15h
    const ownIntent = resolveAvailabilityIntentFromMessages({
      incoming: "Pode verificar qual meu horario hoje?",
      history: [{ role: "user", text: "Agende escova com a Camila hoje as 15hs" }],
      catalog,
      referenceDate: "2026-11-22",
    });
    expect(ownIntent.asksOwnAppointments).toBe(true);
    expect(ownIntent.asksForSlots).toBe(false);
    expect(ownIntent.requestedTime).toBeNull();

    // Resposta local e prompt incluem o horário real da própria cliente (e nunca dizem "indisponível")
    const ownAppointments = [
      {
        id: "appt-1",
        date: "2026-11-22",
        dateLabel: "domingo, 22 de novembro",
        startTime: "15:00",
        endTime: "15:45",
        professionalName: "Camila Ferreira",
        serviceNames: ["Escova"],
        status: "AI_BOOKED",
        statusLabel: "Agendado pela IA",
      },
    ];
    const ownReply = localReceptionistReply({
      config,
      catalog: { ...catalog, todayDate: "2026-11-22" },
      incoming: "Pode verificar qual meu horario hoje?",
      clientAppointments: ownAppointments,
    });
    expect(ownReply.handover).toBe(false);
    expect(ownReply.text).toContain("15:00");
    expect(ownReply.text).toContain("Camila Ferreira");
    expect(ownReply.text).not.toMatch(/indisponível/i);

    const ownPromptBlock = formatClientAppointmentsForPrompt(ownAppointments, "2026-11-22");
    expect(ownPromptBlock).toContain("HOJE");
    expect(ownPromptBlock).toContain("15:00");
    expect(ownPromptBlock).toContain("Agendado pela IA");
  });

  it("nunca herda serviço de agendamento anterior nem adivinha serviço incompatível ao agendar com outra profissional", () => {
    const renoveCatalog = {
      salon: "Renove Estética e Bem Estar",
      city: "Atibaia",
      hours: "09:00 às 19:00",
      todayDate: "2026-11-22",
      slotMinutes: 15,
      services: [
        { name: "Limpeza de Pele", durationMin: 60, price: "R$ 150,00", professionals: ["Sandy Alexandrino"] },
        { name: "Manicure", durationMin: 45, price: "R$ 45,00", professionals: ["Aline"] },
      ],
      professionals: [
        {
          name: "Aline",
          nickname: null,
          specialty: "Manicure, Eyes Designer",
          services: ["Manicure"],
          today: ["15:00", "16:00"],
          tomorrow: ["10:00"],
        },
        {
          name: "Sandy Alexandrino",
          nickname: "Sandy",
          specialty: "Esteticista",
          services: ["Limpeza de Pele"],
          today: ["16:00", "17:00"],
          tomorrow: ["11:00"],
        },
      ],
    };

    // 1. Catálogo formatado e prompt exibem explicitamente os serviços que cada profissional realiza
    const catalogText = formatReceptionistCatalog(renoveCatalog);
    expect(catalogText).toContain("Sandy Alexandrino (Esteticista) · realiza apenas: Limpeza de Pele");
    expect(catalogText).toContain("Aline (Manicure, Eyes Designer) · realiza apenas: Manicure");

    const prompt = buildReceptionistSystemPrompt({ ...DEFAULT_RECEPTIONIST, name: "Luna" }, renoveCatalog);
    expect(prompt).toContain("NUNCA adivinhe um serviço nem reutilize o serviço de um agendamento anterior");
    expect(prompt).toContain("Sandy Alexandrino (Esteticista) · realiza apenas: Limpeza de Pele");

    // 2. Confirmação longa do agendamento anterior encerra o turno anterior
    const priorBookingHistory = [
      { role: "user" as const, text: "Agende manicure com a aline hoje as 15hs" },
      { role: "assistant" as const, text: "Preciso do seu nome para agendar a manicure com a Aline às 15:00. Qual é o seu nome?" },
      { role: "user" as const, text: "Carlos" },
      {
        role: "assistant" as const,
        text: "Seu agendamento de manicure com a Aline hoje às 15:00 foi registrado com sucesso! 😊 Qualquer dúvida, estou aqui.",
      },
    ];
    expect(looksLikeBookingConfirmationClaim(priorBookingHistory[3].text)).toBe(true);
    expect(sliceActiveBookingHistory(priorBookingHistory)).toEqual([]);

    // 3. Ao pedir "Agende com a Sandy hoje às 16h" logo depois, NÃO herda "Manicure" da Aline
    const sandyIntent = resolveAvailabilityIntentFromMessages({
      incoming: "Agende com a Sandy hoje às 16h",
      history: priorBookingHistory,
      catalog: renoveCatalog,
      referenceDate: "2026-11-22",
    });
    expect(sandyIntent.professional?.name).toBe("Sandy Alexandrino");
    expect(sandyIntent.service).toBeNull();
    expect(sandyIntent.requestedTime).toBe("16:00");

    // 4. Guarda de serviço bloqueia tanto "Manicure" (vazado do turno anterior) quanto "Limpeza de Pele" (não pedido ainda)
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Manicure",
        incoming: "Agende com a Sandy hoje às 16h",
        history: priorBookingHistory,
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Sandy Alexandrino",
      }),
    ).toBe(false);
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Limpeza de Pele",
        incoming: "Agende com a Sandy hoje às 16h",
        history: priorBookingHistory,
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Sandy Alexandrino",
      }),
    ).toBe(false);

    // 5. Mesmo sem confirmação anterior, trocar de Aline para Sandy NÃO vaza "Manicure"
    const switchedProfHistory = [
      { role: "user" as const, text: "A Aline tem horário para manicure hoje?" },
      { role: "assistant" as const, text: "A Aline tem horários hoje às 15:00 e 16:00." },
    ];
    expect(
      resolveAvailabilityIntentFromMessages({
        incoming: "Quero agendar com a Sandy hoje às 16h",
        history: switchedProfHistory,
        catalog: renoveCatalog,
        referenceDate: "2026-11-22",
      }).service,
    ).toBeNull();
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Manicure",
        incoming: "Quero agendar com a Sandy hoje às 16h",
        history: switchedProfHistory,
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Sandy Alexandrino",
      }),
    ).toBe(false);

    // 6. Depois que a IA pergunta e a cliente confirma ("Sim" ou "Pode ser limpeza"), a guarda libera "Limpeza de Pele" com Sandy
    const afterBotAskedHistory = [
      ...priorBookingHistory,
      { role: "user" as const, text: "Agende com a Sandy hoje às 16h" },
      {
        role: "assistant" as const,
        text: "A Sandy realiza Limpeza de Pele. Você gostaria de agendar Limpeza de Pele com a Sandy hoje às 16:00?",
      },
    ];
    expect(
      findActiveRequestedProfessional({
        incoming: "Sim, pode ser",
        history: afterBotAskedHistory,
        professionals: renoveCatalog.professionals,
      })?.name,
    ).toBe("Sandy Alexandrino");
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Limpeza de Pele",
        incoming: "Sim, pode ser",
        history: afterBotAskedHistory,
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Sandy Alexandrino",
      }),
    ).toBe(true);
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Manicure",
        incoming: "Sim, pode ser",
        history: afterBotAskedHistory,
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Sandy Alexandrino",
      }),
    ).toBe(false);

    // 7. Quando a cliente informa apenas o nome no 2º turno ("Carlos"), o serviço do turno ativo continua válido
    expect(
      hasClientConfirmedServiceInTurn({
        serviceName: "Manicure",
        incoming: "Carlos",
        history: priorBookingHistory.slice(0, 2),
        catalogServices: renoveCatalog.services,
        professionals: renoveCatalog.professionals,
        activeProfessionalName: "Aline",
      }),
    ).toBe(true);
  });

  it("permite ativar e desativar funções individuais da IA no prompt, catálogo e respostas locais", () => {
    expect(RECEPTIONIST_FEATURES.map((f) => f.key)).toEqual([
      "canBook",
      "canCheckAvailability",
      "canInformPrices",
      "canCheckOwnAppointments",
      "canHandover",
    ]);

    const defaults = normalizeReceptionist({ name: "Luna" });
    expect(defaults.canBook).toBe(true);
    expect(defaults.canCheckAvailability).toBe(true);
    expect(defaults.canInformPrices).toBe(true);
    expect(defaults.canCheckOwnAppointments).toBe(true);
    expect(defaults.canHandover).toBe(true);

    const restricted = normalizeReceptionist({
      name: "Luna",
      emoji: "nenhum",
      canBook: false,
      canCheckAvailability: false,
      canInformPrices: false,
      canCheckOwnAppointments: false,
      canHandover: false,
    });

    const restrictedCatalog = formatReceptionistCatalog(catalog, {
      showPrices: restricted.canInformPrices,
      showAvailability: restricted.canCheckAvailability,
    });
    expect(restrictedCatalog).not.toContain("R$ 80,00");
    expect(restrictedCatalog).not.toContain("14:00");
    expect(restrictedCatalog).toContain("valores sob consulta");

    const restrictedPrompt = buildReceptionistSystemPrompt(restricted, catalog, null, {
      bookingMode: "live",
      clientAppointments: [
        {
          id: "a1",
          date: "2026-11-22",
          dateLabel: "domingo, 22 de novembro",
          startTime: "15:00",
          endTime: "16:00",
          professionalName: "Camila Ferreira",
          serviceNames: ["Escova"],
          status: "CONFIRMED",
          statusLabel: "Confirmado",
        },
      ],
    });
    expect(restrictedPrompt).toContain("FUNÇÃO DESATIVADA (agendamento automático)");
    expect(restrictedPrompt).toContain("FUNÇÃO DESATIVADA (consulta de horários)");
    expect(restrictedPrompt).toContain("FUNÇÃO DESATIVADA (preços)");
    expect(restrictedPrompt).toContain("FUNÇÃO DESATIVADA (consultar agendamentos da cliente)");
    expect(restrictedPrompt).not.toContain("create_appointment");
    expect(restrictedPrompt).not.toContain("check_availability");
    expect(restrictedPrompt).not.toContain("get_my_appointments");
    expect(restrictedPrompt).not.toContain("R$ 80,00");
    expect(restrictedPrompt).not.toContain("Agendamentos futuros DESTA cliente");

    // Respostas locais respeitam cada função desativada
    const priceOff = localReceptionistReply({ config: restricted, catalog, incoming: "quanto custa a escova?" });
    expect(priceOff.text).not.toContain("R$ 80,00");
    expect(priceOff.text).toMatch(/recepção/i);

    const slotsOff = localReceptionistReply({ config: restricted, catalog, incoming: "tem horário com a Kelly hoje?" });
    expect(slotsOff.text).not.toContain("11:00");
    expect(slotsOff.text).toMatch(/recepção/i);

    const ownOff = localReceptionistReply({
      config: restricted,
      catalog,
      incoming: "qual meu horário hoje?",
      clientAppointments: [
        {
          id: "a1",
          date: "2026-11-22",
          dateLabel: "domingo, 22 de novembro",
          startTime: "15:00",
          endTime: "16:00",
          professionalName: "Camila Ferreira",
          serviceNames: ["Escova"],
          status: "CONFIRMED",
          statusLabel: "Confirmado",
        },
      ],
    });
    expect(ownOff.text).not.toContain("15:00");
    expect(ownOff.text).toMatch(/equipe/i);

    const handoverOff = localReceptionistReply({ config: restricted, catalog, incoming: "quero cancelar meu horário" });
    expect(handoverOff.handover).toBe(false);
  });

  it("gera mensagens claras ao cliente para cada alteração de status de agendamento", () => {
    const base = {
      clientName: "Carlos Silva",
      salonName: "Renove Estética",
      dateLabel: "domingo, 22 de novembro",
      time: "15:00",
      professionalName: "Aline",
      serviceNames: ["Manicure"],
    };

    expect(formatAppointmentStatusMessage({ ...base, status: "CONFIRMED" })).toMatch(
      /Oi Carlos!.*Renove Estética.*Manicure com Aline.*15:00.*confirmado/i,
    );
    expect(formatAppointmentStatusMessage({ ...base, status: "IN_PROGRESS" })).toMatch(/iniciado/i);
    expect(formatAppointmentStatusMessage({ ...base, status: "COMPLETED" })).toMatch(/concluído/i);
    expect(formatAppointmentStatusMessage({ ...base, status: "CANCELLED" })).toMatch(/cancelado/i);
    expect(formatAppointmentStatusMessage({ ...base, status: "NO_SHOW" })).toMatch(/não pôde comparecer/i);
    expect(formatAppointmentStatusMessage({ ...base, status: "PENDING" })).toMatch(/Não confirmado/i);
    expect(formatAppointmentStatusMessage({ ...base, status: "AI_BOOKED" })).toMatch(/Agendado pela IA/i);
  });

  it("interpreta datas futuras em português até 60 dias e rejeita datas inválidas ou fora da janela", () => {
    // Referência: quarta-feira 2026-11-18
    const ref = "2026-11-18";
    expect(parseRequestedDate("tem vaga hoje?", ref)?.date).toBe("2026-11-18");
    expect(parseRequestedDate("e amanhã?", ref)?.date).toBe("2026-11-19");
    expect(parseRequestedDate("depois de amanhã", ref)?.date).toBe("2026-11-20");
    expect(parseRequestedDate("daqui a 5 dias", ref)?.date).toBe("2026-11-23");
    expect(parseRequestedDate("tem vaga sexta?", ref)?.date).toBe("2026-11-20");
    expect(parseRequestedDate("tem vaga sexta que vem?", ref)?.date).toBe("2026-11-27");
    expect(parseRequestedDate("e dia 28?", ref)?.date).toBe("2026-11-28");
    expect(parseRequestedDate("no dia 5", ref)?.date).toBe("2026-12-05");
    expect(parseRequestedDate("05/12", ref)?.date).toBe("2026-12-05");
    expect(parseRequestedDate("28 de novembro", ref)?.date).toBe("2026-11-28");
    expect(parseRequestedDate("05/01", ref)?.date).toBe("2027-01-05");
    expect(parseRequestedDate("05/01", ref)?.outOfRange).toBe(false);

    // Data inválida de calendário deve retornar null
    expect(parseRequestedDate("31/02/2026", ref)).toBeNull();
    expect(parseRequestedDate("dia 32", ref)).toBeNull();

    // Data passada e além de 60 dias devem ser sinalizadas
    expect(parseRequestedDate("15/11/2026", ref)?.isPast).toBe(true);
    expect(parseRequestedDate("daqui a 90 dias", ref)?.outOfRange).toBe(true);
    expect(asksAvailability("tem vaga sexta que vem?")).toBe(true);
    expect(asksAvailability("dia 28?")).toBe(true);
    expect(parseExplicitDurationMin("preciso de 3 horas livres")).toBe(180);
  });

  it("calcula encaixe exato por duração contínua (ex.: procedimento de 3h) sem truncar a grade", () => {
    // 08:00..20:00 com ocupado 11:00..12:00 -> para 180 min (3h):
    // 08:00 cabe exato (08:00..11:00), 08:15..11:45 conflitam, 12:00..17:00 cabem, 17:15 passa das 20:00.
    const slots3h = contiguousSlotsForDuration({
      openTime: "08:00",
      closeTime: "20:00",
      slotMinutes: 15,
      durationMin: 180,
      busy: [{ start: "11:00", end: "12:00" }],
    });
    expect(slots3h[0]).toBe("08:00");
    expect(slots3h).not.toContain("08:15");
    expect(slots3h).not.toContain("10:00");
    expect(slots3h).not.toContain("11:45");
    expect(slots3h).toContain("12:00");
    expect(slots3h).toContain("15:00");
    expect(slots3h[slots3h.length - 1]).toBe("17:00");
    expect(slots3h).not.toContain("17:15");

    const summary = formatAvailabilitySlots(slots3h, 15);
    expect(summary).toContain("08:00");
    expect(summary).toContain("12:00 até 17:00");

    // Dia fragmentado sem nenhum bloco contínuo de 3 horas retorna vazio (mesmo tendo vários slots curtos)
    const fragmented3h = contiguousSlotsForDuration({
      openTime: "08:00",
      closeTime: "19:00",
      slotMinutes: 15,
      durationMin: 180,
      busy: [
        { start: "10:00", end: "11:00" },
        { start: "13:00", end: "14:00" },
        { start: "16:00", end: "17:00" },
      ],
    });
    expect(fragmented3h).toEqual([]);

    // Filtro de horário atual (hoje) descarta inícios no passado
    const todaySlots = contiguousSlotsForDuration({
      openTime: "08:00",
      closeTime: "20:00",
      slotMinutes: 30,
      durationMin: 180,
      busy: [],
      nowHHmm: "14:10",
    });
    expect(todaySlots[0]).toBe("14:30");
    expect(todaySlots[todaySlots.length - 1]).toBe("17:00");
  });

  it("herda serviço do histórico e responde disponibilidade exata para datas futuras e bloqueios longos", () => {
    const richCatalog = {
      ...catalog,
      todayDate: "2026-11-18",
      slotMinutes: 15,
      services: [
        ...catalog.services,
        { name: "Luzes", durationMin: 180, price: "R$ 380,00", professionals: ["Kelly Souza"] },
      ],
    };
    const intent = resolveAvailabilityIntentFromMessages({
      incoming: "e no dia 28?",
      history: [{ role: "user", text: "Quero fazer luzes com a Kelly" }],
      catalog: richCatalog,
      referenceDate: "2026-11-18",
    });
    expect(intent.dateMatch?.date).toBe("2026-11-28");
    expect(intent.service?.name).toBe("Luzes");
    expect(intent.service?.durationMin).toBe(180);
    expect(intent.professional?.name).toBe("Kelly Souza");

    const config = normalizeReceptionist({ name: "Luna", emoji: "nenhum" });
    const withSlots = localReceptionistReply({
      config,
      catalog: richCatalog,
      incoming: "tem vaga para luzes dia 28?",
      availability: {
        date: "2026-11-28",
        label: "sábado, 28 de novembro",
        durationMin: 180,
        serviceName: "Luzes",
        slotMinutes: 15,
        isPast: false,
        outOfRange: false,
        professionals: [
          {
            name: "Kelly Souza",
            nickname: null,
            specialty: "Coloração",
            startTimes: ["08:00", "13:00", "13:15", "13:30", "13:45", "14:00", "14:15"],
            summary: "08:00, 13:00 até 14:15",
          },
        ],
      },
    });
    expect(withSlots.text).toContain("sábado, 28 de novembro");
    expect(withSlots.text).toContain("Luzes (3h)");
    expect(withSlots.text).toContain("08:00, 13:00 até 14:15");
    expect(withSlots.text).toMatch(/recepção confirma/);

    const noFit = localReceptionistReply({
      config,
      catalog: richCatalog,
      incoming: "tem vaga para luzes dia 28?",
      availability: {
        date: "2026-11-28",
        label: "sábado, 28 de novembro",
        durationMin: 180,
        serviceName: "Luzes",
        slotMinutes: 15,
        isPast: false,
        outOfRange: false,
        professionals: [
          { name: "Kelly Souza", nickname: null, specialty: "Coloração", startTimes: [], summary: "" },
        ],
      },
    });
    expect(noFit.text).toMatch(/não há encaixe contínuo/i);
    expect(noFit.text).toContain("Luzes (3h)");

    const outOfRange = localReceptionistReply({
      config,
      catalog: richCatalog,
      incoming: "tem vaga daqui a 90 dias?",
      availability: {
        date: "2027-02-16",
        label: "terça-feira, 16 de fevereiro",
        durationMin: 180,
        serviceName: "Luzes",
        slotMinutes: 15,
        isPast: false,
        outOfRange: true,
        professionals: [],
      },
    });
    expect(outOfRange.text).toContain("60 dias");
  });

  it("interpreta horário específico sem confundir com data/duração e informa 14:00 como livre em agenda vazia a partir de 13:30", () => {
    expect(parseRequestedTime("a Ana tem horário hoje às 14:00?")).toBe("14:00");
    expect(parseRequestedTime("tem vaga às 14h?")).toBe("14:00");
    expect(parseRequestedTime("pode ser 14h30?")).toBe("14:30");
    expect(parseRequestedTime("tem às 14?")).toBe("14:00");
    expect(parseRequestedTime("tem vaga às 9h?")).toBe("09:00");
    expect(parseRequestedTime("às 2 da tarde")).toBe("14:00");
    expect(parseRequestedTime("3 e meia da tarde")).toBe("15:30");
    expect(parseRequestedTime("meio-dia")).toBe("12:00");

    // Não deve confundir data, preço ou duração com horário do relógio
    expect(parseRequestedTime("tem vaga dia 14?")).toBeNull();
    expect(parseRequestedTime("no dia 28")).toBeNull();
    expect(parseRequestedTime("14/11")).toBeNull();
    expect(parseRequestedTime("preciso de 3 horas livres")).toBeNull();
    expect(parseRequestedTime("bloco de 2h30")).toBeNull();
    expect(parseRequestedTime("R$ 14,00")).toBeNull();

    // Horários do relógio não podem ser confundidos com duração de serviço
    expect(parseExplicitDurationMin("a Ana tem vaga às 9h30?")).toBeNull();
    expect(parseExplicitDurationMin("tem horário às 2 horas da tarde?")).toBeNull();
    expect(parseExplicitDurationMin("preciso de 2h30 livres")).toBe(150);

    expect(asksAvailability("a Ana tem às 14h?")).toBe(true);

    // Cenário real: agenda da Ana Clara vazia às 13:25, faixas livres 13:30..18:00
    const slotsToday = contiguousSlotsForDuration({
      openTime: "09:00",
      closeTime: "18:15",
      slotMinutes: 15,
      durationMin: 15,
      busy: [],
      nowHHmm: "13:25",
    });
    expect(slotsToday[0]).toBe("13:30");
    expect(slotsToday).toContain("14:00");
    expect(slotsToday[slotsToday.length - 1]).toBe("18:00");

    const emptyAgendaAt14 = {
      date: "2026-11-22",
      label: "domingo, 22 de novembro",
      durationMin: 15,
      serviceName: null,
      slotMinutes: 15,
      isPast: false,
      outOfRange: false,
      requestedTime: "14:00",
      currentTimeHHmm: "13:25",
      professionals: [
        {
          name: "Ana Clara",
          nickname: "Ana",
          specialty: null,
          startTimes: slotsToday,
          summary: formatAvailabilitySlots(slotsToday, 15),
          busy: [],
          workStart: "09:00",
          workEnd: "18:15",
        },
      ],
    };

    const promptBlock = formatAvailabilityForPrompt(emptyAgendaAt14);
    expect(promptBlock).toContain("Horário atual agora no salão: 13:25");
    expect(promptBlock).toContain("14:00");
    expect(promptBlock).toContain("agenda livre (nenhum agendamento neste dia)");
    expect(promptBlock).toContain("HORÁRIO PERGUNTADO 14:00: DISPONÍVEL (LIVRE)");

    const config = normalizeReceptionist({ name: "Luna", emoji: "nenhum" });
    const anaCatalog = {
      ...catalog,
      todayDate: "2026-11-22",
      nowHHmm: "13:25",
      professionals: [
        { name: "Ana Clara", nickname: "Ana", specialty: null, today: slotsToday, tomorrow: [] },
      ],
    };
    const systemPrompt = buildReceptionistSystemPrompt(config, anaCatalog, emptyAgendaAt14);
    expect(systemPrompt).toContain("NUNCA diga que um horário dentro de uma faixa livre está indisponível");
    expect(systemPrompt).toContain("HORÁRIO PERGUNTADO 14:00: DISPONÍVEL (LIVRE)");

    const localOk = localReceptionistReply({
      config,
      catalog: anaCatalog,
      incoming: "a Ana tem horário hoje às 14:00?",
      availability: emptyAgendaAt14,
    });
    expect(localOk.text).toMatch(/Sim!.*14:00 está disponível/i);
    expect(localOk.text).toContain("Ana Clara");
    expect(localOk.text).not.toMatch(/não às 14:00|14:00 não/i);

    // Quando 14:00–15:00 está realmente ocupado, deve marcar INDISPONÍVEL e apontar próximos livres
    const busySlots = contiguousSlotsForDuration({
      openTime: "09:00",
      closeTime: "18:15",
      slotMinutes: 15,
      durationMin: 15,
      busy: [{ start: "14:00", end: "15:00" }],
      nowHHmm: "13:25",
    });
    const busyBlock = formatAvailabilityForPrompt({
      ...emptyAgendaAt14,
      professionals: [
        {
          name: "Ana Clara",
          nickname: "Ana",
          specialty: null,
          startTimes: busySlots,
          summary: formatAvailabilitySlots(busySlots, 15),
          busy: [{ start: "14:00", end: "15:00" }],
        },
      ],
    });
    expect(busyBlock).toContain("horários ocupados: 14:00–15:00");
    expect(busyBlock).toContain("HORÁRIO PERGUNTADO 14:00: INDISPONÍVEL");
    expect(busyBlock).toContain("15:00");

    // Deduplicação de histórico evita enviar a última mensagem da cliente duas vezes para a IA
    const deduped = buildReceptionistHistory(
      [
        { direction: "IN", body: "a Ana tem horário hoje às 14:00?" },
        { direction: "OUT", body: "Oi! Como posso ajudar?" },
        { direction: "IN", body: "Oi" },
      ],
      "a Ana tem horário hoje às 14:00?",
    );
    expect(deduped).toEqual([
      { role: "user", text: "Oi" },
      { role: "assistant", text: "Oi! Como posso ajudar?" },
    ]);
  });

  it("gera janela de 30 dias no agendamento online e valida encaixe completo por duração e expediente", () => {
    const today = "2026-11-21";
    const range = publicBookingRange(today, PUBLIC_BOOKING_MAX_DAYS);
    expect(range.today).toBe("2026-11-21");
    expect(range.maxDate).toBe("2026-12-21");

    const days = buildUpcomingBookingDays(today, PUBLIC_BOOKING_MAX_DAYS);
    expect(days).toHaveLength(31); // hoje + próximos 30 dias
    expect(days[0].date).toBe("2026-11-21");
    expect(days[0].isToday).toBe(true);
    expect(days[1].isTomorrow).toBe(true);
    expect(days[30].date).toBe("2026-12-21");

    expect(isDateInBookingWindow("2026-11-21", today)).toBe(true);
    expect(isDateInBookingWindow("2026-12-15", today)).toBe(true);
    expect(isDateInBookingWindow("2026-12-21", today)).toBe(true);
    expect(isDateInBookingWindow("2026-11-20", today)).toBe(false);
    expect(isDateInBookingWindow("2026-12-22", today)).toBe(false);

    // Dia futuro (+25 dias): procedimento de 180 min (3h) em expediente 09:00..19:00 com ocupado 12:00..13:00
    const futureDate = "2026-12-16";
    const slots = publicBookingSlotsForDate({
      date: futureDate,
      openTime: "09:00",
      closeTime: "19:00",
      slotMinutes: 30,
      durationMin: 180,
      professionalId: "pro-1",
      today,
      busy: [
        {
          professionalId: "pro-1",
          startAt: zonedDateTime(futureDate, "12:00").toISOString(),
          endAt: zonedDateTime(futureDate, "13:00").toISOString(),
        },
        // Outra profissional ocupada no mesmo dia não deve bloquear pro-1
        {
          professionalId: "pro-2",
          startAt: zonedDateTime(futureDate, "13:00").toISOString(),
          endAt: zonedDateTime(futureDate, "16:00").toISOString(),
        },
      ],
    });
    expect(slots).toEqual(["09:00", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00"]);
    // 16:30 + 3h = 19:30 > 19:00 -> não pode aparecer
    expect(slots).not.toContain("16:30");
    expect(slots).not.toContain("09:30");

    // No dia de hoje, horários que já passaram devem ser descartados
    const todaySlots = publicBookingSlotsForDate({
      date: today,
      openTime: "09:00",
      closeTime: "19:00",
      slotMinutes: 30,
      durationMin: 60,
      professionalId: "pro-1",
      today,
      now: zonedDateTime(today, "16:40"),
      busy: [],
    });
    expect(todaySlots).toEqual(["17:00", "17:30", "18:00"]);
  });

  it("calcula duração total de múltiplos serviços e bloqueia encaixes incompatíveis na agenda do profissional", () => {
    const services = [
      { id: "s-corte", name: "Corte", durationMin: 45, priceCents: 9000 },
      { id: "s-escova", name: "Escova", durationMin: 45, priceCents: 7000 },
      { id: "s-hidrata", name: "Hidratação", durationMin: 60, priceCents: 11000 },
    ];

    const totals = calculateSelectedServicesTotals(services, ["s-corte", "s-escova", "s-hidrata", "s-corte"]);
    expect(totals.selectedServices.map((s) => s.id)).toEqual(["s-corte", "s-escova", "s-hidrata"]);
    expect(totals.totalDurationMin).toBe(150);
    expect(totals.totalPriceCents).toBe(27000);
    expect(formatSlotEndTime("14:00", totals.totalDurationMin)).toBe("16:30");

    const pros = [
      { id: "p-ana", name: "Ana", serviceIds: ["s-corte", "s-escova", "s-hidrata"] },
      { id: "p-bia", name: "Bia", serviceIds: ["s-corte", "s-escova"] },
      { id: "p-carla", name: "Carla", serviceIds: [] }, // sem restrição = realiza todos
    ];
    expect(filterEligibleProfessionals(pros, ["s-corte", "s-hidrata"]).map((p) => p.id)).toEqual([
      "p-ana",
      "p-carla",
    ]);

    const today = "2026-11-22";
    const targetDate = "2026-11-25";
    const busy = [
      {
        professionalId: "p-ana",
        startAt: zonedDateTime(targetDate, "14:00").toISOString(),
        endAt: zonedDateTime(targetDate, "15:00").toISOString(),
      },
    ];

    // Com 1 serviço (45 min), 13:00 está livre (13:00..13:45)
    expect(
      isContiguousBlockAvailable({
        date: targetDate,
        openTime: "09:00",
        closeTime: "18:00",
        slotMinutes: 30,
        durationMin: 45,
        professionalId: "p-ana",
        busy,
        today,
        startTime: "13:00",
      }),
    ).toBe(true);

    // Ao somar os 3 serviços (150 min = 2h30), 13:00..15:30 conflita com 14:00..15:00 -> incompatível!
    // E 16:00..18:30 ultrapassa o expediente (18:00) -> incompatível!
    const options = publicBookingSlotOptions({
      date: targetDate,
      openTime: "09:00",
      closeTime: "18:00",
      slotMinutes: 30,
      durationMin: totals.totalDurationMin,
      professionalId: "p-ana",
      busy,
      today,
    });
    const at1130 = options.find((o) => o.start === "11:30");
    const at1300 = options.find((o) => o.start === "13:00");
    const at1500 = options.find((o) => o.start === "15:00");
    const at1600 = options.find((o) => o.start === "16:00");

    expect(at1130).toEqual({ start: "11:30", end: "14:00", available: true });
    expect(at1300).toEqual({ start: "13:00", end: "15:30", available: false, reason: "conflict" });
    expect(at1500).toEqual({ start: "15:00", end: "17:30", available: true });
    expect(at1600).toEqual({ start: "16:00", end: "18:30", available: false, reason: "exceeds_close" });

    // Sem serviços selecionados (duração 0) não deve retornar nenhum encaixe
    expect(
      publicBookingSlotsForDate({
        date: targetDate,
        openTime: "09:00",
        closeTime: "18:00",
        slotMinutes: 30,
        durationMin: 0,
        professionalId: "p-ana",
        busy,
        today,
      }),
    ).toEqual([]);
  });

  it("lê fromMe, status, QR e eventos do webhook da Evolution", () => {
    expect(isEvolutionFromMe({ data: { key: { fromMe: true, remoteJid: "5511999999999@s.whatsapp.net" } } })).toBe(true);
    expect(isEvolutionFromMe({ data: { fromMe: true, remoteJid: "5511999999999@s.whatsapp.net" } })).toBe(true);
    expect(isEvolutionFromMe({ data: { key: { fromMe: false, remoteJid: "5511999999999@s.whatsapp.net" } } })).toBe(false);
    expect(extractPhone({ data: { key: { remoteJid: "120363@g.us" } } })).toBe("");
    expect(extractPhone({ data: { key: { remoteJid: "5511988887777@s.whatsapp.net" } } })).toBe("5511988887777");
    expect(extractPhone({ data: { remoteJid: "5511988887777@s.whatsapp.net" } })).toBe("5511988887777");
    expect(
      extractPhone({
        event: "messages.update",
        data: [{ key: { remoteJid: "5511988887777@s.whatsapp.net", fromMe: false, id: "ACK1" }, status: "READ" }],
      }),
    ).toBe("5511988887777");
    expect(extractEvolutionMessageId({ data: { key: { id: "BAE5F6" } } })).toBe("BAE5F6");
    expect(extractEvolutionMessageId({ data: { keyId: "ACK1" } })).toBe("ACK1");
    expect(evolutionWebhookKind({ event: "MESSAGES_UPSERT" })).toBe("messages-upsert");
    expect(evolutionWebhookKind({ event: "messages.update" })).toBe("messages-update");
    expect(evolutionWebhookKind({ event: "QRCODE_UPDATED" })).toBe("qrcode");
    expect(evolutionWebhookKind({ event: "connection.update" })).toBe("connection");
    expect(EVOLUTION_WEBHOOK_EVENTS).toEqual(
      expect.arrayContaining(["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE", "QRCODE_UPDATED"]),
    );
    expect(
      extractQrBase64({
        event: "QRCODE_UPDATED",
        data: { qrcode: { base64: "data:image/png;base64,abc" } },
      }),
    ).toBe("data:image/png;base64,abc");
  });

  it("valida autenticação HMAC por tenant e lê mensagens @lid, efêmeras, mídia e em lote da Evolution", () => {
    const secret = "evo-super-secret-key";
    const token = evolutionWebhookToken(secret, "studio-aurora");
    expect(token).toHaveLength(32);
    expect(evolutionWebhookUrl("https://beauty.megaflood.cloud", "studio-aurora", token)).toBe(
      `https://beauty.megaflood.cloud/api/webhooks/evolution?tenant=studio-aurora&token=${token}`,
    );

    // Aceita header apikey ou token HMAC válido do mesmo tenant
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "studio-aurora", headerSecret: secret })).toBe(true);
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "studio-aurora", queryToken: token })).toBe(true);
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "studio-aurora", headerToken: token })).toBe(true);

    // Rejeita segredo errado, token de outro salão ou vazio
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "studio-aurora", headerSecret: "errado" })).toBe(false);
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "barbearia-norte", queryToken: token })).toBe(false);
    expect(verifyEvolutionWebhookAuth({ expectedSecret: secret, slug: "studio-aurora" })).toBe(false);
    expect(verifyEvolutionWebhookAuth({ expectedSecret: "", slug: "studio-aurora", queryToken: token })).toBe(false);

    // Extrai telefone real quando WhatsApp envia @lid + remoteJidAlt ou sufixo :device, ignorando status/newsletter
    expect(
      extractPhone({
        data: {
          key: {
            remoteJid: "123456789012345@lid",
            remoteJidAlt: "5511977776666:12@s.whatsapp.net",
          },
        },
      }),
    ).toBe("5511977776666");
    expect(extractPhone({ data: { key: { remoteJid: "status@broadcast" } } })).toBe("");
    expect(extractPhone({ data: { key: { remoteJid: "120363999@newsletter" } } })).toBe("");
    expect(extractEvolutionInstance({ instance: "mb-studio-aurora" })).toBe("mb-studio-aurora");

    // Desembrulha mensagens efêmeras, visualização única, legendas, áudio e respostas de botão/lista
    expect(
      extractInboundText({
        data: {
          message: {
            ephemeralMessage: {
              message: { conversation: "Oi, tem vaga sexta?" },
            },
          },
        },
      }),
    ).toBe("Oi, tem vaga sexta?");
    expect(
      extractInboundText({
        data: {
          message: {
            viewOnceMessageV2: {
              message: { extendedTextMessage: { text: "Quero marcar luzes" } },
            },
          },
        },
      }),
    ).toBe("Quero marcar luzes");
    expect(extractInboundText({ data: { message: { imageMessage: { caption: "Foto referência" } } } })).toBe("Foto referência");
    expect(extractInboundText({ data: { message: { audioMessage: { seconds: 8 } } } })).toBe("[Áudio recebido]");
    expect(
      extractInboundText({
        data: { message: { buttonsResponseMessage: { selectedDisplayText: "Confirmar horário" } } },
      }),
    ).toBe("Confirmar horário");
    expect(
      extractInboundText({
        data: { message: { listResponseMessage: { title: "Escova modelada" } } },
      }),
    ).toBe("Escova modelada");

    // Quebra payloads em lote (array data ou data.messages)
    const batch = extractWebhookMessagePayloads({
      event: "MESSAGES_UPSERT",
      data: [{ key: { id: "1" } }, { key: { id: "2" } }],
    });
    expect(batch).toHaveLength(2);
    const wrappedBatch = extractWebhookMessagePayloads({
      event: "MESSAGES_UPSERT",
      data: { messages: [{ key: { id: "a" } }, { key: { id: "b" } }] },
    });
    expect(wrappedBatch).toHaveLength(2);
  });
});

describe("WhatsApp API oficial", () => {
  it("lê texto e botão do webhook da Meta", () => {
    expect(normalizeWhatsAppProvider("official")).toBe("official");
    expect(normalizeWhatsAppProvider("evolution")).toBe("evolution");
    expect(isMetaConfigured({ phoneNumberId: "123", accessToken: "EAAG" })).toBe(true);
    expect(isMetaConfigured({ phoneNumberId: "123", accessToken: "" })).toBe(false);
    expect(metaGraphUrl("v21.0", "123/messages")).toBe("https://graph.facebook.com/v21.0/123/messages");
    expect(metaVerifyChallenge({ mode: "subscribe", token: "abc", challenge: "42" }, "abc")).toBe("42");
    expect(metaVerifyChallenge({ mode: "subscribe", token: "abc", challenge: "42" }, "nope")).toBeNull();
    expect(metaSignatureOk("{}", "sha256=nope", "")).toBe(true);

    const inbound = extractMetaInbound({
      object: "whatsapp_business_account",
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { phone_number_id: "1099" },
                contacts: [{ wa_id: "5511988887777", profile: { name: "Ana" } }],
                messages: [
                  { from: "5511988887777", id: "wamid.1", type: "text", text: { body: "tem horário da Camila?" } },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(inbound).toEqual([
      {
        phoneNumberId: "1099",
        phone: "5511988887777",
        body: "tem horário da Camila?",
        waId: "wamid.1",
        name: "Ana",
      },
    ]);
    expect(extractMetaInbound({ entry: [{ changes: [{ value: { statuses: [{ id: "1" }] } }] }] })).toEqual([]);
  });

  it("escolhe o canal ativo sem misturar Evolution e oficial", () => {
    expect(
      isSalonWhatsAppConnected({
        whatsappProvider: "official",
        metaStatus: "open",
        metaPhoneNumberId: "1",
        metaAccessToken: "token",
        evolutionStatus: "open",
        evolutionInstance: "mb-x",
      }),
    ).toBe(true);
    expect(
      isSalonWhatsAppConnected({
        whatsappProvider: "official",
        metaStatus: "close",
        metaPhoneNumberId: "1",
        metaAccessToken: "token",
        evolutionStatus: "open",
        evolutionInstance: "mb-x",
      }),
    ).toBe(false);
    expect(
      isSalonWhatsAppConnected({
        whatsappProvider: "evolution",
        evolutionStatus: "open",
        evolutionInstance: "mb-x",
        metaStatus: "open",
        metaPhoneNumberId: "1",
        metaAccessToken: "token",
      }),
    ).toBe(true);
  });
});

describe("boas práticas do WhatsApp", () => {
  it("varia texto, calcula delay e reconhece confirmação de lembrete", () => {
    expect(spin("{a|b}", () => 0)).toBe("a");
    expect(spin("{a|b}", () => 0.99)).toBe("b");
    expect(spin("Oi {{nome}}")).toBe("Oi {{nome}}");
    expect(typingDelayMs("oi")).toBeGreaterThanOrEqual(2000);
    expect(typingDelayMs("x".repeat(400))).toBe(5000);
    expect(isConfirmReply("1")).toBe(true);
    expect(isConfirmReply("Sim!")).toBe(true);
    expect(isConfirmReply("quanto custa")).toBe(false);
    expect(looksLikeReminderPrompt("Pode me responder com 1 para confirmar seu horário de amanhã?")).toBe(true);
    expect(looksLikeReminderPrompt("tem horário da Camila?")).toBe(false);
    expect(HUMAN_TYPING_DELAY_MS).toBe(1200);
    expect(BOT_PAUSE_HOURS).toBe(2);
    expect(isConversationBotPaused({ botPaused: true })).toBe(true);
    expect(isConversationBotPaused({ botPaused: false, botPausedUntil: null })).toBe(false);
    expect(isConversationBotPaused({ botPaused: false, botPausedUntil: botPausedUntilFromNow(2, new Date("2026-11-02T15:00:00-03:00")) }, new Date("2026-11-02T16:00:00-03:00"))).toBe(true);
    expect(isConversationBotPaused({ botPaused: false, botPausedUntil: botPausedUntilFromNow(2, new Date("2026-11-02T12:00:00-03:00")) }, new Date("2026-11-02T16:00:00-03:00"))).toBe(false);
  });
});

describe("visão geral, receita 7d e profissional do dia", () => {
  it("faz parse de reais tanto pt-BR quanto decimal com ponto", () => {
    expect(parseBRLToCents("R$ 1.230,50")).toBe(123050);
    expect(parseBRLToCents("100.50")).toBe(10050);
    expect(parseBRLToCents("1.000")).toBe(100000);
    expect(parseBRLToCents("-50,00")).toBe(-5000);
  });

  it("calcula KPIs do dia atual sem duplicar receita de agendamentos com comanda", () => {
    const overview = buildTodayOverview({
      today: "2026-11-20",
      todayIncomeCents: 15000,
      appointments: [
        { status: "CONFIRMED", hasComanda: false, items: [{ priceCents: 12000 }] },
        { status: "PENDING", hasComanda: true, items: [{ priceCents: 8000 }] },
        { status: "COMPLETED", hasComanda: true, items: [{ priceCents: 15000 }] },
        { status: "CANCELLED", hasComanda: false, items: [{ priceCents: 9000 }] },
      ],
      openComandas: [
        {
          discountCents: 1000,
          creditCents: 0,
          cashbackCents: 0,
          items: [{ quantity: 1, priceCents: 8000, discountCents: 0 }],
        },
      ],
    });
    expect(overview).toMatchObject({
      appointmentsTotal: 3,
      appointmentsConfirmed: 1,
      appointmentsPending: 1,
      appointmentsCompleted: 1,
      appointmentsCancelled: 1,
      openComandasCount: 1,
      openComandasCents: 7000,
      realizedRevenueCents: 15000,
      scheduledRemainingCents: 12000,
      expectedRevenueCents: 34000,
      realizedPct: 44,
    });
  });

  it("monta série diária de receita dos últimos 7 dias com média, pico e variação", () => {
    const result = buildLast7DaysRevenue({
      today: "2026-11-20",
      prevTotalCents: 50000,
      income: [
        { date: "2026-11-10", amountCents: 99900 },
        { date: "2026-11-14", amountCents: 10000 },
        { date: "2026-11-18", amountCents: 25000 },
        { date: "2026-11-18", amountCents: 15000 },
        { date: "2026-11-20", amountCents: 20000 },
      ],
    });

    expect(result.from).toBe("2026-11-14");
    expect(result.to).toBe("2026-11-20");
    expect(result.days).toHaveLength(7);
    expect(result.totalCents).toBe(70000);
    expect(result.averageCents).toBe(10000);
    expect(result.deltaPct).toBe(40);
    expect(result.peakDay).toMatchObject({
      date: "2026-11-18",
      revenueCents: 40000,
      revenueBRL: 400,
      transactionsCount: 2,
      isPeak: true,
    });
  });

  it("identifica o Profissional do Dia por atendimentos e por comissões nas últimas 24h", () => {
    const result = buildProfessionalOfTheDay({
      attendances: [
        { professionalId: "p1", name: "Ana Silva", specialty: "Cabelo", color: "#2563EB", priceCents: 8000 },
        { professionalId: "p1", name: "Ana Silva", specialty: "Cabelo", color: "#2563EB", priceCents: 9000 },
        { professionalId: "p2", name: "Bruno Costa", specialty: "Coloração", color: "#8B5CF6", priceCents: 45000 },
      ],
      commissions: [
        { professionalId: "p1", name: "Ana Silva", specialty: "Cabelo", color: "#2563EB", amountCents: 6800 },
        { professionalId: "p2", name: "Bruno Costa", specialty: "Coloração", color: "#8B5CF6", amountCents: 22500 },
      ],
    });

    expect(result.byAttendances).toMatchObject({ professionalId: "p1", attendances: 2 });
    expect(result.byCommissions).toMatchObject({ professionalId: "p2", commissionCents: 22500 });
    expect(result.defaultCriterion).toBe("attendances");
  });
});

describe("pacotes de serviços e produtos", () => {
  it("calcula descontos por item e total geral com crédito e cashback", () => {
    const discMoney = packageItemDiscountCents({
      quantity: 4,
      unitPriceCents: 3500,
      discount: "10,00",
      discountType: "money",
    });
    expect(discMoney).toBe(1000);
    expect(packageItemLineTotalCents({ quantity: 4, unitPriceCents: 3500, discountCents: discMoney })).toBe(13000);

    const discPct = packageItemDiscountCents({
      quantity: 2,
      unitPriceCents: 4000,
      discount: "25",
      discountType: "percent",
    });
    expect(discPct).toBe(2000);

    expect(
      packageTotalCents({
        items: [
          { quantity: 4, unitPriceCents: 3500, discountCents: 1000 },
          { quantity: 2, unitPriceCents: 4000, discountCents: 2000 },
        ],
        discountCents: 1000,
        creditCents: 500,
        cashbackCents: 500,
      }),
    ).toBe(17000);
  });

  it("classifica status efetivo considerando validade e saldo", () => {
    const now = new Date("2026-11-25T12:00:00Z");
    expect(isClientPackageExpired("2026-11-24T23:59:00Z", now)).toBe(true);
    expect(isClientPackageExpired("2026-12-25T23:59:00Z", now)).toBe(false);
    expect(effectiveClientPackageStatus({ status: "ACTIVE", remaining: 2, expiresAt: "2026-12-25T23:59:00Z" }, now)).toBe("ACTIVE");
    expect(effectiveClientPackageStatus({ status: "ACTIVE", remaining: 2, expiresAt: "2026-11-20T23:59:00Z" }, now)).toBe("EXPIRED");
    expect(effectiveClientPackageStatus({ status: "ACTIVE", remaining: 0, expiresAt: null }, now)).toBe("CONSUMED");
    expect(effectiveClientPackageStatus({ status: "CANCELLED", remaining: 3, expiresAt: null }, now)).toBe("CANCELLED");
    expect(formatBirthdayLabel("1990-06-25")).toBe("Aniversário em 25, junho");
    expect(formatBirthdayLabel(null)).toBe("Aniversário não definido");
  });

  it("reconhece item disponível no pacote respeitando validade, prioridade de vencimento e saldo já alocado", () => {
    const now = new Date("2026-11-25T12:00:00Z");
    const balances: ClientPackageBalanceItem[] = [
      {
        id: "item-expired",
        clientPackageId: "pkg-0",
        packageNumber: 560,
        packageName: "Vencido",
        type: "SERVICE",
        catalogId: "svc-manicure",
        description: "Manicure",
        totalQty: 4,
        remainingQty: 4,
        unitPriceCents: 3500,
        purchasedAt: "2026-09-01T12:00:00Z",
        expiresAt: "2026-11-01T23:59:00Z",
      },
      {
        id: "item-no-exp",
        clientPackageId: "pkg-2",
        packageNumber: 566,
        packageName: "Combo",
        type: "SERVICE",
        catalogId: "svc-manicure",
        description: "Manicure",
        totalQty: 2,
        remainingQty: 2,
        unitPriceCents: 3500,
        purchasedAt: "2026-11-10T12:00:00Z",
        expiresAt: null,
      },
      {
        id: "item-exp-soon",
        clientPackageId: "pkg-1",
        packageNumber: 565,
        packageName: "Urgente",
        type: "SERVICE",
        catalogId: "svc-manicure",
        description: "Manicure",
        totalQty: 2,
        remainingQty: 1,
        unitPriceCents: 3500,
        purchasedAt: "2026-11-15T12:00:00Z",
        expiresAt: "2026-12-01T23:59:00Z",
      },
      {
        id: "item-prod",
        clientPackageId: "pkg-2",
        packageNumber: 566,
        packageName: "Combo",
        type: "PRODUCT",
        catalogId: "prod-acetona",
        description: "Acetona",
        totalQty: 1,
        remainingQty: 1,
        unitPriceCents: 1500,
        purchasedAt: "2026-11-10T12:00:00Z",
        expiresAt: null,
      },
    ];

    // Prefere o pacote que vence antes (ignorando o vencido)
    const first = matchAvailablePackageItem(balances, "SERVICE", "svc-manicure", 1, {}, now);
    expect(first?.id).toBe("item-exp-soon");

    // Quando o primeiro já foi alocado na mesma comanda, cai para o segundo pacote com saldo
    const second = matchAvailablePackageItem(balances, "SERVICE", "svc-manicure", 1, { "item-exp-soon": 1 }, now);
    expect(second?.id).toBe("item-no-exp");

    // Quando todo o saldo já está alocado, retorna null
    const none = matchAvailablePackageItem(
      balances,
      "SERVICE",
      "svc-manicure",
      1,
      { "item-exp-soon": 1, "item-no-exp": 2 },
      now,
    );
    expect(none).toBeNull();

    // Também reconhece produtos
    const prodMatch = matchAvailablePackageItem(balances, "PRODUCT", "prod-acetona", 1, {}, now);
    expect(prodMatch?.id).toBe("item-prod");
    expect(moduleFromPath("/pacotes")).toBe("comandas");
  });
});

describe("reabertura de comanda fechada (somente admin)", () => {
  it("libera reabertura apenas para perfis administradores", () => {
    const owner = resolveAccess({ role: "OWNER" });
    const superAdmin = resolveAccess({ role: "SUPER_ADMIN" });
    const manager = resolveAccess({ role: "MANAGER" });
    const reception = resolveAccess({ role: "RECEPTIONIST" });
    const professional = resolveAccess({ role: "PROFESSIONAL" });
    const adminProfile = resolveAccess({
      role: "MANAGER",
      profile: { id: "adm-1", name: "Administrador", isAdmin: true, grants: "{}" },
    });

    expect(canReopenComandas(owner)).toBe(true);
    expect(canReopenComandas(superAdmin)).toBe(true);
    expect(canReopenComandas(adminProfile)).toBe(true);
    expect(canReopenComandas(manager)).toBe(false);
    expect(canReopenComandas(reception)).toBe(false);
    expect(canReopenComandas(professional)).toBe(false);
  });

  it("valida regras de bloqueio ao reabrir comanda", () => {
    expect(reopenComandaGuards({ status: "OPEN", commissions: [], invoices: [] })).toEqual({
      ok: false,
      error: "Somente comandas fechadas podem ser reabertas.",
    });
    expect(
      reopenComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PAID" }],
        invoices: [],
      }),
    ).toEqual({
      ok: false,
      error: "Não é possível reabrir: há comissão já paga para esta comanda.",
    });
    expect(
      reopenComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PENDING" }],
        invoices: [{ status: "AUTHORIZED" }],
      }),
    ).toEqual({
      ok: false,
      error: "Cancele a nota fiscal emitida antes de reabrir esta comanda.",
    });
    expect(
      reopenComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PENDING" }],
        invoices: [{ status: "CANCELLED" }, { status: "REJECTED" }],
      }),
    ).toEqual({ ok: true });
  });

  it("permite excluir comanda apenas quando usuário tem permissão comandas.remove", () => {
    const owner = resolveAccess({ role: "OWNER" });
    const manager = resolveAccess({ role: "MANAGER" });
    const reception = resolveAccess({ role: "RECEPTIONIST" });
    const professional = resolveAccess({ role: "PROFESSIONAL", professionalId: "pro-1" });

    expect(canAccess(owner, "comandas", "remove")).toBe(true);
    expect(canAccess(manager, "comandas", "remove")).toBe(true);
    expect(canAccess(reception, "comandas", "remove")).toBe(false);
    expect(canAccess(professional, "comandas", "remove")).toBe(false);

    const receptionWithDelete = resolveAccess({
      role: "RECEPTIONIST",
      accessJson: serializeAccess({
        admin: false,
        modules: { comandas: { access: true, create: true, edit: true, remove: true } },
      }),
    });
    expect(canAccess(receptionWithDelete, "comandas", "remove")).toBe(true);
  });

  it("valida regras de bloqueio ao excluir comanda", () => {
    expect(deleteComandaGuards({ status: "OPEN", commissions: [], invoices: [] })).toEqual({ ok: true });
    expect(
      deleteComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PENDING" }],
        invoices: [{ status: "CANCELLED" }],
      }),
    ).toEqual({ ok: true });
    expect(deleteComandaGuards({ status: "CANCELLED", commissions: [], invoices: [] })).toEqual({
      ok: false,
      error: "Esta comanda já foi excluída.",
    });
    expect(
      deleteComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PAID" }],
        invoices: [],
      }),
    ).toEqual({
      ok: false,
      error: "Não é possível excluir: há comissão já paga para esta comanda.",
    });
    expect(
      deleteComandaGuards({
        status: "CLOSED",
        commissions: [{ status: "PENDING" }],
        invoices: [{ status: "AUTHORIZED" }],
      }),
    ).toEqual({
      ok: false,
      error: "Cancele a nota fiscal emitida antes de excluir esta comanda.",
    });
  });

  it("estorna crédito, cashback e estoque ao reabrir comanda", () => {
    // Cliente tinha R$ 20 de cashback, resgatou R$ 10 (-1000) e ganhou R$ 5 (+500) -> ficou com R$ 15 (1500)
    // Também usou R$ 30 (3000) de crédito (ficou com 0). Ao reabrir, volta para R$ 30 crédito e R$ 20 cashback.
    const balances = computeReopenedBalances({
      clientCreditCents: 0,
      clientCashbackCents: 1500,
      comandaCreditCents: 3000,
      cashbackMovements: [{ amountCents: -1000 }, { amountCents: 500 }],
    });
    expect(balances).toEqual({ creditCents: 3000, cashbackCents: 2000 });

    const stockDeltas = aggregateStockReversal([
      { productId: "prod-1", type: "OUT", quantity: 2 },
      { productId: "prod-1", type: "OUT", quantity: 0.5 },
      { productId: "prod-2", type: "OUT", quantity: 1 },
    ]);
    expect(stockDeltas.get("prod-1")).toBe(2.5);
    expect(stockDeltas.get("prod-2")).toBe(1);
  });
});

describe("bloqueio de horários na agenda e permissão configurável", () => {
  it("respeita padrões por perfil e permite habilitar para colaboradores nas permissões", () => {
    expect(canBlockAgendaSlots(resolveAccess({ role: "OWNER" }))).toBe(true);
    expect(canBlockAgendaSlots(resolveAccess({ role: "SUPER_ADMIN" }))).toBe(true);
    expect(canBlockAgendaSlots(resolveAccess({ role: "MANAGER" }))).toBe(true);
    expect(canBlockAgendaSlots(resolveAccess({ role: "RECEPTIONIST" }))).toBe(true);

    // Por padrão, colaborador (PROFESSIONAL) não pode bloquear horários até ser liberado nas permissões
    const defaultProfessional = resolveAccess({ role: "PROFESSIONAL", professionalId: "prof-1" });
    expect(canBlockAgendaSlots(defaultProfessional)).toBe(false);
    expect(canViewAllAgenda(defaultProfessional)).toBe(false);

    // Perfil de permissão com agenda.blockSlots habilitado libera apenas bloqueio sem exigir agenda.create
    const customStored = roleDefaultGrants("PROFESSIONAL");
    customStored.modules = {
      ...customStored.modules,
      agenda: { ...customStored.modules?.agenda, blockSlots: true },
    };
    const viaProfile = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "prof-1",
      profile: {
        id: "prof-bloqueio",
        name: "Colaborador com bloqueio",
        isAdmin: false,
        grants: serializeAccess(customStored),
      },
    });
    expect(canBlockAgendaSlots(viaProfile)).toBe(true);
    expect(canAccess(viaProfile, "agenda", "create")).toBe(false);
    expect(canViewAllAgenda(viaProfile)).toBe(false);

    // Permissão individual (accessJson) também funciona
    const viaUserOverride = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "prof-1",
      accessJson: serializeAccess(customStored),
    });
    expect(canBlockAgendaSlots(viaUserOverride)).toBe(true);

    // Sem acesso ao módulo Agenda, blockSlots não tem efeito
    const noAgendaAccess = sanitizeGrants({
      agenda: { access: false, blockSlots: true },
    });
    const blockedAccess = resolveAccess({
      role: "PROFESSIONAL",
      professionalId: "prof-1",
      accessJson: serializeAccess({ admin: false, modules: noAgendaAccess }),
    });
    expect(canBlockAgendaSlots(blockedAccess)).toBe(false);
  });

  it("valida janela de bloqueio (ex: ausência de 2h) e detecta conflito com agendamentos", () => {
    const valid = validateScheduleBlockWindow({
      date: "2026-11-26",
      startTime: "14:00",
      endTime: "16:00",
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.startMin).toBe(14 * 60);
      expect(valid.endMin).toBe(16 * 60);
      expect(valid.durationMin).toBe(120);
      const blockStart = zonedDateTime("2026-11-26", "14:00");
      const blockEnd = zonedDateTime("2026-11-26", "16:00");
      // Agendamento às 15:00-15:45 conflita com bloqueio das 14:00-16:00
      const apptStart = zonedDateTime("2026-11-26", "15:00");
      const apptEnd = zonedDateTime("2026-11-26", "15:45");
      expect(hasConflict({ start: apptStart, end: apptEnd }, [{ start: blockStart, end: blockEnd }])).toBe(true);
      // Agendamento às 16:00-16:45 (logo após o bloqueio) não conflita
      const afterStart = zonedDateTime("2026-11-26", "16:00");
      const afterEnd = zonedDateTime("2026-11-26", "16:45");
      expect(hasConflict({ start: afterStart, end: afterEnd }, [{ start: blockStart, end: blockEnd }])).toBe(false);
    }

    expect(validateScheduleBlockWindow({ date: "26/11/2026", startTime: "14:00", endTime: "16:00" }).ok).toBe(false);
    expect(validateScheduleBlockWindow({ date: "2026-11-26", startTime: "14:00", endTime: "14:00" }).ok).toBe(false);
    expect(validateScheduleBlockWindow({ date: "2026-11-26", startTime: "16:00", endTime: "14:00" }).ok).toBe(false);
    expect(validateScheduleBlockWindow({ date: "2026-11-26", startTime: "14:00", endTime: "14:03" }).ok).toBe(false);
  });
});

describe("tour guiado de primeiros acessos (onboarding)", () => {
  it("libera tour apenas para perfis com permissão de configuração da empresa", () => {
    expect(canRunOnboardingTour(resolveAccess({ role: "OWNER" }))).toBe(true);
    expect(canRunOnboardingTour(resolveAccess({ role: "MANAGER" }))).toBe(true);
    expect(canRunOnboardingTour(resolveAccess({ role: "PROFESSIONAL" }))).toBe(false);
    expect(normalizeTourStatus("IN_PROGRESS")).toBe("IN_PROGRESS");
    expect(normalizeTourStatus("INVALID")).toBe("PENDING");
  });

  it("calcula progresso real das etapas essenciais e auto-abertura nos primeiros acessos", () => {
    const fresh = buildOnboardingState({
      salonName: "Studio Bela",
      salonSlug: "studio-bela",
      phone: "",
      city: "",
      address: "",
      openTime: "08:00",
      closeTime: "20:00",
      activeServicesCount: 0,
      activeProfessionalsCount: 0,
      linkedProfessionalsCount: 0,
      clientsCount: 0,
      appointmentsCount: 0,
      whatsappConnected: false,
      canRunTour: true,
      tourStatus: "PENDING",
    });

    expect(fresh.completedCount).toBe(0);
    expect(fresh.totalCount).toBe(6);
    expect(fresh.percent).toBe(0);
    expect(fresh.shouldAutoOpen).toBe(true);
    expect(fresh.shouldResumeDock).toBe(false);
    expect(fresh.nextStepIndex).toBe(0);
    expect(fresh.steps[0].statusDetail).toContain("telefone");
    expect(fresh.steps[0].statusDetail).toContain("cidade/endereço");

    // Empresa preencheu salão, cadastrou serviços e 1 profissional sem vincular serviços
    const partial = buildOnboardingState({
      salonName: "Studio Bela",
      salonSlug: "studio-bela",
      phone: "11999990000",
      city: "São Paulo",
      openTime: "09:00",
      closeTime: "19:00",
      activeServicesCount: 4,
      activeProfessionalsCount: 1,
      linkedProfessionalsCount: 0,
      clientsCount: 0,
      appointmentsCount: 0,
      whatsappConnected: false,
      canRunTour: true,
      tourStatus: "IN_PROGRESS",
      savedStepIndex: 1,
    });

    expect(partial.completedCount).toBe(2);
    expect(partial.nextStepIndex).toBe(2);
    expect(partial.steps[2].completed).toBe(false);
    expect(partial.steps[2].statusDetail).toContain("falta vincular serviços");
    expect(partial.shouldAutoOpen).toBe(false);
    expect(partial.shouldResumeDock).toBe(true);

    // Tudo preenchido não reabre automaticamente
    const complete = buildOnboardingState({
      salonName: "Studio Bela",
      salonSlug: "studio-bela",
      phone: "11999990000",
      city: "São Paulo",
      openTime: "09:00",
      closeTime: "19:00",
      activeServicesCount: 4,
      activeProfessionalsCount: 2,
      linkedProfessionalsCount: 2,
      clientsCount: 10,
      appointmentsCount: 3,
      whatsappConnected: true,
      canRunTour: true,
      tourStatus: "PENDING",
    });

    expect(complete.allDone).toBe(true);
    expect(complete.percent).toBe(100);
    expect(complete.shouldAutoOpen).toBe(false);

    // Suporte em personificação não dispara tour
    const impersonated = buildOnboardingState({
      salonName: "Studio Bela",
      salonSlug: "studio-bela",
      activeServicesCount: 0,
      activeProfessionalsCount: 0,
      linkedProfessionalsCount: 0,
      clientsCount: 0,
      appointmentsCount: 0,
      whatsappConnected: false,
      canRunTour: true,
      isImpersonating: true,
      tourStatus: "PENDING",
    });
    expect(impersonated.canRunTour).toBe(false);
    expect(impersonated.shouldAutoOpen).toBe(false);
  });

  it("identifica corretamente se o usuário está na tela e aba da etapa ativa", () => {
    const state = buildOnboardingState({
      salonName: "Studio Bela",
      salonSlug: "studio-bela",
      activeServicesCount: 0,
      activeProfessionalsCount: 0,
      linkedProfessionalsCount: 0,
      clientsCount: 0,
      appointmentsCount: 0,
      whatsappConnected: false,
      canRunTour: true,
    });
    const salonStep = state.steps.find((s) => s.id === "salon_profile")!;
    const whatsappStep = state.steps.find((s) => s.id === "whatsapp")!;

    expect(isLocationMatchingStep("/configuracoes", "", salonStep)).toBe(true);
    expect(isLocationMatchingStep("/configuracoes", "tab=salao", salonStep)).toBe(true);
    expect(isLocationMatchingStep("/configuracoes", "tab=whatsapp", salonStep)).toBe(false);
    expect(isLocationMatchingStep("/configuracoes", "tab=whatsapp", whatsappStep)).toBe(true);
    expect(isLocationMatchingStep("/configuracoes", "", whatsappStep)).toBe(false);
  });

  it("monta tour de Fornecedor com cobertura, catálogo, promoções, pedidos e recursos do portal", () => {
    const fresh = buildSupplierOnboardingState({
      companyName: "Beleza Atacado",
      companySlug: "beleza-atacado",
      phone: "",
      city: "",
      address: "",
      servedCitiesCount: 0,
      payMethodsCount: 2,
      deliveryMinCents: 0,
      deliveryFeeCents: 0,
      activeProductsCount: 0,
      activePromotionsCount: 0,
      ordersCount: 0,
      tourStatus: "PENDING",
    });

    expect(fresh.portal).toBe("SUPPLIER");
    expect(fresh.homeHref).toBe("/fornecedor");
    expect(fresh.shouldAutoOpen).toBe(true);
    expect(fresh.steps.length).toBe(4);
    expect(fresh.features.length).toBeGreaterThanOrEqual(5);
    expect(fresh.steps[0].statusDetail).toContain("cidades atendidas");

    // Exact path: `/fornecedor` não pode casar com `/fornecedor/empresa`
    const productsStep = fresh.steps.find((s) => s.id === "supplier_products")!;
    expect(isLocationMatchingStep("/fornecedor", "", productsStep)).toBe(true);
    expect(isLocationMatchingStep("/fornecedor/empresa", "", productsStep)).toBe(false);

    const ready = buildSupplierOnboardingState({
      companyName: "Beleza Atacado",
      companySlug: "beleza-atacado",
      phone: "11988887777",
      city: "São Paulo",
      address: "Rua Central, 100",
      servedCitiesCount: 5,
      payMethodsCount: 3,
      deliveryMinCents: 15000,
      deliveryFeeCents: 1200,
      activeProductsCount: 12,
      activePromotionsCount: 2,
      ordersCount: 4,
      tourStatus: "PENDING",
    });
    expect(ready.allDone).toBe(true);
    expect(ready.shouldAutoOpen).toBe(false);
  });

  it("monta tour de Parceiro com white-label, landing, Pix, links, clientes e painel de comissões", () => {
    const fresh = buildPartnerOnboardingState({
      brandName: "Studio Pro CRM",
      slug: "studiopro",
      commissionBps: 2500,
      holdDays: 30,
      hasLogo: false,
      hasCustomHost: false,
      hasLandingCopy: false,
      hasPayoutInfo: false,
      referredCount: 0,
      paidInvoicesCount: 0,
      tourStatus: "PENDING",
    });

    expect(fresh.portal).toBe("PARTNER");
    expect(fresh.homeHref).toBe("/parceiro");
    expect(fresh.shouldAutoOpen).toBe(true);
    expect(fresh.steps.length).toBe(6);
    expect(fresh.essentialTotalCount).toBe(3);
    expect(fresh.features.length).toBeGreaterThanOrEqual(6);
    expect(fresh.features.some((f) => f.title.includes("25%"))).toBe(true);

    // Exact path: `/parceiro` não casa com `/parceiro/links`
    const dashboardStep = fresh.steps.find((s) => s.id === "partner_dashboard")!;
    expect(isLocationMatchingStep("/parceiro", "", dashboardStep)).toBe(true);
    expect(isLocationMatchingStep("/parceiro/links", "", dashboardStep)).toBe(false);

    const configured = buildPartnerOnboardingState({
      brandName: "Studio Pro CRM",
      slug: "studiopro",
      commissionBps: 2500,
      holdDays: 30,
      hasLogo: true,
      hasCustomHost: true,
      customHost: "crm.studiopro.com.br",
      hasLandingCopy: true,
      hasPayoutInfo: true,
      referredCount: 3,
      paidInvoicesCount: 2,
      tourStatus: "PENDING",
    });
    expect(configured.allEssentialDone).toBe(true);
    expect(configured.allDone).toBe(true);
    expect(configured.shouldAutoOpen).toBe(false);
  });
});

describe("busca direta de fotos na internet", () => {
  it("monta consulta de produto combinando marca sem duplicar", () => {
    expect(buildImageSearchQuery("Esmalte Branco", "product", "Risqué")).toBe("Esmalte Branco Risqué");
    expect(buildImageSearchQuery("Esmalte Risqué Branco", "product", "risqué")).toBe("Esmalte Risqué Branco");
    expect(buildImageSearchQuery("   ", "product", "")).toBe("");
  });

  it("enriquece serviço genérico com contexto de salão sem alterar termos explícitos", () => {
    expect(buildImageSearchQuery("Corte Masculino", "service")).toBe("Corte Masculino salão de beleza");
    expect(buildImageSearchQuery("Manicure em gel", "service")).toBe("Manicure em gel");
    expect(buildImageSearchQuery("Escova progressiva", "service")).toBe("Escova progressiva");
  });

  it("bloqueia IPs privados, loopback, link-local e metadados de nuvem (SSRF)", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.10")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);

    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("151.101.1.69")).toBe(false);
  });

  it("aceita apenas URLs HTTPS públicas na porta padrão e rejeita hosts locais ou literais de IP", () => {
    expect(parseSafePublicHttpsUrl("https://images.example.com/esmalte.jpg")?.hostname).toBe("images.example.com");
    expect(parseSafePublicHttpsUrl("http://images.example.com/esmalte.jpg")).toBeNull();
    expect(parseSafePublicHttpsUrl("file:///etc/passwd")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://127.0.0.1/img.jpg")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://localhost/img.jpg")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://metadata.internal/latest")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://user:pass@images.example.com/a.jpg")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://images.example.com:8443/a.jpg")).toBeNull();
  });

  it("valida assinatura binária de imagens raster e rejeita SVG ou HTML", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>");
    const html = new TextEncoder().encode("<!doctype html><html><body>blocked</body></html>");

    expect(detectSafeRasterImageMime(jpeg)).toBe("image/jpeg");
    expect(detectSafeRasterImageMime(png)).toBe("image/png");
    expect(detectSafeRasterImageMime(webp)).toBe("image/webp");
    expect(detectSafeRasterImageMime(gif)).toBe("image/gif");
    expect(detectSafeRasterImageMime(svg)).toBeNull();
    expect(detectSafeRasterImageMime(html)).toBeNull();
    expect(detectSafeRasterImageMime(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe("importação em massa do fornecedor (planilha universal e XML de NF-e)", () => {
  it("detecta colunas de ERPs brasileiros automaticamente", () => {
    const mapping = detectSupplierColumnMapping([
      "Código Interno",
      "Descrição do Produto",
      "Fabricante",
      "Grupo",
      "UN",
      "Preço Venda",
      "Saldo Estoque",
      "Coluna Extra",
    ]);
    expect(mapping[0]).toBe("sku");
    expect(mapping[1]).toBe("name");
    expect(mapping[2]).toBe("brand");
    expect(mapping[3]).toBe("category");
    expect(mapping[4]).toBe("unit");
    expect(mapping[5]).toBe("price");
    expect(mapping[6]).toBe("stock");
    expect(mapping[7]).toBe("ignore");
  });

  it("interpreta preços em formato brasileiro e formato decimal XML", () => {
    expect(parseSupplierPriceCents("R$ 1.230,50")).toBe(123050);
    expect(parseSupplierPriceCents("29,90")).toBe(2990);
    expect(parseSupplierPriceCents("18.5000000000")).toBe(1850);
    expect(parseSupplierPriceCents("49.90")).toBe(4990);
    expect(parseSupplierPriceCents("1.200")).toBe(120000);
    expect(parseSupplierPriceCents("-10")).toBe(0);
    expect(parseSupplierPriceCents("")).toBe(0);
  });

  it("mapeia linhas de planilha aplicando margem, padrões e validação segura de URL de foto", () => {
    const mapping = detectSupplierColumnMapping([
      "Produto",
      "SKU",
      "Valor",
      "Saldo",
      "URL Imagem",
      "Situação",
    ]);
    const { drafts, errors } = mapSupplierTableRows(
      [
        ["Esmalte Branco 8ml", "RSQ-01", "10,00", "24", "https://cdn.example.com/esmalte.jpg", "Ativo"],
        ["Shampoo 1L", "SH-01", "50,00", "5", "javascript:alert(1)", "Inativo"],
        ["", "SEM-NOME", "15,00", "2", "", "Ativo"],
        ["Sem Preço", "SP-01", "0", "3", "", "Ativo"],
      ],
      mapping,
      { markupPct: 20, defaultBrand: "Risqué", defaultCategory: "Unhas" },
    );

    expect(errors).toHaveLength(2);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({
      name: "Esmalte Branco 8ml",
      sku: "RSQ-01",
      brand: "Risqué",
      category: "Unhas",
      priceCents: 1200,
      stock: 24,
      imageUrl: "https://cdn.example.com/esmalte.jpg",
      active: true,
    });
    expect(drafts[1]).toMatchObject({
      name: "Shampoo 1L",
      priceCents: 6000,
      imageUrl: null,
      active: false,
    });
    expect(buildSupplierTemplateCsv()).toContain("Esmalte Branco");
  });

  it("lê XML de NF-e SEFAZ com entidades, aplica margem, mescla lotes e bloqueia DOCTYPE/XXE", () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
      <nfeProc xmlns="http://www.portalfiscal.inf.br/nfe">
        <NFe>
          <infNFe Id="NFe123">
            <ide><nNF>4589</nNF></ide>
            <emit><xFant>Distribuidora Beleza &amp; Cia</xFant></emit>
            <det nItem="1">
              <prod>
                <cProd>RSQ-BR</cProd>
                <cEAN>7891350001234</cEAN>
                <xProd>Esmalte Risque Branco &amp; Cremoso</xProd>
                <NCM>33043000</NCM>
                <uCom>UN</uCom>
                <qCom>12.0000</qCom>
                <vUnCom>5.0000</vUnCom>
              </prod>
            </det>
            <det nItem="2">
              <prod>
                <cProd>MASK-500</cProd>
                <cEAN>SEM GTIN</cEAN>
                <xProd>Mascara Capilar 500ml</xProd>
                <uCom>ML</uCom>
                <qCom>6.0000</qCom>
                <vUnCom>25.5000</vUnCom>
              </prod>
            </det>
          </infNFe>
        </NFe>
      </nfeProc>`;

    const parsed = parseNfeXml(sampleXml, { markupPct: 50, sourceFile: "nfe-4589.xml" });
    expect(parsed.invoiceNumber).toBe("4589");
    expect(parsed.issuerName).toBe("Distribuidora Beleza & Cia");
    expect(parsed.errors).toEqual([]);
    expect(parsed.drafts).toHaveLength(2);
    expect(parsed.drafts[0]).toMatchObject({
      name: "Esmalte Risque Branco & Cremoso",
      sku: "RSQ-BR",
      unit: "un",
      stock: 12,
      priceCents: 750,
    });
    expect(parsed.drafts[0]?.description).toContain("EAN: 7891350001234");
    expect(parsed.drafts[1]).toMatchObject({
      sku: "MASK-500",
      unit: "ml",
      stock: 6,
      priceCents: 3825,
    });

    const merged = mergeSupplierImportDrafts([...parsed.drafts, { ...parsed.drafts[0], stock: 8 }]);
    expect(merged.find((d) => d.sku === "RSQ-BR")?.stock).toBe(20);
    expect(supplierProductMatchKey({ sku: " RSQ-BR ", name: "Qualquer", brand: null })).toBe("sku:rsq-br");

    const xxePayload = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><NFe><det><prod><xProd>&xxe;</xProd></prod></det></NFe>`;
    const blocked = parseNfeXml(xxePayload, { sourceFile: "malicious.xml" });
    expect(blocked.drafts).toEqual([]);
    expect(blocked.errors[0]?.message).toMatch(/DOCTYPE\/ENTITY/i);
  });
});

describe("drive de marketing para parceiros", () => {
  it("valida assinatura binária de imagens, PDF e vídeos e recusa SVG ou HTML", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const pdf = new TextEncoder().encode("%PDF-1.7\n1 0 obj");
    const mp4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");

    expect(detectAllowedMarketingMedia(png)).toMatchObject({ mediaKind: "IMAGE", ext: ".png" });
    expect(detectAllowedMarketingMedia(pdf)).toMatchObject({ mediaKind: "PDF", ext: ".pdf" });
    expect(detectAllowedMarketingMedia(mp4)).toMatchObject({ mediaKind: "VIDEO", ext: ".mp4" });
    expect(detectAllowedMarketingMedia(webm)).toMatchObject({ mediaKind: "VIDEO", ext: ".webm" });
    expect(detectAllowedMarketingMedia(svg)).toBeNull();
  });

  it("calcula posicionamento do logo dentro dos limites da arte para presets e posição livre", () => {
    const bottomRight = computeLogoPlacementRect({
      artworkWidth: 1080,
      artworkHeight: 1080,
      logoNaturalWidth: 400,
      logoNaturalHeight: 100,
      config: {
        logoPosition: "bottom-right",
        logoX: 88,
        logoY: 88,
        logoScale: 25,
        logoPadding: 4,
        logoBackdrop: "none",
      },
    });
    expect(bottomRight.logoWidth).toBe(270);
    expect(bottomRight.boxX + bottomRight.boxWidth).toBeLessThanOrEqual(1080);
    expect(bottomRight.boxY + bottomRight.boxHeight).toBeLessThanOrEqual(1080);

    const custom = computeLogoPlacementRect({
      artworkWidth: 1080,
      artworkHeight: 1920,
      logoNaturalWidth: 300,
      logoNaturalHeight: 300,
      config: {
        logoPosition: "custom",
        logoX: 99,
        logoY: 2,
        logoScale: 30,
        logoPadding: 4,
        logoBackdrop: "light",
      },
    });
    expect(custom.boxX).toBeGreaterThanOrEqual(0);
    expect(custom.boxY).toBeGreaterThanOrEqual(0);
    expect(custom.boxX + custom.boxWidth).toBeLessThanOrEqual(1080);
    expect(custom.boxY + custom.boxHeight).toBeLessThanOrEqual(1920);
  });

  it("escolhe a variação ideal do logo e personaliza legendas com marca e link do parceiro", () => {
    const logos = { logoUrl: "/uploads/logo/a.png", logoDarkUrl: "/uploads/logo/a-dark.png" };
    expect(choosePartnerLogoUrl("auto", "dark", logos)).toBe("/uploads/logo/a-dark.png");
    expect(choosePartnerLogoUrl("auto", "light", logos)).toBe("/uploads/logo/a.png");
    expect(choosePartnerLogoUrl("dark", "none", { logoUrl: "/uploads/logo/a.png", logoDarkUrl: null })).toBe(
      "/uploads/logo/a.png",
    );

    const copy = renderMarketingCaption("Conheça o {{marca}} agora em {{link}}!", {
      brandName: "Studio Pro",
      partnerUrl: "https://crm.studiopro.com.br",
    });
    expect(copy).toBe("Conheça o Studio Pro agora em https://crm.studiopro.com.br!");
    expect(sanitizeDownloadFilename("Post Promoção Verão!", ".png")).toBe("post-promocao-verao.png");
  });
});

describe("comissões personalizadas por serviço e auxiliar", () => {
  it("aplica regra percentual decimal e regra em valor fixo (R$) multiplicada pela quantidade", () => {
    const pctRule = calculateCommission({
      priceCents: 20000,
      professionalPct: 40,
      servicePct: 50,
      rule: { commissionType: "PERCENT", commissionValueCents: 7050 },
    });
    expect(pctRule).toEqual({ percent: 71, amountCents: 14100 });

    const fixedRule = calculateCommission({
      priceCents: 15000,
      quantity: 2,
      professionalPct: 40,
      servicePct: 50,
      rule: { commissionType: "FIXED", commissionValueCents: 2500 },
    });
    expect(fixedRule).toEqual({ percent: 33, amountCents: 5000 });

    const fallback = calculateCommission({
      priceCents: 10000,
      professionalPct: 40,
      servicePct: 55,
      rule: null,
    });
    expect(fallback).toEqual({ percent: 55, amountCents: 5500 });
  });

  it("calcula comissão como auxiliar respeitando descontar do, valor e base", () => {
    const fromEstablishment = calculateAssistantCommission({
      grossPriceCents: 20000,
      netPriceCents: 18000,
      professionalCommissionCents: 10000,
      rule: {
        assistantDiscountFrom: "ESTABLISHMENT",
        assistantValueType: "PERCENT",
        assistantValueCents: 1000,
        assistantBasis: "GROSS",
      },
    });
    expect(fromEstablishment).toEqual({
      assistantAmountCents: 2000,
      professionalDiscountCents: 0,
      establishmentDiscountCents: 2000,
    });

    const fromProfessional = calculateAssistantCommission({
      grossPriceCents: 20000,
      netPriceCents: 18000,
      professionalCommissionCents: 10000,
      rule: {
        assistantDiscountFrom: "PROFESSIONAL",
        assistantValueType: "PERCENT",
        assistantValueCents: 2000,
        assistantBasis: "PROFESSIONAL_COMMISSION",
      },
    });
    expect(fromProfessional).toEqual({
      assistantAmountCents: 2000,
      professionalDiscountCents: 2000,
      establishmentDiscountCents: 0,
    });

    const splitNet = calculateAssistantCommission({
      grossPriceCents: 20000,
      netPriceCents: 18000,
      professionalCommissionCents: 10000,
      rule: {
        assistantDiscountFrom: "SPLIT",
        assistantValueType: "FIXED",
        assistantValueCents: 1500,
        assistantBasis: "NET",
      },
    });
    expect(splitNet).toEqual({
      assistantAmountCents: 1500,
      professionalDiscountCents: 750,
      establishmentDiscountCents: 750,
    });
  });
});

describe("cores da agenda (padrão Belasis e cores personalizadas)", () => {
  it("mantém o padrão de 6 cores de status e aba cores em configurações", () => {
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.CONFIRMED).toEqual({
      name: "Verde",
      label: "Confirmado",
      color: "#25C17B",
    });
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.PENDING).toEqual({
      name: "Azul",
      label: "Não confirmado",
      color: "#1693F6",
    });
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.IN_PROGRESS).toEqual({
      name: "Laranja",
      label: "Aguardando",
      color: "#FFA500",
    });
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.CANCELLED).toEqual({
      name: "Vermelho",
      label: "Cancelado",
      color: "#F86B6B",
    });
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.COMPLETED).toEqual({
      name: "Cinza Azulado",
      label: "Faturado",
      color: "#5D7684",
    });
    expect(DEFAULT_SYSTEM_AGENDA_COLORS.OCCUPATION).toEqual({
      name: "Cinza",
      label: "Ocupação",
      color: "#CBD5E1",
    });

    expect(STATUS_LABEL.CONFIRMED).toBe("Confirmado");
    expect(STATUS_LABEL.PENDING).toBe("Não confirmado");
    expect(STATUS_LABEL.IN_PROGRESS).toBe("Aguardando");
    expect(STATUS_LABEL.CANCELLED).toBe("Cancelado");
    expect(STATUS_LABEL.COMPLETED).toBe("Faturado");
    expect(parseSettingsTab("cores")).toBe("cores");
    expect(settingsPath("cores")).toBe("/configuracoes?tab=cores");
  });

  it("normaliza, serializa e resolve cores personalizadas e contraste", () => {
    const empty = parseAgendaColorsConfig("invalid-json");
    expect(empty.system.CONFIRMED.color).toBe("#25C17B");
    expect(empty.custom).toEqual([]);

    const config = normalizeAgendaColorsConfig({
      system: {
        CONFIRMED: { name: "Verde", label: "Confirmado", color: "#25c17b" },
      },
      custom: [
        { id: "vip", name: "Roxo", label: "Cliente VIP", color: "#8b5cf6" },
        { id: "vip", name: "Rosa", label: "Noiva", color: "#EC4899" },
        { id: "vazio", name: "   ", label: "   ", color: "#000000" },
      ],
    });

    expect(config.custom).toHaveLength(2);
    expect(config.custom[0]).toEqual({
      id: "vip",
      name: "Roxo",
      label: "Cliente VIP",
      color: "#8B5CF6",
    });
    expect(config.custom[1].id).not.toBe("vip");
    expect(config.custom[1].color).toBe("#EC4899");

    const reparsed = parseAgendaColorsConfig(serializeAgendaColorsConfig(config));
    expect(reparsed).toEqual(config);

    // Cor automática pelo status
    expect(resolveAppointmentColor(reparsed, "PENDING", null)).toMatchObject({
      color: "#1693F6",
      label: "Não confirmado",
      isCustom: false,
      textDark: false,
    });
    expect(resolveAppointmentColor(reparsed, "IN_PROGRESS", null)).toMatchObject({
      color: "#FFA500",
      label: "Aguardando",
      isCustom: false,
    });
    expect(resolveAppointmentColor(reparsed, "COMPLETED", null)).toMatchObject({
      color: "#5D7684",
      label: "Faturado",
      isCustom: false,
      textDark: false,
    });

    // Cor personalizada selecionada no agendamento prevalece sobre status
    expect(resolveAppointmentColor(reparsed, "PENDING", "vip")).toMatchObject({
      color: "#8B5CF6",
      label: "Cliente VIP",
      isCustom: true,
    });

    // Cor personalizada removida/inexistente volta ao padrão do status
    expect(resolveAppointmentColor(reparsed, "CONFIRMED", "inexistente")).toMatchObject({
      color: "#25C17B",
      label: "Confirmado",
      isCustom: false,
    });

    // Bloqueio usa Ocupação (cinza claro) e contraste detecta fundo claro vs escuro
    expect(resolveBlockColor(reparsed)).toMatchObject({
      color: "#CBD5E1",
      label: "Ocupação",
      textDark: true,
    });
    expect(isLightHexColor("#CBD5E1")).toBe(true);
    expect(isLightHexColor("#25C17B")).toBe(false);
    expect(isLightHexColor("#5D7684")).toBe(false);
  });
});

describe("rendimento e controle fracionado de estoque (aplicações / ml / g)", () => {
  it("converte unidades para aplicações, abate por atendimento e calcula custo proporcional", () => {
    // 10 frascos de esmalte, cada frasco rende 8 mãos (aplicações)
    const initialStock = unitsToStockQty(10, 8);
    expect(initialStock).toBe(80);
    expect(formatStockQty(initialStock, "app")).toBe("80 aplicações");
    expect(formatEquivalentUnits(initialStock, 8)).toBe("10 unidades");

    // 1 manicure consome 1 aplicação
    const afterOne = nextStock(initialStock, "OUT", 1);
    expect(afterOne).toBe(79);
    expect(stockQtyToUnits(afterOne, 8)).toBe(9.875);
    expect(formatEquivalentUnits(afterOne, 8)).toBe("9,88 unidades");

    // Após 8 manicures, abateu exatamente 1 frasco (sobram 9 frascos = 72 aplicações)
    let balance = initialStock;
    for (let i = 0; i < 8; i += 1) {
      balance = nextStock(balance, "OUT", 1);
    }
    expect(balance).toBe(72);
    expect(stockQtyToUnits(balance, 8)).toBe(9);
    expect(formatStockQty(1, "app")).toBe("1 aplicação");

    // Venda direta de 2 frascos abate 16 aplicações
    const afterSale = nextStock(balance, "OUT", unitsToStockQty(2, 8));
    expect(afterSale).toBe(56);

    // Custo proporcional na comissão: frasco R$ 8,00 / 8 aplicações = R$ 1,00 por manicure
    expect(costPerOutputUnitCents(800, 8)).toBe(100);
    expect(consumedProductCents([{ quantity: 1, costCents: 800, unitEquals: 8 }])).toBe(100);
    expect(consumedProductCents([{ quantity: 2, costCents: 800, unitEquals: 8 }])).toBe(200);
    // Retrocompatível quando unitEquals não é informado
    expect(consumedProductCents([{ quantity: 2, costCents: 800 }])).toBe(1600);
  });
});

describe("descontos configuráveis na comissão dos colaboradores", () => {
  it("serializa e interpreta configurações de desconto com defaults seguros", () => {
    const defaults = parseProfessionalCommissionSettings(null);
    expect(defaults).toEqual({
      discountConsumedProducts: "FULL",
      discountCardFee: "NONE",
      discountExtraCost: "FULL",
      adminFeeBps: 0,
    });

    expect(parseAdminFeePctToBps("2,5%")).toBe(250);
    expect(parseAdminFeePctToBps("6")).toBe(600);
    expect(formatAdminFeePct(250)).toBe("2,50");

    const json = serializeProfessionalCommissionSettings({
      discountConsumedProducts: "PROPORTIONAL",
      discountCardFee: "FULL",
      discountExtraCost: "NONE",
      adminFeeBps: 500,
    });
    expect(parseProfessionalCommissionSettings(json)).toEqual({
      discountConsumedProducts: "PROPORTIONAL",
      discountCardFee: "FULL",
      discountExtraCost: "NONE",
      adminFeeBps: 500,
    });
  });

  it("calcula descontos de produtos consumidos, taxa bancária/cartão, custo adicional e taxa administrativa", () => {
    const none = computeCommissionDeductions({
      amountCents: 5000,
      percent: 50,
      itemNetCents: 10000,
      rawConsumedCents: 1000,
      rawExtraCostCents: 600,
      rawPaymentFeeCents: 400,
      settings: {
        discountConsumedProducts: "NONE",
        discountCardFee: "NONE",
        discountExtraCost: "NONE",
        adminFeeBps: 0,
      },
    });
    expect(none.consumedCents).toBe(0);
    expect(none.extraCostCents).toBe(0);
    expect(none.feeCents).toBe(0);
    expect(none.availableCents).toBe(5000);

    const proportional = computeCommissionDeductions({
      amountCents: 5000,
      percent: 50,
      itemNetCents: 10000,
      rawConsumedCents: 1000,
      rawExtraCostCents: 600,
      rawPaymentFeeCents: 400,
      settings: {
        discountConsumedProducts: "PROPORTIONAL",
        discountCardFee: "PROPORTIONAL",
        discountExtraCost: "PROPORTIONAL",
        adminFeeBps: 400,
      },
    });
    expect(proportional.consumedCents).toBe(500);
    expect(proportional.extraCostCents).toBe(300);
    expect(proportional.cardFeeCents).toBe(200);
    expect(proportional.adminFeeCents).toBe(200);
    expect(proportional.feeCents).toBe(400);
    expect(proportional.feePct).toBe(4);
    expect(proportional.availableCents).toBe(3800);

    const full = computeCommissionDeductions({
      amountCents: 5000,
      percent: 50,
      itemNetCents: 10000,
      rawConsumedCents: 1000,
      rawExtraCostCents: 600,
      rawPaymentFeeCents: 400,
      settings: {
        discountConsumedProducts: "FULL",
        discountCardFee: "FULL",
        discountExtraCost: "FULL",
        adminFeeBps: 0,
      },
    });
    expect(full.consumedCents).toBe(1000);
    expect(full.extraCostCents).toBe(600);
    expect(full.feeCents).toBe(400);
    expect(full.availableCents).toBe(3000);
  });

  it("rateia taxa de pagamento entre itens da comanda e resolve financeiro completo", () => {
    expect(
      proratePaymentFeeCents({
        itemNetCents: 10000,
        orderItemsTotalCents: 20000,
        totalPaymentFeeCents: 600,
      }),
    ).toBe(300);

    const fin = resolveCommissionRecordFinancials({
      id: "comm-1",
      professionalId: "prof-1",
      amountCents: 5000,
      percent: 50,
      professional: {
        commissionSettingsJson: serializeProfessionalCommissionSettings({
          discountConsumedProducts: "FULL",
          discountCardFee: "PROPORTIONAL",
          discountExtraCost: "NONE",
          adminFeeBps: 200,
        }),
      },
      comanda: {
        items: [
          {
            id: "item-1",
            type: "SERVICE",
            description: "Manicure",
            quantity: 2,
            priceCents: 5000,
            discountCents: 0,
            professionalId: "prof-1",
            service: {
              name: "Manicure",
              extraCostCents: 300,
              commissionPct: 50,
              products: [{ quantity: 1, product: { costCents: 800, unitEquals: 8 } }],
            },
          },
        ],
        transactions: [{ type: "INCOME", feeCents: 400, amountCents: 10000 }],
      },
    });

    expect(fin.consumedCents).toBe(200);
    expect(fin.extraCostCents).toBe(0);
    expect(fin.cardFeeCents).toBe(200);
    expect(fin.adminFeeCents).toBe(100);
    expect(fin.feeCents).toBe(300);
    expect(fin.availableCents).toBe(4500);
  });

  it("discrimina cada produto consumido com reconciliação de centavos e gera recibo da colaboradora", () => {
    const fin = resolveCommissionRecordFinancials({
      id: "comm-2",
      professionalId: "prof-1",
      amountCents: 2000,
      percent: 50,
      professional: {
        commissionSettingsJson: serializeProfessionalCommissionSettings({
          discountConsumedProducts: "PROPORTIONAL",
          discountCardFee: "PROPORTIONAL",
          discountExtraCost: "NONE",
          adminFeeBps: 0,
        }),
      },
      comanda: {
        items: [
          {
            id: "item-1",
            type: "SERVICE",
            description: "Manicure",
            quantity: 1,
            priceCents: 4000,
            discountCents: 0,
            professionalId: "prof-1",
            service: {
              name: "Manicure",
              extraCostCents: 0,
              commissionPct: 50,
              products: [
                {
                  quantity: 1,
                  product: { id: "p-esm", name: "Esmaltes", unit: "app", costCents: 800, unitEquals: 8 },
                },
                {
                  quantity: 10,
                  product: { id: "p-ace", name: "Acetona", unit: "ml", costCents: 500, unitEquals: 100 },
                },
              ],
            },
          },
        ],
        transactions: [{ type: "INCOME", feeCents: 76, amountCents: 4000 }],
      },
    });

    expect(fin.consumedItems).toHaveLength(2);
    expect(fin.consumedItems[0]).toMatchObject({
      productId: "p-esm",
      productName: "Esmaltes",
      quantity: 1,
      unit: "app",
      rawCostCents: 100,
      deductedCents: 50,
    });
    expect(fin.consumedItems[1]).toMatchObject({
      productId: "p-ace",
      productName: "Acetona",
      quantity: 10,
      unit: "ml",
      rawCostCents: 50,
      deductedCents: 25,
    });
    expect(fin.consumedItems.reduce((sum, item) => sum + item.deductedCents, 0)).toBe(fin.consumedCents);

    const aggregated = aggregateConsumedProducts([...fin.consumedItems, ...fin.consumedItems]);
    expect(aggregated).toHaveLength(2);
    expect(aggregated[0]).toMatchObject({ productName: "Esmaltes", quantity: 2, deductedCents: 100 });
    expect(aggregated[1]).toMatchObject({ productName: "Acetona", quantity: 20, deductedCents: 50 });

    const receiptText = formatCommissionReceiptText({
      salonName: "Mondie",
      professionalName: "Sandy",
      from: "2026-11-20",
      to: "2026-12-20",
      rows: [
        {
          date: "2026-12-20",
          refLabel: "#3",
          clientName: "Carlos Oliveira",
          serviceName: "Manicure",
          quantity: 1,
          percent: 50,
          amountCents: 2000,
          consumedCents: fin.consumedCents,
          consumedItems: fin.consumedItems,
          feeCents: fin.feeCents,
          cardFeeCents: fin.cardFeeCents,
          adminFeeCents: fin.adminFeeCents,
          extraCostCents: fin.extraCostCents,
          assistantDiscountCents: 0,
          availableCents: fin.availableCents,
          status: "PENDING",
        },
      ],
    });

    expect(receiptText).toContain("DEMONSTRATIVO DE COMISSÕES A PAGAR");
    expect(receiptText).toContain("Salão: Mondie");
    expect(receiptText).toContain("Colaboradora: Sandy");
    expect(receiptText).toContain("Esmaltes (1 aplicação)");
    expect(receiptText).toContain("Acetona (10 ml)");
    expect(receiptText).toContain("Taxa bancária/cartão");
    expect(receiptText).toContain("Resumo de produtos descontados");
    expect(receiptText).toContain("Total líquido a receber");
  });
});

describe("limpeza de dados do salão", () => {
  it("reconhece a aba limpar nas configurações e valida a frase de confirmação", () => {
    expect(parseSettingsTab("limpar")).toBe("limpar");
    expect(settingsPath("limpar")).toBe("/configuracoes?tab=limpar");
    expect(isValidResetConfirmation("LIMPAR DADOS")).toBe(true);
    expect(isValidResetConfirmation("  limpar   dados ")).toBe(true);
    expect(isValidResetConfirmation("LIMPAR")).toBe(false);
    expect(isValidResetConfirmation("")).toBe(false);
  });

  it("filtra escopos inválidos e expande dependências obrigatórias de chave estrangeira", () => {
    expect(normalizeResetScopes(["clientes", "invalido", "clientes", "__proto__"])).toEqual(["clientes"]);

    expect(expandResetScopes(["clientes"])).toEqual(["agenda", "comandas", "clientes"]);
    expect(expandResetScopes(["servicos"])).toEqual(["agenda", "servicos"]);
    expect(expandResetScopes(["produtos"])).toEqual(["movimentacoes_estoque", "produtos"]);
    expect(expandResetScopes(["equipe"])).toEqual(["agenda", "comissoes", "equipe"]);

    const reasons = dependencyReasons(expandResetScopes(["clientes", "equipe"]));
    expect(reasons.agenda).toEqual(["Clientes, anamneses e cashback", "Equipe (profissionais)"]);
    expect(reasons.comandas).toEqual(["Clientes, anamneses e cashback"]);
    expect(reasons.comissoes).toEqual(["Equipe (profissionais)"]);

    expect(OPERATIONAL_RESET_SCOPES).not.toContain("clientes");
    expect(OPERATIONAL_RESET_SCOPES).not.toContain("servicos");
    expect(OPERATIONAL_RESET_SCOPES).not.toContain("produtos");
    expect(ALL_RESET_SCOPES).toContain("clientes");
    expect(ALL_RESET_SCOPES).toContain("equipe");
  });
});

describe("serviços por profissional no agendamento", () => {
  const catalog = [
    { id: "srv-manicure", name: "Esmaltação Mãos" },
    { id: "srv-pedicure", name: "Pedicure" },
    { id: "srv-corte", name: "Corte" },
    { id: "srv-botox", name: "Botox" },
  ];

  it("filtra apenas os serviços vinculados ao profissional selecionado", () => {
    const manicure = { serviceIds: ["srv-manicure", "srv-pedicure"] };
    expect(filterServicesForProfessional(catalog, manicure).map((s) => s.id)).toEqual([
      "srv-manicure",
      "srv-pedicure",
    ]);
    expect(professionalPerformsService(manicure, "srv-manicure")).toBe(true);
    expect(professionalPerformsService(manicure, "srv-botox")).toBe(false);
    expect(professionalPerformsService(manicure, "")).toBe(false);
  });

  it("mantém o serviço atual visível ao editar agendamento antigo e libera todos se o profissional não tiver vínculos", () => {
    const manicure = { serviceIds: ["srv-manicure"] };
    expect(filterServicesForProfessional(catalog, manicure, "srv-corte").map((s) => s.id)).toEqual([
      "srv-manicure",
      "srv-corte",
    ]);

    const unconfigured = { serviceIds: [] };
    expect(filterServicesForProfessional(catalog, unconfigured)).toHaveLength(4);
    expect(professionalPerformsService(unconfigured, "srv-botox")).toBe(true);
    expect(filterServicesForProfessional(catalog, null)).toHaveLength(4);
  });
});

describe("agrupamento de agendamentos do mesmo cliente na comanda", () => {
  it("agrupa todos os agendamentos abertos do mesmo cliente no dia em ordem cronológica", () => {
    const dayAppointments = [
      {
        id: "appt-corte",
        clientId: "cli-carlos",
        startAt: "2026-12-20T13:00:00.000Z",
        status: "CONFIRMED",
        comanda: null,
        groupedComanda: null,
      },
      {
        id: "appt-manicure",
        clientId: "cli-carlos",
        startAt: "2026-12-20T12:00:00.000Z",
        status: "CONFIRMED",
        comanda: null,
        groupedComanda: null,
      },
      {
        id: "appt-outro-cliente",
        clientId: "cli-maria",
        startAt: "2026-12-20T12:30:00.000Z",
        status: "CONFIRMED",
        comanda: null,
        groupedComanda: null,
      },
      {
        id: "appt-cancelado",
        clientId: "cli-carlos",
        startAt: "2026-12-20T14:00:00.000Z",
        status: "CANCELLED",
        comanda: null,
        groupedComanda: null,
      },
    ];

    const grouped = selectAppointmentsToGroupForComanda(dayAppointments, "appt-corte");
    expect(grouped.appointmentsToGroup.map((a) => a.id)).toEqual(["appt-manicure", "appt-corte"]);
    expect(grouped.reusableOpenComandaId).toBeNull();
  });

  it("reaproveita comanda OPEN existente no dia e ignora agendamentos já faturados (CLOSED)", () => {
    const dayAppointments = [
      {
        id: "appt-manha-fechado",
        clientId: "cli-carlos",
        startAt: "2026-12-20T11:00:00.000Z",
        status: "COMPLETED",
        comanda: { id: "cmd-closed", status: "CLOSED" },
        groupedComanda: { id: "cmd-closed", status: "CLOSED" },
      },
      {
        id: "appt-tarde-aberto",
        clientId: "cli-carlos",
        startAt: "2026-12-20T14:00:00.000Z",
        status: "CONFIRMED",
        comanda: null,
        groupedComanda: { id: "cmd-open", status: "OPEN" },
      },
      {
        id: "appt-tarde-novo",
        clientId: "cli-carlos",
        startAt: "2026-12-20T15:00:00.000Z",
        status: "PENDING",
        comanda: { id: "cmd-cancelled", status: "CANCELLED" },
        groupedComanda: null,
      },
    ];

    expect(resolveLinkedComanda(dayAppointments[2])).toBeNull();
    expect(resolveLinkedComanda(dayAppointments[1])).toEqual({ id: "cmd-open", status: "OPEN" });

    const result = selectAppointmentsToGroupForComanda(dayAppointments, "appt-tarde-novo");
    expect(result.appointmentsToGroup.map((a) => a.id)).toEqual(["appt-tarde-novo"]);
    expect(result.reusableOpenComandaId).toBe("cmd-open");

    expect(
      collectLinkedAppointmentIds({
        appointmentId: "appt-manicure",
        groupedAppointments: [{ id: "appt-manicure" }, { id: "appt-corte" }],
      }),
    ).toEqual(["appt-manicure", "appt-corte"]);
  });
});

describe("SEO, tags e incorporações da plataforma", () => {
  it("valida IDs de rastreamento, bloqueia scripts não-HTTPS e escapa JSON-LD", () => {
    expect(sanitizeTrackingId("gtm", "gtm-abc123")).toBe("GTM-ABC123");
    expect(sanitizeTrackingId("gtm", "GTM-123\"><script>")).toBe("");
    expect(sanitizeTrackingId("ga4", "G-1A2B3C4D5E")).toBe("G-1A2B3C4D5E");
    expect(sanitizeTrackingId("ga4", "UA-12345")).toBe("");
    expect(sanitizeTrackingId("metaPixel", "123456789012345")).toBe("123456789012345");
    expect(sanitizeTrackingId("metaPixel", "abc12345678")).toBe("");
    expect(sanitizeTrackingId("clarity", "k9x8m7n6")).toBe("k9x8m7n6");

    const embeds = sanitizeEmbedScripts([
      { label: "Chat OK", src: "https://cdn.example.com/widget.js", placement: "body" },
      { label: "Insecure HTTP", src: "http://cdn.example.com/widget.js", placement: "body" },
      { label: "JS Protocol", src: "javascript:alert(1)", placement: "head" },
      { label: "Data URL", src: "data:text/javascript,alert(1)", placement: "head" },
    ]);
    expect(embeds).toEqual([{ label: "Chat OK", src: "https://cdn.example.com/widget.js", placement: "body" }]);

    const metas = sanitizeCustomMetaTags([
      { kind: "name", key: "p:domain_verify", content: "abc123" },
      { kind: "property", key: "og:locale:alternate", content: "en_US" },
      { kind: "name", key: "bad key <script>", content: "nope" },
    ]);
    expect(metas).toHaveLength(2);
    expect(metas[0]).toEqual({ kind: "name", key: "p:domain_verify", content: "abc123" });

    const serialized = serializePlatformSeo(
      {
        title: "Floody — Gestão de Salões",
        description: "CRM completo",
        canonicalUrl: "https://app.floody.com.br/",
        gtmId: "GTM-XYZ987",
        ga4Id: "G-ABCD123456",
        metaPixelId: "998877665544",
        ogImageUrl: "/uploads/og.png",
        appleIconUrl: "/uploads/apple.png",
        robotsIndex: true,
        jsonLdOrgName: "Floody </script>",
      },
      "Floody",
    );
    const parsed = parsePlatformSeo(serialized, "Floody");
    expect(parsed.canonicalUrl).toBe("https://app.floody.com.br");
    expect(parsed.gtmId).toBe("GTM-XYZ987");
    expect(parsed.ogImageUrl).toBe("/uploads/og.png");
    expect(parsed.appleIconUrl).toBe("/uploads/apple.png");

    const jsonLd = buildPlatformJsonLd(parsed, { name: "Floody", logoUrl: "/uploads/logo.png" });
    const safeHtml = serializeSafeJsonLd(jsonLd);
    expect(safeHtml).not.toContain("</script>");
    expect(safeHtml).toContain("\\u003c/script\\u003e");
  });
});

describe("WhatsApp de Marketing (Número B) e transferência inteligente para Oficial (Número A)", () => {
  const services = [
    { id: "svc-depilacao", name: "Depilação" },
    { id: "svc-laser", name: "Depilação a Laser" },
    { id: "svc-manicure", name: "Manicure" },
    { id: "svc-corte", name: "Corte Feminino" },
  ];

  const baseConfig = parseMarketingWhatsAppConfig(
    serializeMarketingWhatsAppConfig({
      enabled: true,
      fallbackToPrimary: true,
      aiEnabled: true,
      aiScopeMode: "campaign_only",
      campaignServiceIds: ["svc-depilacao", "svc-laser"],
      campaignKeywords: "meta ads, combo verão",
      officialPhoneOverride: "",
    }),
  );

  it("gera instância e URL de webhook separadas para a linha de marketing", () => {
    expect(marketingInstanceNameForTenant("studio-aurora")).toBe("mb-studio-aurora-mkt");
    const url = evolutionWebhookUrl("https://app.floody.com.br", "studio-aurora", "tok123", "marketing");
    expect(url).toBe("https://app.floody.com.br/api/webhooks/evolution?tenant=studio-aurora&line=marketing&token=tok123");
  });

  it("atende e agenda normalmente serviços da campanha (Depilação) no Número B", () => {
    const res1 = evaluateMarketingLineScope({
      incoming: "Oi! Vi o anúncio de Depilação a Laser e quero saber horários amanhã",
      catalogServices: services,
      config: baseConfig,
    });
    expect(res1.decision).toBe("allow");

    const res2 = evaluateMarketingLineScope({
      incoming: "Quero agendar depilação sexta às 14h",
      catalogServices: services,
      config: baseConfig,
    });
    expect(res2.decision).toBe("allow");

    const resGreeting = evaluateMarketingLineScope({
      incoming: "Oi, boa tarde! Tem horário amanhã?",
      catalogServices: services,
      config: baseConfig,
    });
    expect(resGreeting.decision).toBe("allow");
  });

  it("transfere suavemente para o WhatsApp Oficial A com link pronto quando cliente pede serviço fora da campanha (Manicure)", () => {
    const scope = evaluateMarketingLineScope({
      incoming: "Oi, gostaria de agendar uma manicure para sábado",
      catalogServices: services,
      config: baseConfig,
    });
    expect(scope.decision).toBe("handoff_official");
    if (scope.decision === "handoff_official") {
      expect(scope.requestedServices).toEqual(["Manicure"]);
      expect(scope.campaignServices).toEqual(["Depilação", "Depilação a Laser"]);
    }

    const officialDigits = resolveOfficialWhatsAppDigits({
      primaryProvider: "evolution",
      primaryEvolutionNumber: "(11) 98765-4321",
    });
    expect(officialDigits).toBe("5511987654321");

    const link = buildOfficialWhatsAppHandoffLink(officialDigits, "Oi! Quero agendar Manicure");
    expect(link).toBe("https://wa.me/5511987654321?text=Oi!%20Quero%20agendar%20Manicure");

    const reply = buildMarketingHandoffReply({
      salonName: "Studio Aurora",
      requestedServices: ["Manicure"],
      campaignServices: ["Depilação", "Depilação a Laser"],
      officialDigits,
      config: baseConfig,
    });
    expect(reply).toContain("Manicure");
    expect(reply).toContain("https://wa.me/5511987654321?text=");
    expect(reply).toContain("Depila");
  });

  it("bloqueia agendamento fora do escopo na ferramenta e libera tudo no modo all_services", () => {
    const blocked = findOutOfScopeMarketingServices(["Manicure"], services, baseConfig);
    expect(blocked.outOfScope).toEqual(["Manicure"]);

    const allowed = findOutOfScopeMarketingServices(["Depilação a Laser"], services, baseConfig);
    expect(allowed.outOfScope).toEqual([]);

    const allServicesConfig = { ...baseConfig, aiScopeMode: "all_services" as const };
    expect(
      evaluateMarketingLineScope({
        incoming: "Quero marcar manicure",
        catalogServices: services,
        config: allServicesConfig,
      }).decision,
    ).toBe("allow");
  });

  it("nasce com isolamento seguro do Oficial A (fallbackToPrimary=false) e travas anti-ban conservadoras", () => {
    const def = defaultMarketingWhatsAppConfig();
    expect(def.fallbackToPrimary).toBe(false);
    expect(def.dailyLimit).toBe(30);
    expect(def.warmupEnabled).toBe(true);
    expect(def.minDelaySec).toBe(25);
    expect(def.maxDelaySec).toBe(75);
    expect(def.maxConsecutiveErrors).toBe(3);
    expect(def.maxDisconnects24h).toBe(3);
    expect(def.autoOptOutEnabled).toBe(true);

    // Warmup ramp-up stages
    const now = new Date("2026-12-23T15:00:00Z");
    const day1 = computeEffectiveDailyLimit({ dailyLimit: 100, warmupEnabled: true }, now.toISOString(), now);
    expect(day1.limit).toBe(20);
    expect(day1.warmupDay).toBe(1);

    const day5 = computeEffectiveDailyLimit(
      { dailyLimit: 100, warmupEnabled: true },
      new Date(now.getTime() - 4 * 86400_000).toISOString(),
      now,
    );
    expect(day5.limit).toBe(40);

    const day10 = computeEffectiveDailyLimit(
      { dailyLimit: 100, warmupEnabled: true },
      new Date(now.getTime() - 9 * 86400_000).toISOString(),
      now,
    );
    expect(day10.limit).toBe(70);

    const day20 = computeEffectiveDailyLimit(
      { dailyLimit: 100, warmupEnabled: true },
      new Date(now.getTime() - 19 * 86400_000).toISOString(),
      now,
    );
    expect(day20.limit).toBe(100);
    expect(day20.warmupStageLabel).toBeNull();

    // Variable human delay strictly within bounds
    expect(randomHumanDelayMs(25, 75, () => 0)).toBe(25_000);
    expect(randomHumanDelayMs(25, 75, () => 0.5)).toBe(50_000);
    expect(randomHumanDelayMs(25, 75, () => 1)).toBe(75_000);
  });

  it("detecta opt-out instantâneo em português sem falsos positivos em agendamentos", () => {
    expect(isMarketingOptOutMessage("parar")).toBe(true);
    expect(isMarketingOptOutMessage("Não quero")).toBe(true);
    expect(isMarketingOptOutMessage("SAIR")).toBe(true);
    expect(isMarketingOptOutMessage("Me tira da lista por favor")).toBe(true);
    expect(isMarketingOptOutMessage("Pare de mandar mensagens")).toBe(true);
    expect(isMarketingOptOutMessage("não quero mais receber promoções")).toBe(true);

    // Must NOT falsely opt-out real booking or appointment messages
    expect(isMarketingOptOutMessage("Não quero cancelar meu horário, só mudar para sexta")).toBe(false);
    expect(isMarketingOptOutMessage("Quero agendar depilação a laser")).toBe(false);
    expect(isMarketingOptOutMessage("Quanto custa a sessão?")).toBe(false);
  });

  it("segmenta público recente (30-90 dias), bloqueia opt-out global, limpa quedas >24h e instrui IA a ser curta", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const clients = [
      { id: "c1", name: "Ana", phone: "11999990001", active: true, notifications: true, lastInteractionAt: new Date("2026-11-25T12:00:00Z") },
      { id: "c2", name: "Bia", phone: "11999990002", active: true, notifications: true, lastInteractionAt: new Date("2026-06-01T12:00:00Z") },
      { id: "c3", name: "Cris", phone: "11999990003", active: true, notifications: true, marketingOptOutAt: new Date("2026-12-01T12:00:00Z"), lastInteractionAt: new Date("2026-12-20T12:00:00Z") },
    ];
    const recent = pickMarketingAudience(clients, { audience: "RECENT", recentDays: 60, now });
    expect(recent.map((c) => c.id)).toEqual(["c1"]);

    const summary = summarizeMarketing([
      { status: "PENDING" },
      { status: "QUEUED" },
      { status: "SENT" },
      { status: "OPTED_OUT" },
    ]);
    expect(summary.queued).toBe(1);
    expect(summary.optedOut).toBe(1);

    const pruned = pruneDisconnects24h(
      [
        new Date(now.getTime() - 26 * 3600_000).toISOString(),
        new Date(now.getTime() - 2 * 3600_000).toISOString(),
      ],
      now,
    );
    expect(pruned).toHaveLength(1);

    const health = parseMarketingQueueHealth(JSON.stringify({ paused: true, pauseReason: "Queda detectada", disconnects24h: pruned }), now);
    expect(health.paused).toBe(true);
    expect(health.disconnects24h).toHaveLength(1);

    const addon = buildMarketingLineSystemPromptAddon({
      salonName: "Studio Aurora",
      config: baseConfig,
      catalogServices: services,
      officialDigits: "5511987654321",
    });
    expect(addon).toContain("BEM CURTA");
    expect(addon).toContain("NUNCA envie textões");
  });

  it("separa corretamente gatilhos transacionais no Oficial (A) e reativação/promocionais no Marketing (B)", () => {
    const transactionalTriggers = [
      "INFORMED",
      "APPOINTMENT_CONFIRMED",
      "APPOINTMENT_RESCHEDULED",
      "APPOINTMENT_CANCELLED",
      "APPOINTMENT_IN_PROGRESS",
      "APPOINTMENT_COMPLETED",
      "APPOINTMENT_NO_SHOW",
      "REMINDER",
      "PIN",
      "CHARGE",
      "CASHBACK",
      "REVIEW",
      "WELCOME",
    ];
    for (const trigger of transactionalTriggers) {
      expect(isPromotionalCampaignTrigger(trigger)).toBe(false);
      expect(campaignPreferredLine(trigger)).toBe("primary");
    }

    const promotionalTriggers = [
      "WINBACK",
      "INACTIVE",
      "RETURN",
      "BIRTHDAY",
      "NURTURE",
      "PACKAGE_EXPIRING",
      "BOOK_ONLINE",
    ];
    for (const trigger of promotionalTriggers) {
      expect(isPromotionalCampaignTrigger(trigger)).toBe(true);
      expect(campaignPreferredLine(trigger)).toBe("marketing");
    }

    // Every trigger in CAMPAIGN_CATALOG must have a deterministic route
    for (const item of CAMPAIGN_CATALOG) {
      const route = campaignPreferredLine(item.trigger);
      expect(route === "primary" || route === "marketing").toBe(true);
    }
  });
});

describe("base de conhecimento por serviço (IA)", () => {
  it("normaliza ficha técnica, sugere modelos editáveis e detecta dúvidas clínicas sensíveis", () => {
    const laserTpl = suggestServiceKnowledgeTemplate("Depilação a Laser Axilas");
    expect(laserTpl?.id).toBe("laser");
    expect(suggestServiceKnowledgeTemplate("Limpeza de Pele Profunda")?.id).toBe("limpeza_pele");
    expect(suggestServiceKnowledgeTemplate("Manicure em Gel")?.id).toBe("unhas");

    const serialized = serializeServiceKnowledge({
      enabled: true,
      howItWorks: "  Laser de diodo resfriado\u0000 com conforto.  ",
      preparation: "Raspar com lâmina 24h antes.",
      sessionsInfo: "8 a 10 sessões.",
      contraindications: "Não realizamos em gestantes.",
      faq: [
        { question: "Dói?", answer: "Sensação leve graças à ponteira resfriada." },
        { question: "", answer: "Inválida sem pergunta" },
      ],
      requireEvalForClinical: true,
    });
    const parsed = parseServiceKnowledge(serialized);
    expect(parsed.howItWorks).toBe("Laser de diodo resfriado com conforto.");
    expect(parsed.faq).toHaveLength(1);
    expect(isServiceKnowledgeActive(parsed)).toBe(true);
    expect(isServiceKnowledgeActive({ ...parsed, enabled: false })).toBe(false);

    // Clinical safety detection
    expect(asksClinicalOrSensitiveQuestion("Estou grávida, posso fazer depilação a laser?")).toBe(true);
    expect(asksClinicalOrSensitiveQuestion("Tomo Roacutan, tem problema fazer limpeza de pele?")).toBe(true);
    expect(asksClinicalOrSensitiveQuestion("Estou amamentando, posso fazer progressiva?")).toBe(true);
    expect(asksClinicalOrSensitiveQuestion("Como funciona a depilação a laser?")).toBe(false);
    expect(asksClinicalOrSensitiveQuestion("Quero agendar depilação amanhã às 14h")).toBe(false);

    // Service details detection
    expect(asksServiceDetails("Como funciona a depilação a laser?")).toBe(true);
    expect(asksServiceDetails("Preciso raspar antes da sessão?")).toBe(true);
    expect(asksServiceDetails("Quais cuidados depois da sessão?")).toBe(true);
    expect(asksServiceDetails("Quantas sessões são necessárias?")).toBe(true);
  });

  it("injeta a base aprovada no prompt e responde dúvidas técnicas e clínicas com segurança no fallback local", () => {
    const laserKnowledge = parseServiceKnowledge(
      serializeServiceKnowledge({
        enabled: true,
        howItWorks: "Usamos laser de diodo com ponteira resfriada que atua direto na raiz do pelo.",
        preparation: "Raspe com lâmina 24h antes e não use cera.",
        sessionsInfo: "Média de 8 a 10 sessões a cada 30 dias.",
        contraindications: "Não aplicamos em gestantes ou sobre pele recém-bronzeada.",
        faq: [{ question: "Depilação a laser dói?", answer: "A ponteira resfriada torna a sessão bem confortável." }],
        requireEvalForClinical: true,
      }),
    );

    const kbCatalog = {
      salon: "Studio Aurora",
      city: "Atibaia",
      hours: "09:00 às 19:00",
      services: [
        {
          id: "svc-laser",
          name: "Depilação a Laser",
          durationMin: 30,
          price: "R$ 150,00",
          professionals: ["Sandy"],
          aftercare: "Evite sol direto por 7 dias e use protetor FPS 50+.",
          knowledge: laserKnowledge,
        },
      ],
      professionals: [
        { name: "Sandy", nickname: null, specialty: "Estética", services: ["Depilação a Laser"], today: ["14:00"], tomorrow: [] },
      ],
    };

    const promptBlock = formatServiceKnowledgeForPrompt(kbCatalog.services, { focusServiceNames: ["Depilação a Laser"] });
    expect(promptBlock).toContain("BASE DE CONHECIMENTO OFICIAL DOS SERVIÇOS");
    expect(promptBlock).toContain("laser de diodo com ponteira resfriada");
    expect(promptBlock).toContain("Raspe com lâmina 24h antes");
    expect(formatSingleServiceKnowledge(kbCatalog.services[0])).toContain("Evite sol direto por 7 dias");

    const systemPrompt = buildReceptionistSystemPrompt(
      { ...DEFAULT_RECEPTIONIST, name: "Luna" },
      kbCatalog,
      null,
      { focusServiceNames: ["Depilação a Laser"], hasKnowledgeTool: true, clinicalQuestionDetected: true },
    );
    expect(systemPrompt).toContain("REGRA DE INFORMAÇÕES TÉCNICAS E SEGURANÇA CLÍNICA");
    expect(systemPrompt).toContain("get_service_knowledge");
    expect(systemPrompt).toContain("ATENÇÃO NESTA MENSAGEM");

    const cfg = normalizeReceptionist({ name: "Luna", emoji: "nenhum" });
    const howReply = localReceptionistReply({
      config: cfg,
      catalog: kbCatalog,
      incoming: "Como funciona a depilação a laser?",
    });
    expect(howReply.handover).toBe(false);
    expect(howReply.text).toContain("laser de diodo com ponteira resfriada");

    const prepReply = localReceptionistReply({
      config: cfg,
      catalog: kbCatalog,
      incoming: "Preciso raspar antes da depilação a laser?",
    });
    expect(prepReply.handover).toBe(false);
    expect(prepReply.text).toContain("lâmina 24h antes");

    const clinicalReply = localReceptionistReply({
      config: cfg,
      catalog: kbCatalog,
      incoming: "Estou grávida, posso fazer depilação a laser?",
    });
    expect(clinicalReply.handover).toBe(true);
    expect(clinicalReply.text).toMatch(/avaliação técnica/i);
    expect(clinicalReply.text).toContain("gestantes");
  });
});





