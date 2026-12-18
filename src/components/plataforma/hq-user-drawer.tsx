"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button, Field, Input } from "@/components/ui";
import { savePlatformUser } from "@/app/actions/platform-users";
import { useBrand } from "@/components/branding-provider";
import type { PlatformAdminRow } from "@/components/plataforma/hq-user-types";

export function HqUserDrawer({
  open,
  user,
  onClose,
}: {
  open: boolean;
  user: PlatformAdminRow | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const { name: brandName } = useBrand();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!open) return null;

  async function handleAction(formData: FormData) {
    setError(null);
    setPending(true);
    try {
      const result = await savePlatformUser(formData);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      onClose();
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Fechar" onClick={onClose} />
      <aside data-drawer="hq-user" className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{user ? "Editar administrador" : "Novo administrador"}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-ink-soft hover:bg-sand" aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <form action={handleAction} className="flex min-h-0 flex-1 flex-col">
          {user ? <input type="hidden" name="id" value={user.id} /> : null}
          <div className="grid flex-1 content-start gap-4 overflow-y-auto px-5 py-4">
            <p className="text-sm text-ink-soft">
              Acesso ao painel da revenda: contas, planos, integrações e suporte. Não entra no salão.
            </p>
            <Field label="Nome" required>
              <Input name="name" required defaultValue={user?.name ?? ""} placeholder={`Admin ${brandName}`} />
            </Field>
            <Field label="E-mail" required>
              <Input name="email" type="email" required defaultValue={user?.email ?? ""} placeholder="nathan.k@example.net" />
            </Field>
            <Field label={user ? "Nova senha (opcional)" : "Senha"} required={!user}>
              <Input
                name="password"
                type="password"
                minLength={user ? undefined : 6}
                required={!user}
                placeholder={user ? "Deixe em branco para manter" : "mínimo 6 caracteres"}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" value="1" defaultChecked={user?.active ?? true} />
              Administrador ativo
            </label>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}
