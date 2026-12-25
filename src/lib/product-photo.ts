export const PRODUCT_PHOTO_MAX_CHARS = 400_000;
export const BRAND_LOGO_MAX_CHARS = 700_000;

export function compressImageDataUrl(
  rawDataUrl: string,
  maxDim = 900,
  maxChars = PRODUCT_PHOTO_MAX_CHARS,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error("Arquivo de imagem inválido."));
    image.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Não foi possível tratar a foto."));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      let quality = 0.86;
      let url = canvas.toDataURL("image/jpeg", quality);
      while (url.length > maxChars && quality > 0.42) {
        quality -= 0.08;
        url = canvas.toDataURL("image/jpeg", quality);
      }
      if (url.length > maxChars) {
        reject(new Error("Imagem muito grande. Use uma foto menor."));
        return;
      }
      resolve(url);
    };
    image.src = rawDataUrl;
  });
}

export function readProductPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a foto."));
    reader.onload = () => {
      void compressImageDataUrl(String(reader.result ?? ""))
        .then(resolve)
        .catch(reject);
    };
    reader.readAsDataURL(file);
  });
}

export function readBrandLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o logo."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Arquivo de imagem inválido."));
      image.onload = () => {
        const max = 1200;
        const scale = Math.min(1, max / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Não foi possível tratar o logo."));
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const png = file.type.includes("png") || file.type.includes("webp");
        let quality = 0.9;
        let url = png ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
        while (!png && url.length > BRAND_LOGO_MAX_CHARS && quality > 0.42) {
          quality -= 0.08;
          url = canvas.toDataURL("image/jpeg", quality);
        }
        if (url.length > BRAND_LOGO_MAX_CHARS) {
          reject(new Error("Logo muito grande. Use uma imagem menor."));
          return;
        }
        resolve(url);
      };
      image.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  });
}

export type PwaIconPack = {
  appleIcon180: string;
  icon192: string;
  icon512: string;
  maskable512: string;
};

function renderSquarePngIcon(
  image: HTMLImageElement,
  size: number,
  bgColor: string,
  paddingRatio: number,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Não foi possível gerar o ícone do aplicativo.");
  }
  ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(bgColor) ? bgColor : "#ffffff";
  ctx.fillRect(0, 0, size, size);

  const safeBox = size * (1 - paddingRatio * 2);
  const scale = Math.min(safeBox / Math.max(1, image.width), safeBox / Math.max(1, image.height));
  const drawW = Math.max(1, Math.round(image.width * scale));
  const drawH = Math.max(1, Math.round(image.height * scale));
  const offsetX = Math.round((size - drawW) / 2);
  const offsetY = Math.round((size - drawH) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, offsetX, offsetY, drawW, drawH);
  return canvas.toDataURL("image/png");
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
    img.onload = () => resolve(img);
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  });
}

/**
 * Generates exact PNG icons for iOS (180x180), standard PWA (192x192 & 512x512),
 * and Android adaptive/maskable (512x512 with 14% safe-zone padding on all sides).
 */
export async function generatePwaIconPack(
  source: File | string,
  bgColor = "#ffffff",
): Promise<PwaIconPack> {
  const src = typeof source === "string" ? source : await readFileAsDataUrl(source);
  const image = await loadHtmlImage(src);
  const appleIcon180 = renderSquarePngIcon(image, 180, bgColor, 0.06);
  const icon192 = renderSquarePngIcon(image, 192, bgColor, 0.06);
  const icon512 = renderSquarePngIcon(image, 512, bgColor, 0.06);
  const maskable512 = renderSquarePngIcon(image, 512, bgColor, 0.14);
  if (icon512.length > 900_000 || maskable512.length > 900_000) {
    throw new Error("Ícone muito pesado. Use uma imagem PNG/JPG mais leve.");
  }
  return { appleIcon180, icon192, icon512, maskable512 };
}

