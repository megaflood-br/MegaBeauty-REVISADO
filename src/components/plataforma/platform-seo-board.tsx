"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Code2, Globe, Image as ImageIcon, Plus, Search, Share2, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { savePlatformSeo } from "@/app/actions/platform-brand";
import { generatePwaIconPack, readBrandLogo } from "@/lib/product-photo";
import type {
  PlatformCustomMetaTag,
  PlatformEmbedScript,
  PlatformSeoConfig,
} from "@/lib/platform-seo";
import { cn } from "@/lib/utils";

export function PlatformSeoBoard({
  initial,
  brandName,
}: {
  initial: PlatformSeoConfig;
  brandName: string;
}) {
  const router = useRouter();
  const ogInputRef = useRef<HTMLInputElement>(null);
  const appleInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [keywords, setKeywords] = useState(initial.keywords);
  const [canonicalUrl, setCanonicalUrl] = useState(initial.canonicalUrl);
  const [siteName, setSiteName] = useState(initial.siteName);
  const [robotsIndex, setRobotsIndex] = useState(initial.robotsIndex);
  const [ogImageUrl, setOgImageUrl] = useState(initial.ogImageUrl);
  const [appleIconUrl, setAppleIconUrl] = useState(initial.appleIconUrl);
  const [pwaIcon192Url, setPwaIcon192Url] = useState(initial.pwaIcon192Url);
  const [pwaIcon512Url, setPwaIcon512Url] = useState(initial.pwaIcon512Url);
  const [pwaIconMaskableUrl, setPwaIconMaskableUrl] = useState(initial.pwaIconMaskableUrl);
  const [pwaIconBgColor] = useState(initial.pwaIconBgColor || "#ffffff");
  const [twitterHandle, setTwitterHandle] = useState(initial.twitterHandle);
  const [twitterCard, setTwitterCard] = useState<"summary_large_image" | "summary">(initial.twitterCard);
  const [googleVerification, setGoogleVerification] = useState(initial.googleVerification);
  const [metaVerification, setMetaVerification] = useState(initial.metaVerification);
  const [gtmId, setGtmId] = useState(initial.gtmId);
  const [ga4Id, setGa4Id] = useState(initial.ga4Id);
  const [metaPixelId, setMetaPixelId] = useState(initial.metaPixelId);
  const [clarityId, setClarityId] = useState(initial.clarityId);
  const [jsonLdEnabled, setJsonLdEnabled] = useState(initial.jsonLdEnabled);
  const [jsonLdOrgName, setJsonLdOrgName] = useState(initial.jsonLdOrgName);
  const [customMetaTags, setCustomMetaTags] = useState<PlatformCustomMetaTag[]>(initial.customMetaTags);
  const [embedScripts, setEmbedScripts] = useState<PlatformEmbedScript[]>(initial.embedScripts);

  const [newMetaKind, setNewMetaKind] = useState<"name" | "property">("name");
  const [newMetaKey, setNewMetaKey] = useState("");
  const [newMetaContent, setNewMetaContent] = useState("");

  const [newScriptLabel, setNewScriptLabel] = useState("");
  const [newScriptSrc, setNewScriptSrc] = useState("");
  const [newScriptPlacement, setNewScriptPlacement] = useState<"head" | "body">("body");

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  async function onPickImage(file: File | undefined, target: "og" | "apple") {
    if (!file) return;
    setError(null);
    try {
      if (target === "og") {
        const dataUrl = await readBrandLogo(file);
        setOgImageUrl(dataUrl);
      } else {
        const pack = await generatePwaIconPack(file, pwaIconBgColor);
        setAppleIconUrl(pack.appleIcon180);
        setPwaIcon192Url(pack.icon192);
        setPwaIcon512Url(pack.icon512);
        setPwaIconMaskableUrl(pack.maskable512);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a imagem.");
    }
  }

  function addCustomMeta() {
    const key = newMetaKey.trim();
    const content = newMetaContent.trim();
    if (!key || !content) {
      setError("Preencha o atributo (chave) e o conteúdo da meta tag.");
      return;
    }
    if (!/^[a-zA-Z0-9:._-]{2,64}$/.test(key)) {
      setError("Chave da meta tag inválida. Use letras, números, ponto, hífen ou dois-pontos.");
      return;
    }
    setError(null);
    setCustomMetaTags((prev) => [
      ...prev.filter((item) => !(item.kind === newMetaKind && item.key.toLowerCase() === key.toLowerCase())),
      { kind: newMetaKind, key, content },
    ]);
    setNewMetaKey("");
    setNewMetaContent("");
  }

  function addEmbedScript() {
    const src = newScriptSrc.trim();
    if (!src.toLowerCase().startsWith("https://")) {
      setError("A URL do script incorporado deve começar com https://");
      return;
    }
    setError(null);
    setEmbedScripts((prev) => [
      ...prev.filter((item) => item.src !== src),
      {
        label: newScriptLabel.trim() || "Script externo",
        src,
        placement: newScriptPlacement,
      },
    ]);
    setNewScriptLabel("");
    setNewScriptSrc("");
  }

  function save() {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const form = new FormData();
      form.set("title", title);
      form.set("description", description);
      form.set("keywords", keywords);
      form.set("canonicalUrl", canonicalUrl);
      form.set("siteName", siteName);
      form.set("robotsIndex", robotsIndex ? "1" : "0");
      form.set("ogImageUrl", ogImageUrl);
      form.set("appleIconUrl", appleIconUrl);
      form.set("pwaIcon192Url", pwaIcon192Url);
      form.set("pwaIcon512Url", pwaIcon512Url);
      form.set("pwaIconMaskableUrl", pwaIconMaskableUrl);
      form.set("pwaIconBgColor", pwaIconBgColor);
      form.set("twitterHandle", twitterHandle);
      form.set("twitterCard", twitterCard);
      form.set("googleVerification", googleVerification);
      form.set("metaVerification", metaVerification);
      form.set("gtmId", gtmId);
      form.set("ga4Id", ga4Id);
      form.set("metaPixelId", metaPixelId);
      form.set("clarityId", clarityId);
      form.set("jsonLdEnabled", jsonLdEnabled ? "1" : "0");
      form.set("jsonLdOrgName", jsonLdOrgName);
      form.set("customMetaTagsJson", JSON.stringify(customMetaTags));
      form.set("embedScriptsJson", JSON.stringify(embedScripts));

      const result = await savePlatformSeo(form);
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  const previewHost = (() => {
    try {
      return canonicalUrl ? new URL(canonicalUrl).hostname : "seusistema.com.br";
    } catch {
      return "seusistema.com.br";
    }
  })();

  return (
    <div id="seo" className="space-y-4">
      <div>
        <h2 className="font-display text-2xl">SEO, Tags, Ícones e Incorporações</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Configure título, descrição, prévia social (WhatsApp/Google/X), ícone Apple/PWA, pixels de rastreamento, verificação de domínio e scripts externos.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* 1. SEO Básico & Indexação */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Search size={18} className="text-wine" />
              <h3 className="font-display text-lg">SEO e Buscadores</h3>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Título da página (Meta Title)">
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder={`${brandName} — CRM e agenda para salões de beleza`}
                />
                <span className="mt-1 block text-[11px] text-ink-soft">{title.length}/60 caracteres ideais para Google</span>
              </Field>
              <Field label="Nome do site (og:site_name)">
                <Input
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  maxLength={80}
                  placeholder={brandName}
                />
              </Field>
            </div>

            <Field label="Meta descrição (Meta Description)">
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={320}
                placeholder="Descreva seu sistema em até 160 caracteres..."
              />
              <span className="mt-1 block text-[11px] text-ink-soft">{description.length}/160 caracteres ideais</span>
            </Field>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Palavras-chave (separadas por vírgula)">
                <Input
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  maxLength={400}
                  placeholder="sistema para salão, agenda online, comanda..."
                />
              </Field>
              <Field label="URL canônica principal (HTTPS)">
                <Input
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder="https://app.suamarca.com.br"
                />
              </Field>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
                <span>
                  <span className="block font-medium">Permitir indexação (Google / Bing)</span>
                  <span className="block text-xs text-ink-soft">Desative apenas em ambientes de teste privados.</span>
                </span>
                <input
                  type="checkbox"
                  checked={robotsIndex}
                  onChange={(e) => setRobotsIndex(e.target.checked)}
                  className="h-4 w-4 accent-wine"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-sand/40 px-3.5 py-2.5 text-sm">
                <span>
                  <span className="block font-medium">Dados estruturados (Schema.org JSON-LD)</span>
                  <span className="block text-xs text-ink-soft">Melhora a leitura da marca e aplicativo pelos buscadores.</span>
                </span>
                <input
                  type="checkbox"
                  checked={jsonLdEnabled}
                  onChange={(e) => setJsonLdEnabled(e.target.checked)}
                  className="h-4 w-4 accent-wine"
                />
              </label>
            </div>

            {jsonLdEnabled ? (
              <Field label="Nome da organização no Schema.org">
                <Input
                  value={jsonLdOrgName}
                  onChange={(e) => setJsonLdOrgName(e.target.value)}
                  maxLength={100}
                  placeholder={brandName}
                />
              </Field>
            ) : null}
          </Card>

          {/* 2. Redes Sociais & Ícones */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Share2 size={18} className="text-wine" />
              <h3 className="font-display text-lg">Social Cards (OpenGraph) e Ícone Apple / PWA</h3>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-line bg-sand/30 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Imagem de compartilhamento (1200×630)</p>
                <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                  {ogImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={ogImageUrl} alt="Prévia OpenGraph" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center text-xs text-ink-soft">
                      <ImageIcon size={22} />
                      <span className="mt-1">Sem imagem OG</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => ogInputRef.current?.click()}>
                    <Upload size={14} /> Enviar imagem OG
                  </Button>
                  {ogImageUrl ? (
                    <Button type="button" variant="ghost" onClick={() => setOgImageUrl("")}>
                      Remover
                    </Button>
                  ) : null}
                </div>
                <input
                  ref={ogInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void onPickImage(e.target.files?.[0], "og");
                    e.target.value = "";
                  }}
                />
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-sand/30 p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Ícone Apple Touch & App (180×180 / 512×512)</p>
                <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                  {appleIconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={appleIconUrl} alt="Ícone Apple/PWA" className="h-20 w-20 rounded-2xl object-cover shadow-sm" />
                  ) : (
                    <div className="flex flex-col items-center text-xs text-ink-soft">
                      <Globe size={22} />
                      <span className="mt-1">Usa o favicon / ícone padrão</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" onClick={() => appleInputRef.current?.click()}>
                    <Upload size={14} /> Enviar ícone App
                  </Button>
                  {appleIconUrl ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setAppleIconUrl("");
                        setPwaIcon192Url("");
                        setPwaIcon512Url("");
                        setPwaIconMaskableUrl("");
                      }}
                    >
                      Usar padrão
                    </Button>
                  ) : null}
                </div>
                <input
                  ref={appleInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    void onPickImage(e.target.files?.[0], "apple");
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Perfil no X / Twitter (opcional)">
                <Input
                  value={twitterHandle}
                  onChange={(e) => setTwitterHandle(e.target.value)}
                  placeholder="@suamarca"
                />
              </Field>
              <Field label="Estilo do card no X / Twitter">
                <Select
                  value={twitterCard}
                  onChange={(e) => setTwitterCard(e.target.value === "summary" ? "summary" : "summary_large_image")}
                >
                  <option value="summary_large_image">Imagem grande (recomendado)</option>
                  <option value="summary">Miniatura compacta</option>
                </Select>
              </Field>
            </div>
          </Card>

          {/* 3. Tags de Rastreamento & Verificações */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-wine" />
              <h3 className="font-display text-lg">Tags de Rastreamento e Verificação de Domínio</h3>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Google Tag Manager (GTM)">
                <Input
                  value={gtmId}
                  onChange={(e) => setGtmId(e.target.value)}
                  placeholder="GTM-XXXXXXX"
                />
              </Field>
              <Field label="Google Analytics 4 (GA4)">
                <Input
                  value={ga4Id}
                  onChange={(e) => setGa4Id(e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                />
              </Field>
              <Field label="Meta / Facebook Pixel ID">
                <Input
                  value={metaPixelId}
                  onChange={(e) => setMetaPixelId(e.target.value)}
                  placeholder="123456789012345"
                />
              </Field>
              <Field label="Microsoft Clarity ID">
                <Input
                  value={clarityId}
                  onChange={(e) => setClarityId(e.target.value)}
                  placeholder="abc123def4"
                />
              </Field>
              <Field label="Google Search Console (google-site-verification)">
                <Input
                  value={googleVerification}
                  onChange={(e) => setGoogleVerification(e.target.value)}
                  placeholder="Código de verificação do Google"
                />
              </Field>
              <Field label="Meta Domain Verification (facebook-domain-verification)">
                <Input
                  value={metaVerification}
                  onChange={(e) => setMetaVerification(e.target.value)}
                  placeholder="Código de verificação de domínio da Meta"
                />
              </Field>
            </div>
          </Card>

          {/* 4. Meta Tags Personalizadas & Incorporações */}
          <Card className="space-y-4">
            <div className="flex items-center gap-2">
              <Code2 size={18} className="text-wine" />
              <h3 className="font-display text-lg">Meta Tags Personalizadas e Incorporações</h3>
            </div>

            {/* Custom meta tags */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                Meta tags extras no &lt;head&gt;
              </p>
              {customMetaTags.length ? (
                <div className="space-y-1.5">
                  {customMetaTags.map((tag, idx) => (
                    <div
                      key={`${tag.kind}-${tag.key}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-sand/30 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 font-mono text-ink">
                        &lt;meta {tag.kind}=&quot;{tag.key}&quot; content=&quot;{tag.content}&quot; /&gt;
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomMetaTags((prev) => prev.filter((_, i) => i !== idx))}
                        className="shrink-0 rounded-lg p-1 text-ink-soft hover:bg-white hover:text-red-600"
                        aria-label="Remover meta tag"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft">Nenhuma meta tag extra adicionada.</p>
              )}

              <div className="grid gap-2 sm:grid-cols-[120px_1fr_1fr_auto]">
                <Select
                  value={newMetaKind}
                  onChange={(e) => setNewMetaKind(e.target.value === "property" ? "property" : "name")}
                >
                  <option value="name">name</option>
                  <option value="property">property</option>
                </Select>
                <Input
                  value={newMetaKey}
                  onChange={(e) => setNewMetaKey(e.target.value)}
                  placeholder="ex.: p:domain_verify"
                />
                <Input
                  value={newMetaContent}
                  onChange={(e) => setNewMetaContent(e.target.value)}
                  placeholder="Valor do atributo content"
                />
                <Button type="button" variant="outline" onClick={addCustomMeta}>
                  <Plus size={14} /> Adicionar
                </Button>
              </div>
            </div>

            <div className="border-t border-line pt-4 space-y-2.5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  Incorporações externas (Widgets, Chat, RD Station, Hotjar — somente HTTPS)
                </p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  Informe a URL HTTPS oficial do script do serviço que deseja incorporar.
                </p>
              </div>

              {embedScripts.length ? (
                <div className="space-y-1.5">
                  {embedScripts.map((script, idx) => (
                    <div
                      key={`${script.src}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-line bg-sand/30 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-ink">{script.label}</span>{" "}
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium uppercase text-ink-soft">
                          {script.placement}
                        </span>
                        <p className="truncate font-mono text-[11px] text-ink-soft">{script.src}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEmbedScripts((prev) => prev.filter((_, i) => i !== idx))}
                        className="shrink-0 rounded-lg p-1 text-ink-soft hover:bg-white hover:text-red-600"
                        aria-label="Remover incorporação"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-ink-soft">Nenhuma incorporação externa configurada.</p>
              )}

              <div className="grid gap-2 sm:grid-cols-[150px_1fr_115px_auto]">
                <Input
                  value={newScriptLabel}
                  onChange={(e) => setNewScriptLabel(e.target.value)}
                  placeholder="Nome (ex.: Crisp Chat)"
                />
                <Input
                  value={newScriptSrc}
                  onChange={(e) => setNewScriptSrc(e.target.value)}
                  placeholder="https://cdn.exemplo.com/widget.js"
                />
                <Select
                  value={newScriptPlacement}
                  onChange={(e) => setNewScriptPlacement(e.target.value === "head" ? "head" : "body")}
                >
                  <option value="body">Final do site</option>
                  <option value="head">Cabeçalho</option>
                </Select>
                <Button type="button" variant="outline" onClick={addEmbedScript}>
                  <Plus size={14} /> Adicionar
                </Button>
              </div>
            </div>

            {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
            {saved ? <p className="text-sm font-medium text-emerald-700">Configurações de SEO, tags e incorporações salvas.</p> : null}

            <div className="flex justify-end">
              <Button type="button" disabled={pending} onClick={save}>
                {pending ? "Salvando..." : "Salvar SEO e incorporações"}
              </Button>
            </div>
          </Card>
        </div>

        {/* Live Previews Column */}
        <div className="space-y-4">
          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Prévia no Google</p>
            <div className="rounded-xl border border-line bg-white p-3.5">
              <p className="truncate text-xs text-emerald-700">{canonicalUrl || `https://${previewHost}`}</p>
              <p className="mt-0.5 line-clamp-2 text-[15px] font-medium text-blue-700">
                {title || `${brandName} — CRM e agenda para salões`}
              </p>
              <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-ink-soft">
                {description || "Descrição exibida nos resultados de busca."}
              </p>
            </div>
            <p className={cn("text-xs font-medium", robotsIndex ? "text-emerald-700" : "text-amber-700")}>
              {robotsIndex ? "Indexação ativada (index, follow)" : "Indexação bloqueada (noindex, nofollow)"}
            </p>
          </Card>

          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Prévia ao compartilhar link (WhatsApp / Social)</p>
            <div className="overflow-hidden rounded-xl border border-line bg-white">
              {ogImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ogImageUrl} alt="" className="h-36 w-full object-cover" />
              ) : (
                <div className="flex h-28 items-center justify-center bg-sand/60 text-xs text-ink-soft">
                  Envie uma imagem OG 1200×630
                </div>
              )}
              <div className="space-y-1 p-3">
                <p className="text-[11px] uppercase tracking-wide text-ink-soft">{siteName || brandName}</p>
                <p className="line-clamp-2 text-sm font-semibold text-ink">{title || brandName}</p>
                <p className="line-clamp-2 text-xs text-ink-soft">{description}</p>
              </div>
            </div>
          </Card>

          <Card className="space-y-2 text-xs text-ink-soft">
            <p className="font-semibold text-ink">Tags ativas</p>
            <ul className="space-y-1">
              <li>GTM: <strong className="text-ink">{gtmId || "não configurado"}</strong></li>
              <li>GA4: <strong className="text-ink">{ga4Id || "não configurado"}</strong></li>
              <li>Meta Pixel: <strong className="text-ink">{metaPixelId || "não configurado"}</strong></li>
              <li>Clarity: <strong className="text-ink">{clarityId || "não configurado"}</strong></li>
              <li>Schema.org JSON-LD: <strong className="text-ink">{jsonLdEnabled ? "ativo" : "desativado"}</strong></li>
              <li>Meta tags extras: <strong className="text-ink">{customMetaTags.length}</strong></li>
              <li>Scripts externos HTTPS: <strong className="text-ink">{embedScripts.length}</strong></li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
