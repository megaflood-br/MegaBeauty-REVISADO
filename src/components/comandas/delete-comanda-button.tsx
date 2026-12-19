"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useConfirm } from "@/components/confirm-dialog";
import { deleteComanda } from "@/app/actions/comandas";

export function DeleteComandaButton({
  comandaId,
  comandaNumber,
  comandaStatus,
  compact = false,
  redirectTo,
  onError,
  onDeleted,
}: {
  comandaId: string;
  comandaNumber: number;
  comandaStatus: string;
  compact?: boolean;
  redirectTo?: string;
  onError?: (message: string | null) => void;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleClick() {
    const isClosed = comandaStatus === "CLOSED";
    const ok = await confirm({
      title: `Excluir comanda #${comandaNumber}?`,
      description: isClosed
        ? "Esta comanda já está fechada. Ao excluir, lançamentos financeiros, comissões pendentes, baixas de estoque, cashback, crédito e baixas de pacote gerados no fechamento serão estornados e a comanda irá para Excluídas."
        : "A comanda será marcada como excluída e deixará de aparecer nas comandas em aberto. Você ainda poderá consultá-la no filtro Excluídas.",
      confirmLabel: "Excluir comanda",
      cancelLabel: "Cancelar",
      danger: true,
    });
    if (!ok) return;

    setPending(true);
    setLocalError(null);
    onError?.(null);
    try {
      const result = await deleteComanda(comandaId);
      if (result && "error" in result && result.error) {
        if (onError) onError(result.error);
        else setLocalError(result.error);
        return;
      }
      onDeleted?.();
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível excluir a comanda.";
      if (onError) onError(msg);
      else setLocalError(msg);
    } finally {
      setPending(false);
    }
  }

  if (compact) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={(e) => {
          e.stopPropagation();
          void handleClick();
        }}
        className="h-8 border-red-200 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
        title="Excluir comanda"
        aria-label={`Excluir comanda #${comandaNumber}`}
      >
        <Trash2 size={13} />
        {pending ? "..." : "Excluir"}
      </Button>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => void handleClick()}
        className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 size={15} />
        {pending ? "Excluindo..." : "Excluir comanda"}
      </Button>
      {localError ? <p className="text-xs text-red-600">{localError}</p> : null}
    </div>
  );
}
