"use client";

import { useState } from "react";
import { ReviewsPainelTab } from "./reviews-painel-tab";
import { ReviewsListTab } from "./reviews-list-tab";
import { ReviewsPersonalizacaoTab } from "./reviews-personalizacao-tab";
import type { ReviewsPageData } from "./types";

type TabId = "painel" | "avaliacoes" | "personalizacao";

export function ReviewsModule({
  data,
  todayIso,
  initialTab = "painel",
}: {
  data: ReviewsPageData;
  todayIso: string;
  initialTab?: TabId;
}) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [listFilterSeed, setListFilterSeed] = useState<{
    key: number;
    professionalId?: string;
    onlyLow?: boolean;
  }>({ key: 0 });

  function handleOpenReviewsFiltered(filter: { professionalId?: string; onlyLow?: boolean }) {
    setListFilterSeed((prev) => ({
      key: prev.key + 1,
      professionalId: filter.professionalId,
      onlyLow: filter.onlyLow,
    }));
    setTab("avaliacoes");
  }

  const tabs: { id: TabId; label: string; hidden?: boolean }[] = [
    { id: "painel", label: "Painel" },
    { id: "avaliacoes", label: "Avaliações" },
    { id: "personalizacao", label: "Personalização", hidden: !data.canViewAll && !data.canEdit },
  ];

  return (
    <div className="space-y-5">
      {/* Header + clean underline tab bar matching the 3 screenshots */}
      <div className="border-b border-slate-200/90">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
          Avaliações
        </h1>
        <nav className="mt-3 flex items-center gap-6" aria-label="Abas de Avaliações">
          {tabs
            .filter((t) => !t.hidden)
            .map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative pb-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    active ? "text-[#3B5BFF]" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                  {active ? (
                    <span className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-[#3B5BFF]" />
                  ) : null}
                </button>
              );
            })}
        </nav>
      </div>

      {tab === "painel" ? (
        <ReviewsPainelTab
          from={data.from}
          to={data.to}
          todayIso={todayIso}
          analytics={data.analytics}
          reviews={data.reviews}
          invites={data.invites}
          onOpenReviewsFiltered={handleOpenReviewsFiltered}
        />
      ) : tab === "avaliacoes" ? (
        <ReviewsListTab
          key={listFilterSeed.key}
          reviews={data.reviews}
          invites={data.invites}
          recentUninvitedComandas={data.recentUninvitedComandas}
          professionals={data.analytics.professionals.map((p) => ({
            id: p.id,
            name: p.name,
            shortName: p.shortName,
          }))}
          canEdit={data.canEdit}
          canCreate={data.canCreate}
          initialProfessionalId={listFilterSeed.professionalId ?? ""}
          initialOnlyLow={Boolean(listFilterSeed.onlyLow)}
        />
      ) : (
        <ReviewsPersonalizacaoTab
          salonName={data.salonName}
          salonLogoUrl={data.salonLogoUrl}
          todayLabel={data.todayLabel}
          initialSettings={data.settings}
          canEdit={data.canEdit}
          whatsappConnected={data.whatsappConnected}
        />
      )}
    </div>
  );
}
