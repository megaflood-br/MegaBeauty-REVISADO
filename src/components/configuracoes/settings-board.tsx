import Link from "next/link";
import { Lock } from "lucide-react";
import { Button, Card, Field, Input, Select } from "@/components/ui";
import { saveCashbackSettings, saveSettings } from "@/app/actions/settings";
import { saveFiscalSettings } from "@/app/actions/fiscal";
import { cn, formAction } from "@/lib/utils";
import { formatBRL } from "@/lib/money";
import { formatCnpj, type FiscalConfig } from "@/lib/fiscal";
import { parseIssuerAddress } from "@/lib/contora";
import { SETTINGS_TABS, type SettingsTab } from "@/lib/settings";
import { ImportClientsForm } from "@/components/configuracoes/import-clients";
import { DataResetPanel } from "@/components/configuracoes/data-reset-panel";
import { SalonLogoField } from "@/components/configuracoes/salon-logo-field";
import { SalonCoverField } from "@/components/configuracoes/salon-cover-field";
import { AgendaColorsManager } from "@/components/agenda/agenda-colors-manager";
import { SalonCityField } from "@/components/fornecedor/city-picker";
import { WhatsAppConnect } from "@/components/whatsapp/whatsapp-connect";
import {
  MarketingWhatsAppConnect,
  type MarketingServiceOption,
} from "@/components/whatsapp/marketing-whatsapp-connect";
import { resolveCityLabel } from "@/lib/br-cities";
import type { AgendaColorsConfig } from "@/lib/agenda-colors";
import type { CashbackConfig } from "@/lib/cashback";
import type { DataResetCounts } from "@/lib/data-reset";
import type { WhatsAppLive } from "@/lib/whatsapp-live";
import { loadPlatformBrandName } from "@/lib/load-system-brand";
import { AGENDA_SLOT_MINUTE_OPTIONS, normalizeSlotMinutes } from "@/lib/appointments";
import { SalonWorkDaysField } from "@/components/configuracoes/work-days-field";

export type SalonSettingsValue = {
  name: string;
  tradeName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  openTime: string;
  closeTime: string;
  workDays: string;
  slotMinutes: number;
  reminderHours: number;
  slug: string;
  logoUrl: string;
  bookingCoverUrl: string;
  technicalResponsible: string;
  technicalRegistry: string;
};

