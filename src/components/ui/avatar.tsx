import { cn } from "@/lib/cn";
import type { Reader } from "@/lib/domain/types";

type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizeClasses: Record<AvatarSize, string> = {
  sm: "size-7 text-[11px]",
  md: "size-[34px] text-xs",
  lg: "size-9 text-[13px]",
  xl: "size-20 text-2xl",
};

interface AvatarProps {
  reader: Reader;
  size?: AvatarSize;
  /** Clases de color de fondo/texto según la superficie donde se muestra. */
  toneClassName: string;
}

/** Avatar decorativo: el nombre del lector siempre aparece como texto al lado. */
export function Avatar({ reader, size = "md", toneClassName }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex flex-none items-center justify-center rounded-full font-semibold",
        sizeClasses[size],
        toneClassName,
      )}
    >
      {reader.initials}
    </span>
  );
}
