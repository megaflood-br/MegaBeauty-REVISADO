"use client";

import { cn } from "@/lib/utils";
import {
  DASHBOARD_WIDGET_FLAGS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type ModuleGrants,
  type PermissionFlag,
  type PermissionGrants,
  type PermissionModuleId,
} from "@/lib/permissions";

const ACTION_LABEL: Record<PermissionFlag, string> = {
  access: "Acessar",
  create: "Criar",
  edit: "Editar",
  remove: "Excluir",
  viewAll: "Ver todos",
  hidePhones: "Esconder telefones",
  blockSlots: "Bloquear horários",
  showRevenue: "Faturamento",
  showOpenComandas: "Comandas abertas",
  showAttendances: "Atendimentos",
  showUnreadChats: "Chats não lidos",
  showStockAlerts: "Alertas de estoque",
};

function scopeLabels(moduleId: PermissionModuleId): { own: string; all: string } {
  if (moduleId === "commissions") {
    return { own: "Só as próprias comissões", all: "Comissões de todos" };
  }
  if (moduleId === "anamnesis") {
    return { own: "Só as próprias áreas", all: "Todas as áreas" };
  }
  if (moduleId === "goals") {
    return { own: "Só as próprias metas", all: "Metas de todos" };
  }
  if (moduleId === "checklists") {
    return { own: "Só os próprios checklists", all: "Checklists de todos" };
  }
  return { own: "Só a própria agenda", all: "Agenda de todos" };
}

function extraLabel(flag: PermissionFlag, on: boolean) {
  if (flag === "hidePhones") return on ? "Telefones ocultos" : "Esconder telefones";
  return ACTION_LABEL[flag];
}

export function PermissionMatrix({
  grants,
  admin,
  disabled,
  onAdmin,
  onChange,
}: {
  grants: PermissionGrants;
  admin: boolean;
  disabled?: boolean;
  onAdmin: (value: boolean) => void;
  onChange: (grants: PermissionGrants) => void;
}) {
  function setFlag(moduleId: PermissionModuleId, flag: PermissionFlag, nextValue: boolean) {
    const current = grants[moduleId] ?? {};
    const nextRow: ModuleGrants = { ...current, [flag]: nextValue };
    if (flag === "access" && !nextValue) {
      nextRow.create = false;
      nextRow.edit = false;
      nextRow.remove = false;
      nextRow.blockSlots = false;
      for (const widgetFlag of DASHBOARD_WIDGET_FLAGS) {
        nextRow[widgetFlag] = false;
      }
    }
    if (flag !== "access" && flag !== "viewAll" && flag !== "hidePhones" && nextValue) {
      nextRow.access = true;
    }
    onChange({ ...grants, [moduleId]: nextRow });
  }

  function toggle(moduleId: PermissionModuleId, flag: PermissionFlag) {
    const current = grants[moduleId] ?? {};
    setFlag(moduleId, flag, current[flag] !== true);
  }

  return (
    <div className="space-y-4">
      <label className="flex items-start justify-between gap-4 rounded-xl border border-line bg-sand/50 px-4 py-3">
        <span>
          <span className="block text-sm font-medium">Administrador / proprietário</span>
          <span className="mt-0.5 block text-xs text-ink-soft">
            Acesso total ao sistema. Esta opção prevalece sobre as demais.
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={admin}
          disabled={disabled}
          onClick={() => onAdmin(!admin)}
          className={cn(
            "relative mt-1 h-6 w-11 shrink-0 rounded-full transition",
            admin ? "bg-wine" : "bg-slate-300",
          )}
        >
          <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition", admin ? "left-5" : "left-0.5")} />
        </button>
      </label>

      <div className={cn("space-y-3", admin || disabled ? "pointer-events-none opacity-50" : "")}>
        {PERMISSION_MODULES.map((module) => {
          const row = grants[module.id] ?? {};
          const flags: PermissionFlag[] =
            module.id === "dashboard"
              ? ["access", ...module.extras]
              : [...PERMISSION_ACTIONS, ...module.extras];
          return (
            <div key={module.id} className="rounded-xl border border-line px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-[12rem] max-w-md">
                  <p className="text-sm font-medium">{module.label}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{module.description}</p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {flags.map((flag) => {
                    const on = row[flag] === true;
                    if (flag === "viewAll") {
                      const labels = scopeLabels(module.id);
                      return (
                        <div
                          key={flag}
                          role="group"
                          aria-label={`Escopo de ${module.label}`}
                          className="inline-flex rounded-full bg-sand/70 p-0.5 ring-1 ring-line"
                        >
                          <button
                            type="button"
                            aria-pressed={!on}
                            onClick={() => setFlag(module.id, "viewAll", false)}
                            className={cn(
                              "rounded-full px-2.5 py-1 text-xs font-medium transition",
                              !on
                                ? "bg-wine text-white shadow-xs"
                                : "text-ink-soft hover:text-ink",
                            )}
                          >
                            {labels.own}
                          </button>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => setFlag(module.id, "viewAll", true)}
                            className={cn(
                              "rounded-full px-2.5 py-1 text-xs font-medium transition",
                              on
                                ? "bg-wine text-white shadow-xs"
                                : "text-ink-soft hover:text-ink",
                            )}
                          >
                            {labels.all}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={flag}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(module.id, flag)}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-medium ring-1 transition",
                          on ? "bg-wine text-white ring-wine" : "bg-white text-ink-soft ring-line hover:text-ink",
                        )}
                      >
                        {extraLabel(flag, on)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
