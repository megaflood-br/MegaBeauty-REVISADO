import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductPhoto({
  src,
  alt,
  className,
  iconSize = 36,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconSize?: number;
}) {
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-white", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full max-h-full max-w-full object-contain object-center"
        />
      ) : (
        <Package size={iconSize} className="text-slate-300" aria-hidden />
      )}
    </div>
  );
}
