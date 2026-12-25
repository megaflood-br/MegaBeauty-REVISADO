"use client";

import { useRef, useState } from "react";
import { ImageIcon, Play, Smartphone } from "lucide-react";
import { savePlatformBrand } from "@/app/actions/platform-brand";
import { PwaSplashScreen } from "@/components/pwa-splash-screen";
import { Button, Card, Field, Input } from "@/components/ui";
import { generatePwaIconPack, readBrandLogo } from "@/lib/product-photo";
import { SYSTEM_BRAND_NAME, SYSTEM_FAVICON, SYSTEM_LOGO, SYSTEM_LOGO_DARK, SYSTEM_PRIMARY } from "@/lib/branding";
import { manifestShortName, type PwaSplashTheme } from "@/lib/pwa-manifest";
import { useRouter } from "next/navigation";

export function AppearanceBoard({
  brandName,
  logoUrl,
  logoDarkUrl,
  faviconUrl,
  appleIconUrl = "",
  pwaIcon192Url = "",
  pwaIcon512Url = "",
  pwaIconMaskableUrl = "",
  pwaIconBgColor = "#ffffff",
  pwaSplashEnabled = true,
  pwaSplashTheme = "dark",
  pwaSplashTagline = "",
  primary,
}: {
  brandName: string;
  logoUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  appleIconUrl?: string;
  pwaIcon192Url?: string;
  pwaIcon512Url?: string;
  pwaIconMaskableUrl?: string;
  pwaIconBgColor?: string;
  pwaSplashEnabled?: boolean;
  pwaSplashTheme?: PwaSplashTheme;
  pwaSplashTagline?: string;
  primary: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const darkRef = useRef<HTMLInputElement>(null);
  const iconRef = useRef<HTMLInputElement>(null);
  const appIconRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(brandName || SYSTEM_BRAND_NAME);
  const [url, setUrl] = useState(logoUrl || SYSTEM_LOGO);
  const [darkUrl, setDarkUrl] = useState(logoDarkUrl || SYSTEM_LOGO_DARK);
  const [icon, setIcon] = useState(faviconUrl || "");
  const [color, setColor] = useState(primary || SYSTEM_PRIMARY);

  // Mobile PWA / Home Screen Icon Pack (iOS 180px + Android 192px, 512px & 512px maskable)
  const [appIconSource, setAppIconSource] = useState<string>(pwaIcon512Url || appleIconUrl || "");
  const [appleIcon, setAppleIcon] = useState(appleIconUrl || "");
  const [icon192, setIcon192] = useState(pwaIcon192Url || "");
  const [icon512, setIcon512] = useState(pwaIcon512Url || "");
  const [iconMaskable, setIconMaskable] = useState(pwaIconMaskableUrl || "");
  const [iconBg, setIconBg] = useState(pwaIconBgColor || "#ffffff");
  const [iconBusy, setIconBusy] = useState(false);

  // Animated PWA splash screen
  const [splashEnabled, setSplashEnabled] = useState(pwaSplashEnabled);
  const [splashTheme, setSplashTheme] = useState<PwaSplashTheme>(pwaSplashTheme);
  const [splashTagline, setSplashTagline] = useState(pwaSplashTagline);
  const [previewSplash, setPreviewSplash] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const shortAppName = manifestShortName(name);
  const hasCustomAppIcon = Boolean(icon512 || appleIcon || icon192);
  const previewStandardIcon = icon512 || appleIcon || icon192 || icon || "/icons/icon-512.png";
  const previewMaskableIcon = iconMaskable || icon512 || appleIcon || icon || "/icons/icon-512-maskable.png";

  async function applyAppIconSource(source: File | string, nextBg = iconBg) {
    setIconBusy(true);
    setError(null);
    setSaved(false);
    try {
      const rawSrc =
        typeof source === "string"
          ? source
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onerror = () => reject(new Error("Não foi possível ler o ícone."));
              reader.onload = () => resolve(String(reader.result ?? ""));
              reader.readAsDataURL(source);
            });
      const pack = await generatePwaIconPack(rawSrc, nextBg);
      setAppIconSource(rawSrc);
      setAppleIcon(pack.appleIcon180);
      setIcon192(pack.icon192);
      setIcon512(pack.icon512);
      setIconMaskable(pack.maskable512);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível gerar os ícones do aplicativo.");
    } finally {
      setIconBusy(false);
    }
  }

  async function updateAppIconBackground(nextBg: string) {
    setIconBg(nextBg);
    setSaved(false);
    if (appIconSource && /^#[0-9a-f]{6}$/i.test(nextBg)) {
      await applyAppIconSource(appIconSource, nextBg);
    }
  }

  function resetAppIcon() {
    setAppIconSource("");
    setAppleIcon("");
    setIcon192("");
    setIcon512("");
    setIconMaskable("");
    setIconBg("#ffffff");
    setSaved(false);
  }

  async function onSave(formData: FormData) {
    setBusy(true);
    setError(null);
    setSaved(false);
    formData.set("brandName", name.trim() || SYSTEM_BRAND_NAME);
    formData.set("logoUrl", url);
    formData.set("logoDarkUrl", darkUrl);
    formData.set("faviconUrl", icon);
    formData.set("accentColor", color);
    formData.set("pwaIconManaged", "1");
    formData.set("appleIconUrl", appleIcon);
    formData.set("pwaIcon192Url", icon192);
    formData.set("pwaIcon512Url", icon512);
    formData.set("pwaIconMaskableUrl", iconMaskable);
    formData.set("pwaIconBgColor", iconBg);
    formData.set("pwaSplashEnabled", splashEnabled ? "1" : "0");
    formData.set("pwaSplashTheme", splashTheme);
    formData.set("pwaSplashTagline", splashTagline.trim().slice(0, 60));
    await savePlatformBrand(formData);
    setBusy(false);
    setSaved(true);
    router.refresh();
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="font-display text-3xl">Aparência</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Nome do sistema, logos, favicon, ícone do aplicativo instalado no celular, cor e landing da home oficial. A identidade de cada salão continua nas configurações da empresa.
        </p>
      </div>

      <Card>
        <form
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave(new FormData(event.currentTarget));
          }}
        >
          <Field label="Nome do sistema">
            <div className="flex flex-wrap items-center gap-3">
              <Input
                name="brandName"
                value={name}
                maxLength={60}
                onChange={(event) => {
                  setSaved(false);
                  setName(event.target.value);
                }}
                placeholder={SYSTEM_BRAND_NAME}
                className="max-w-sm"
                required
              />
              {name.trim() !== SYSTEM_BRAND_NAME ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 px-3 text-xs"
                  onClick={() => {
                    setSaved(false);
                    setName(SYSTEM_BRAND_NAME);
                  }}
                >
                  Restaurar {SYSTEM_BRAND_NAME}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-ink-soft">
              Usado em todas as menções da marca: login, cadastro, aba do navegador, app instalado, suporte, assistente IA, apresentações e configurações.
            </p>
          </Field>

          <Field label="Logo para fundo claro">
            <input type="hidden" name="logoUrl" value={url} />
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center rounded-lg bg-white px-3 py-3 ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {url ? <img src={url} alt="" className="h-16 w-auto max-w-[18rem] object-contain" /> : <ImageIcon size={22} className="text-slate-400" />}
              </div>
              <div className="space-y-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void readBrandLogo(file)
                      .then((next) => {
                        setError(null);
                        setUrl(next);
                      })
                      .catch((err: Error) => setError(err.message));
                  }}
                />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="h-8 px-3 text-xs" onClick={() => fileRef.current?.click()}>
                    {url && url !== SYSTEM_LOGO ? "Trocar" : "Enviar"}
                  </Button>
                  {url && url !== SYSTEM_LOGO ? (
                    <Button type="button" variant="ghost" className="h-8 px-3 text-xs" onClick={() => setUrl(SYSTEM_LOGO)}>
                      Padrão
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-ink-soft">Home, cadastro e telas claras. PNG transparente.</p>
              </div>
            </div>
          </Field>

          <Field label="Logo para fundo escuro">
            <input type="hidden" name="logoDarkUrl" value={darkUrl} />
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center rounded-lg bg-slate-950 px-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {darkUrl ? <img src={darkUrl} alt="" className="h-16 w-auto max-w-[18rem] object-contain" /> : <ImageIcon size={22} className="text-slate-400" />}
              </div>
              <div className="space-y-2">
                <input
                  ref={darkRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void readBrandLogo(file)
                      .then((next) => {
                        setError(null);
                        setDarkUrl(next);
                      })
                      .catch((err: Error) => setError(err.message));
                  }}
                />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="h-8 px-3 text-xs" onClick={() => darkRef.current?.click()}>
                    {darkUrl && darkUrl !== SYSTEM_LOGO_DARK ? "Trocar" : "Enviar"}
                  </Button>
                  {darkUrl && darkUrl !== SYSTEM_LOGO_DARK ? (
                    <Button type="button" variant="ghost" className="h-8 px-3 text-xs" onClick={() => setDarkUrl(SYSTEM_LOGO_DARK)}>
                      Padrão
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-ink-soft">Login e menu. PNG claro ou branco, fundo transparente.</p>
              </div>
            </div>
          </Field>

          <Field label="Favicon (aba do navegador)">
            <input type="hidden" name="faviconUrl" value={icon} />
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white ring-1 ring-line">
                {icon ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={icon} alt="" className="h-10 w-10 object-contain" />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={SYSTEM_FAVICON} alt="" className="h-10 w-10 object-contain opacity-60" />
                )}
              </div>
              <div className="space-y-2">
                <input
                  ref={iconRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/*"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    void readBrandLogo(file)
                      .then((next) => {
                        setError(null);
                        setIcon(next);
                      })
                      .catch((err: Error) => setError(err.message));
                  }}
                />
                <div className="flex gap-2">
                  <Button type="button" variant="outline" className="h-8 px-3 text-xs" onClick={() => iconRef.current?.click()}>
                    {icon ? "Trocar" : "Enviar favicon"}
                  </Button>
                  {icon ? (
                    <Button type="button" variant="ghost" className="h-8 px-3 text-xs" onClick={() => setIcon("")}>
                      Padrão
                    </Button>
                  ) : null}
                </div>
                <p className="text-xs text-ink-soft">Ícone da aba do navegador. PNG quadrado, de preferência 192×192 ou 512×512.</p>
              </div>
            </div>
          </Field>

          <div className="space-y-4 rounded-xl border border-line bg-sand/40 p-4">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-wine ring-1 ring-line">
                <Smartphone size={16} />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-ink">Ícone do aplicativo instalado no celular (Android e iOS)</h2>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Gera automaticamente os tamanhos oficiais (180×180 iPhone, 192×192, 512×512 e adaptativo com margem segura para Android) para o ícone da tela inicial nunca ficar cortado nem antigo.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[14px] bg-white shadow-sm ring-1 ring-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewStandardIcon} alt="Prévia iPhone" className="h-full w-full object-cover" />
                  </div>
                  <span className="text-[11px] font-medium text-ink-soft">iPhone · {shortAppName}</span>
                </div>
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={previewMaskableIcon} alt="Prévia Android" className="h-full w-full object-cover" />
                  </div>
                  <span className="text-[11px] font-medium text-ink-soft">Android · {shortAppName}</span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <input
                  ref={appIconRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file) return;
                    void applyAppIconSource(file);
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 px-3 text-xs"
                    disabled={iconBusy}
                    onClick={() => appIconRef.current?.click()}
                  >
                    {iconBusy ? "Gerando..." : hasCustomAppIcon ? "Trocar ícone do app" : "Enviar ícone do app"}
                  </Button>
                  {icon ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8 px-3 text-xs"
                      disabled={iconBusy}
                      onClick={() => void applyAppIconSource(icon)}
                    >
                      Usar o favicon
                    </Button>
                  ) : null}
                  {hasCustomAppIcon ? (
                    <Button type="button" variant="ghost" className="h-8 px-3 text-xs" onClick={resetAppIcon}>
                      Restaurar padrão
                    </Button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-ink-soft">Fundo do ícone:</span>
                  <input
                    type="color"
                    value={iconBg}
                    onChange={(event) => void updateAppIconBackground(event.target.value)}
                    className="h-7 w-9 cursor-pointer rounded border border-line bg-paper p-0.5"
                    aria-label="Cor de fundo do ícone do aplicativo"
                  />
                  {[
                    { label: "Branco", hex: "#ffffff" },
                    { label: "Escuro", hex: "#0f172a" },
                    { label: "Cor da marca", hex: color },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => void updateAppIconBackground(preset.hex)}
                      className="rounded-md border border-line bg-white px-2 py-1 text-[11px] font-medium text-ink-soft hover:border-wine hover:text-ink"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-ink-soft">
              Dica: depois de salvar, quem já tinha o aplicativo instalado no celular só precisa remover o atalho antigo da tela inicial e instalar novamente para o Android/iPhone atualizar o ícone.
            </p>

            <div className="space-y-3 border-t border-line pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={splashEnabled}
                    onChange={(event) => {
                      setSplashEnabled(event.target.checked);
                      setSaved(false);
                    }}
                    className="h-4 w-4 rounded border-line accent-wine"
                  />
                  Tela de abertura animada (Splash Screen) ao iniciar o app
                </label>
                <Button
                  type="button"
                  variant="outline"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setPreviewSplash(true)}
                >
                  <Play size={12} /> Pré-visualizar abertura
                </Button>
              </div>

              {splashEnabled ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-ink-soft">Tema da abertura</span>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { id: "dark", label: "Escuro" },
                          { id: "light", label: "Claro" },
                          { id: "brand", label: "Cor da marca" },
                        ] as const
                      ).map((option) => {
                        const active = splashTheme === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => {
                              setSplashTheme(option.id);
                              setSaved(false);
                            }}
                            className={
                              active
                                ? "rounded-lg border border-wine bg-white px-2.5 py-1.5 text-xs font-semibold text-wine shadow-2xs"
                                : "rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-ink-soft hover:border-wine/50 hover:text-ink"
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-ink-soft" htmlFor="pwaSplashTagline">
                      Subtítulo curto (opcional)
                    </label>
                    <Input
                      id="pwaSplashTagline"
                      value={splashTagline}
                      maxLength={60}
                      onChange={(event) => {
                        setSplashTagline(event.target.value);
                        setSaved(false);
                      }}
                      placeholder="Ex: Gestão inteligente para salões"
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <Field label="Cor primária">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-paper p-1"
                aria-label="Cor primária"
              />
              <Input
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="max-w-40 font-mono uppercase"
              />
              <Button type="button" variant="ghost" className="h-8 px-3 text-xs" onClick={() => setColor(SYSTEM_PRIMARY)}>
                Restaurar #FF0447
              </Button>
            </div>
            <p className="text-xs text-ink-soft">Botões, links, item ativo do menu e destaques do layout.</p>
          </Field>

          <div className="rounded-xl border border-line bg-sand/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Prévia</p>
              <span className="text-xs font-medium text-ink">{name.trim() || SYSTEM_BRAND_NAME}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center bg-white px-3 py-3 ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {url ? <img src={url} alt="" className="h-12 w-auto max-w-[12rem] object-contain" /> : null}
              </div>
              <div className="flex items-center bg-slate-950 px-3 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {darkUrl ? <img src={darkUrl} alt="" className="h-12 w-auto max-w-[12rem] object-contain" /> : null}
              </div>
              <span className="inline-flex rounded-lg px-4 py-2 text-sm font-medium text-white" style={{ background: color }}>
                Botão primário
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon || SYSTEM_FAVICON} alt="" className="h-6 w-6 object-contain" />
              </span>
              <span className="text-sm font-medium" style={{ color }}>
                Link de exemplo
              </span>
            </div>
          </div>

          {error ? <p className="text-sm text-warn">{error}</p> : null}
          {saved ? <p className="text-sm text-emerald-700">Aparência e ícone do aplicativo atualizados em todo o sistema.</p> : null}
          <Button type="submit" disabled={busy || iconBusy}>
            {busy ? "Salvando..." : "Salvar aparência"}
          </Button>
        </form>
      </Card>

      {previewSplash ? (
        <PwaSplashScreen
          enabled
          preview
          theme={splashTheme}
          brandName={name.trim() || SYSTEM_BRAND_NAME}
          tagline={splashTagline.trim()}
          iconUrl={previewStandardIcon}
          primaryColor={color}
          onFinish={() => setPreviewSplash(false)}
        />
      ) : null}
    </div>
  );
}