export function SettingsBoard({
  tab,
  salon,
  cashback,
  fiscal,
  whatsapp,
  marketingWhatsappEnabled = true,
  marketingWhatsappDisabledMessage,
  services = [],
  agendaColors,
  canEditColors,
  canImport,
  canResetData = false,
  resetCounts,
}: {
  tab: SettingsTab;
  salon: SalonSettingsValue;
  cashback: CashbackConfig;
  fiscal: FiscalConfig & { hasPlatformToken: boolean; cscTokenMasked: string };
  whatsapp: WhatsAppLive;
  marketingWhatsappEnabled?: boolean;
  marketingWhatsappDisabledMessage?: string;
  services?: MarketingServiceOption[];
  agendaColors: AgendaColorsConfig;
  canEditColors: boolean;
  canImport: boolean;
  canResetData?: boolean;
  resetCounts?: DataResetCounts;
}) {
  const visibleTabs = canResetData
    ? SETTINGS_TABS
    : SETTINGS_TABS.filter((item) => item.id !== "limpar");
  const current = visibleTabs.find((item) => item.id === tab) ?? visibleTabs[0];

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="font-display text-3xl">Configurações</h1>
        <p className="mt-1 text-sm text-ink-soft">{current.description}</p>
      </div>

      <div className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
        {visibleTabs.map((item) => {
          const active = item.id === tab;
          return (
            <Link
              key={item.id}
              href={`/configuracoes?tab=${item.id}`}
              className={cn(
                "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm sm:px-4",
                active
                  ? item.id === "limpar"
                    ? "border-red-600 font-medium text-red-600"
                    : "border-blue-600 font-medium text-blue-600"
                  : item.id === "limpar"
                    ? "border-transparent text-red-600/80 hover:text-red-700"
                    : "border-transparent text-ink-soft hover:text-ink",
              )}
            >
              {item.label}
              {(item.id === "cashback" && cashback.enabled) ||
              (item.id === "fiscal" && fiscal.enabled) ||
              (item.id === "whatsapp" && whatsapp.connected) ? (
                <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">ativo</span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {tab === "cores" ? (
        <Card>
          <AgendaColorsManager initialConfig={agendaColors} canEdit={canEditColors} />
        </Card>
      ) : tab === "whatsapp" ? (
        <div className="space-y-4">
          <Card>
            <WhatsAppConnect initial={whatsapp} />
          </Card>
          <Card>
            {marketingWhatsappEnabled ? (
              <MarketingWhatsAppConnect
                initial={whatsapp.marketing}
                serverReady={whatsapp.serverReady}
                salonName={salon.tradeName?.trim() || salon.name}
                services={services}
              />
            ) : (
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-sand text-ink-soft">
                  <Lock size={16} />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-ink">WhatsApp de Marketing (Número B)</h2>
                    <span className="rounded-md bg-sand px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                      Indisponível no plano
                    </span>
                  </div>
                  <p className="text-sm text-ink-soft">
                    {marketingWhatsappDisabledMessage ||
                      "WhatsApp de Marketing (Número B) não está incluído no seu plano atual."}
                  </p>
                  <p className="text-xs text-ink-soft">
                    Os avisos de agenda e o atendimento principal continuam funcionando normalmente pelo WhatsApp Oficial (Número A).
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : tab === "cashback" ? (
        <CashbackForm cashback={cashback} />
      ) : tab === "fiscal" ? (
        <FiscalForm fiscal={fiscal} />
      ) : tab === "importar" ? (
        <ImportClientsForm canImport={canImport} />
      ) : tab === "limpar" && resetCounts ? (
        <DataResetPanel salonName={salon.name} initialCounts={resetCounts} canReset={canResetData} />
      ) : (
        <SalonForm salon={salon} />
      )}
    </div>
  );
}

function SalonForm({ salon }: { salon: SalonSettingsValue }) {
  return (
    <Card>
      <form action={formAction(saveSettings)} className="grid gap-3">
        <Field label="Nome">
          <Input name="name" defaultValue={salon.name} />
        </Field>
        <Field label="Nome fantasia">
          <Input name="tradeName" defaultValue={salon.tradeName ?? ""} />
        </Field>
        <SalonLogoField defaultUrl={salon.logoUrl} />
        <SalonCoverField
          defaultUrl={salon.bookingCoverUrl}
          salonName={salon.tradeName?.trim() || salon.name}
          slug={salon.slug}
        />
        <Field label="Responsável técnico (estética)">
          <Input
            name="technicalResponsible"
            defaultValue={salon.technicalResponsible}
            placeholder="Nome do RT, se o salão oferece estética"
          />
        </Field>
        <Field label="Registro do responsável técnico">
          <Input
            name="technicalRegistry"
            defaultValue={salon.technicalRegistry}
            placeholder="CRBM, conselho de classe, nº"
          />
        </Field>
        <p className="text-xs text-ink-soft">
          O RT entra só nos POPs de estética. Cabelo, unhas e cílios continuam com a assinatura do responsável da empresa.
        </p>
        <Field label="Telefone">
          <Input name="phone" defaultValue={salon.phone ?? ""} />
        </Field>
        <Field label="E-mail">
          <Input name="email" defaultValue={salon.email ?? ""} />
        </Field>
        <Field label="Endereço">
          <Input name="address" defaultValue={salon.address ?? ""} />
        </Field>
        <Field label="Cidade">
          <SalonCityField defaultValue={resolveCityLabel(salon.city)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Abre">
            <Input name="openTime" type="time" defaultValue={salon.openTime} />
          </Field>
          <Field label="Fecha">
            <Input name="closeTime" type="time" defaultValue={salon.closeTime} />
          </Field>
          <Field label="Espaçamento da agenda">
            <Select name="slotMinutes" defaultValue={String(normalizeSlotMinutes(salon.slotMinutes))}>
              {AGENDA_SLOT_MINUTE_OPTIONS.map((min) => (
                <option key={min} value={String(min)}>
                  De {min} em {min} min
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <SalonWorkDaysField defaultValue={salon.workDays} />
        <Field label="Lembrete (horas antes)">
          <Input name="reminderHours" type="number" defaultValue={salon.reminderHours} />
        </Field>
        <p className="text-xs text-ink-soft">
          Link de agendamento online: <code>/agendar/{salon.slug}</code>
        </p>
        <Button>Salvar salão</Button>
      </form>
    </Card>
  );
}

function CashbackForm({ cashback }: { cashback: CashbackConfig }) {
  return (
    <Card>
      <form action={formAction(saveCashbackSettings)} className="grid gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
          <input type="checkbox" name="cashbackEnabled" value="1" defaultChecked={cashback.enabled} />
          Ativar módulo de cashback
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Percentual padrão">
            <Input name="cashbackEarnPct" type="number" min={0} max={100} defaultValue={cashback.earnPct} />
          </Field>
          <Field label="Uso máximo na comanda (%)">
            <Input name="cashbackMaxRedeemPct" type="number" min={0} max={100} defaultValue={cashback.maxRedeemPct} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Valor de 1 ponto">
            <Input name="cashbackPointValue" defaultValue={formatBRL(cashback.centsPerPoint)} />
          </Field>
          <Field label="Gasto mínimo para acumular">
            <Input name="cashbackMinSpend" defaultValue={formatBRL(cashback.minSpendCents)} />
          </Field>
        </div>
        <Field label="Validade dos pontos (dias, 0 = sem validade)">
          <Input name="cashbackExpireDays" type="number" min={0} defaultValue={cashback.expireDays} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="cashbackUseItemPct" value="1" defaultChecked={cashback.useItemPct} />
          Usar percentual do serviço ou produto quando estiver cadastrado
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="cashbackOnServices" value="1" defaultChecked={cashback.onServices} />
          Acumular em serviços
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="cashbackOnProducts" value="1" defaultChecked={cashback.onProducts} />
          Acumular em produtos
        </label>
        <p className="text-xs text-ink-soft">
          Ao fechar a comanda, o cliente acumula o percentual sobre os itens elegíveis e pode resgatar até o limite
          configurado. Lançamentos manuais ficam na aba Cashback do cliente.
        </p>
        <Button>Salvar cashback</Button>
      </form>
    </Card>
  );
}

async function FiscalForm({
  fiscal,
}: {
  fiscal: FiscalConfig & { hasPlatformToken: boolean; cscTokenMasked: string };
}) {
  const parsed = parseIssuerAddress(fiscal.street || fiscal.address, fiscal.city);
  const brandName = await loadPlatformBrandName();

  return (
    <Card>
      <form action={formAction(saveFiscalSettings)} className="grid gap-3" encType="multipart/form-data">
        <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm">
          <input type="checkbox" name="fiscalEnabled" value="1" defaultChecked={fiscal.enabled} />
          Ativar emissão de notas fiscais
        </label>
        <p className="text-xs text-ink-soft">
          {fiscal.hasPlatformToken
            ? "A plataforma já tem o token da Contora. Este salão só precisa do CNPJ e do certificado A1."
            : "Falta o token da Contora em Plataforma → Integrações. Enquanto isso, a emissão local serve para treinar o fluxo."}
          {fiscal.companyId ? ` Empresa Contora ${fiscal.companyId}.` : ""}
          {fiscal.certificateUntil
            ? ` A1 válido até ${new Date(fiscal.certificateUntil).toLocaleDateString("pt-BR")}.`
            : ""}
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="CNPJ do emitente" required>
            <Input name="fiscalCnpj" defaultValue={fiscal.cnpj ? formatCnpj(fiscal.cnpj) : ""} placeholder="00.000.000/0001-00" />
          </Field>
          <Field label="UF">
            <Input name="fiscalUf" defaultValue={fiscal.uf} maxLength={2} />
          </Field>
          <Field label="Inscrição estadual">
            <Input name="fiscalIe" defaultValue={fiscal.ie ?? ""} />
          </Field>
          <Field label="Inscrição municipal">
            <Input name="fiscalIm" defaultValue={fiscal.im ?? ""} />
          </Field>
          <Field label="Código IBGE do município">
            <Input name="fiscalIbge" defaultValue={fiscal.ibge ?? ""} placeholder="3550308" />
          </Field>
          <Field label="Regime">
            <Select name="fiscalCrt" defaultValue={fiscal.crt}>
              <option value="1">Simples Nacional</option>
              <option value="2">Simples — excesso de sublimite</option>
              <option value="3">Regime normal</option>
            </Select>
          </Field>
          <Field label="Logradouro">
            <Input name="fiscalStreet" defaultValue={parsed.street} />
          </Field>
          <Field label="Número">
            <Input name="fiscalNumber" defaultValue={fiscal.number || parsed.number} placeholder="240" />
          </Field>
          <Field label="Bairro">
            <Input name="fiscalDistrict" defaultValue={fiscal.district ?? ""} />
          </Field>
          <Field label="CEP">
            <Input name="fiscalZip" defaultValue={fiscal.zip ?? ""} placeholder="05435-000" />
          </Field>
          <Field label="ISS padrão (%)">
            <Input name="fiscalIssPct" type="number" min={0} max={100} defaultValue={fiscal.issPct} />
          </Field>
          <Field label="Item da lista (LC 116)">
            <Input name="fiscalServiceCode" defaultValue={fiscal.serviceCode} placeholder="6.01" />
          </Field>
          <Field label="Série">
            <Input name="fiscalSeries" defaultValue={fiscal.series} />
          </Field>
          <Field label="Próximo número">
            <Input name="fiscalNextNumber" type="number" min={1} defaultValue={fiscal.nextNumber} />
          </Field>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Provedor">
            <Select name="fiscalProvider" defaultValue={fiscal.provider === "local" ? "local" : "contora"}>
              <option value="contora">Fiscal Contora</option>
              <option value="local">Emissão local (treino)</option>
            </Select>
          </Field>
          <Field label="Ambiente">
            <Select name="fiscalEnvironment" defaultValue={fiscal.environment}>
              <option value="homolog">Homologação</option>
              <option value="prod">Produção</option>
            </Select>
          </Field>
          <Field label="CSC NFC-e (id)">
            <Input name="fiscalCscId" defaultValue={fiscal.cscId ?? ""} />
          </Field>
          <Field label="CSC NFC-e (token)">
            <Input name="fiscalCscToken" type="password" placeholder={fiscal.cscTokenMasked || "token do CSC"} />
          </Field>
          <Field label="Certificado A1 (.pfx)">
            <Input name="certificate" type="file" accept=".pfx,.p12" />
          </Field>
          <Field label="Senha do certificado">
            <Input name="certificatePassword" type="password" placeholder="não é armazenada" />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="fiscalAutoIssue" value="1" defaultChecked={fiscal.autoIssue} />
          Emitir automaticamente ao fechar a comanda
        </label>
        <p className="text-xs text-ink-soft">
          O A1 vai direto para a Contora. O {brandName} guarda só a validade. Sem token, a nota autoriza em modo local.
        </p>
        <Button>Salvar fiscal</Button>
      </form>
    </Card>
  );
}
