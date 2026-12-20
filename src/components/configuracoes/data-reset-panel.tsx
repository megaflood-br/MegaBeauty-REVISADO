"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { resetTenantData } from "@/app/actions/data-reset";
import {
  ALL_RESET_SCOPES,
  DATA_RESET_SCOPES,
  dependencyReasons,
  expandResetScopes,
  isValidResetConfirmation,
  OPERATIONAL_RESET_SCOPES,
  RESET_CONFIRMATION_PHRASE,
  type DataResetCounts,
  type DataResetScopeId,
} from "@/lib/data-reset";
import { cn } from "@/lib/utils";

function formatRecordCount(count: number) {
  if (count === 0) return "Vazio";
  return count === 1 ? "1 registro" : `${count.toLocaleString("pt-BR")} registros`;
}

export function DataResetPanel({
  salonName,
  initialCounts,
  canReset,
}: {
  salonName: string;
  initialCounts: DataResetCounts;
  canReset: boolean;
}) {
  const router = useRouter();
  const [counts, setCounts] = useState<DataResetCounts>(initialCounts);
  const [selected, setSelected] = useState<DataResetScopeId[]>([]);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const effectiveSelected = useMemo(() => expandResetScopes(selected), [selected]);
  const selectedSet = useMemo(() => new Set(effectiveSelected), [effectiveSelected]);
  const lockReasons = useMemo(() => dependencyReasons(effectiveSelected), [effectiveSelected]);

  const operationalScopes = useMemo(
    () => DATA_RESET_SCOPES.filter((s) => s.group === "operacional"),
    [],
  );
  const catalogScopes = useMemo(
    () => DATA_RESET_SCOPES.filter((s) => s.group === "cadastros"),
    [],
  );

  const selectedRecordsTotal = useMemo(
    () => effectiveSelected.reduce((sum, id) => sum + (counts[id] ?? 0), 0),
    [effectiveSelected, counts],
  );

  const confirmationValid = isValidResetConfirmation(confirmation);
  const canSubmit = canReset && effectiveSelected.length > 0 && confirmationValid && !pending;

  function toggleScope(id: DataResetScopeId) {
    setError(null);
    setSuccess(null);
    if (selectedSet.has(id)) {
      // Cannot uncheck if required by another checked parent scope
      if ((lockReasons[id]?.length ?? 0) > 0) return;
      setSelected((prev) => prev.filter((item) => item !== id));
    } else {
      setSelected((prev) => expandResetScopes([...prev, id]));
    }
  }

  function applyPreset(ids: DataResetScopeId[]) {
    setError(null);
    setSuccess(null);
    setSelected(expandResetScopes(ids));
  }

  function handleReset() {
    if (!canSubmit) return;
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const result = await resetTenantData({
        scopes: effectiveSelected,
        confirmation,
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setCounts(result.counts);
      setSelected([]);
      setConfirmation("");
      setSuccess(
        result.totalDeleted > 0
          ? `Limpeza concluída: ${result.totalDeleted.toLocaleString("pt-BR")} registro(s) removido(s) em ${result.clearedScopes.length} categoria(s).`
          : "Limpeza concluída: as categorias selecionadas já estavam vazias.",
      );
      router.refresh();
    });
  }

  if (!canReset) {
    return (
      <Card className="space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ShieldCheck size={18} className="text-ink-soft" />
          Acesso restrito a administradores
        </div>
        <p className="text-sm text-ink-soft">
          Apenas o proprietário ou um perfil administrador do salão pode reiniciar ou apagar dados do sistema.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="border-amber-200 bg-amber-50/60">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold text-amber-950">
              Ação irreversível — revise com atenção antes de confirmar
            </p>
            <p className="text-amber-900/90">
              Use esta área para limpar lançamentos de teste antes de começar a usar o salão ou para reiniciar{" "}
              <strong>{salonName}</strong> zerado. Os itens apagados não podem ser recuperados.
            </p>
            <p className="pt-1 text-xs text-amber-900/80">
              <strong>Permanecem sempre intactos:</strong> seu acesso/login e usuários, dados do salão, contas e formas de pagamento, configurações de WhatsApp/Fiscal e assinatura.
            </p>
          </div>
        </div>
      </Card>

      {/* Quick presets */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Seleção rápida</h2>
          <p className="text-xs text-ink-soft">
            Escolha um modelo pronto ou marque manualmente cada item abaixo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => applyPreset(OPERATIONAL_RESET_SCOPES)}
          >
            <RotateCcw size={15} />
            Limpar apenas testes / movimentações
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => applyPreset(ALL_RESET_SCOPES)}
          >
            <Trash2 size={15} />
            Selecionar tudo (zerar sistema)
          </Button>
          {effectiveSelected.length > 0 ? (
            <Button type="button" variant="ghost" onClick={() => applyPreset([])}>
              Desmarcar tudo
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Group 1: Operational / history */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Movimentações e histórico</h2>
          <p className="text-xs text-ink-soft">
            Apaga lançamentos do dia a dia mantendo clientes, serviços, produtos e equipe cadastrados.
          </p>
        </div>
        <div className="divide-y divide-line rounded-xl border border-line">
          {operationalScopes.map((scope) => {
            const checked = selectedSet.has(scope.id);
            const lockedBy = lockReasons[scope.id] ?? [];
            const isLocked = lockedBy.length > 0;
            const count = counts[scope.id] ?? 0;

            return (
              <label
                key={scope.id}
                className={cn(
                  "flex cursor-pointer items-start justify-between gap-3 px-3.5 py-3 transition",
                  checked ? "bg-red-50/40" : "hover:bg-slate-50/80",
                  isLocked && "cursor-not-allowed",
                )}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isLocked || pending}
                    onChange={() => toggleScope(scope.id)}
                    className="mt-1 h-4 w-4 accent-red-600"
                  />
                  <div>
                    <div className="text-sm font-medium text-ink">{scope.label}</div>
                    <div className="text-xs text-ink-soft">{scope.description}</div>
                    {isLocked ? (
                      <div className="mt-1 text-[11px] font-medium text-amber-700">
                        Incluído automaticamente por vínculo com: {lockedBy.join(", ")}
                      </div>
                    ) : null}
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                    count > 0
                      ? checked
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-ink"
                      : "bg-slate-50 text-ink-soft",
                  )}
                >
                  {formatRecordCount(count)}
                </span>
              </label>
            );
          })}
        </div>
      </Card>

      {/* Group 2: Catalog / base records */}
      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Cadastros do salão</h2>
          <p className="text-xs text-ink-soft">
            Marque também os cadastros que deseja apagar para recomeçar do zero.
          </p>
        </div>
        <div className="divide-y divide-line rounded-xl border border-line">
          {catalogScopes.map((scope) => {
            const checked = selectedSet.has(scope.id);
            const count = counts[scope.id] ?? 0;

            return (
              <label
                key={scope.id}
                className={cn(
                  "flex cursor-pointer items-start justify-between gap-3 px-3.5 py-3 transition",
                  checked ? "bg-red-50/40" : "hover:bg-slate-50/80",
                )}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={pending}
                    onChange={() => toggleScope(scope.id)}
                    className="mt-1 h-4 w-4 accent-red-600"
                  />
                  <div>
                    <div className="text-sm font-medium text-ink">{scope.label}</div>
                    <div className="text-xs text-ink-soft">{scope.description}</div>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                    count > 0
                      ? checked
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-ink"
                      : "bg-slate-50 text-ink-soft",
                  )}
                >
                  {formatRecordCount(count)}
                </span>
              </label>
            );
          })}
        </div>
      </Card>

      {/* Confirmation box */}
      <Card className="space-y-3 border-red-200 bg-red-50/30">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-red-950">Confirmar limpeza</h2>
            <p className="text-xs text-red-900/80">
              {effectiveSelected.length === 0
                ? "Selecione acima o que deseja apagar."
                : `${effectiveSelected.length} categoria(s) selecionada(s) · ${selectedRecordsTotal.toLocaleString("pt-BR")} registro(s) encontrado(s).`}
            </p>
          </div>
        </div>

        <label className="grid gap-1.5 text-sm">
          <span className="text-xs font-medium text-ink">
            Para confirmar, digite <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-red-700">{RESET_CONFIRMATION_PHRASE}</code> abaixo:
          </span>
          <Input
            value={confirmation}
            onChange={(e) => {
              setConfirmation(e.target.value);
              setError(null);
            }}
            placeholder={RESET_CONFIRMATION_PHRASE}
            autoComplete="off"
            disabled={pending}
          />
        </label>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        {success ? (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-600" />
            <span>{success}</span>
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button type="button" variant="danger" disabled={!canSubmit} onClick={handleReset}>
            <Trash2 size={16} />
            {pending ? "Limpando dados..." : "Confirmar e apagar selecionados"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
