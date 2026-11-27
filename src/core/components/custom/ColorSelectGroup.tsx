"use client";

import { cn } from "@/core/utils/helpers";

export type GradientDirection = "to left" | "to right" | "to bottom" | "to top";

export interface ColorSelectOption {
  id: number | string;
  name: string;
  slug: string;
  value: string | readonly string[];
  needsBorder?: boolean;
}

export interface ColorSelectGroupProps {
  options: ColorSelectOption[];
  selected: string[];
  onToggle: (slug: string) => void;
  direction?: GradientDirection;
  ariaLabel?: string;
  className?: string;
}

function buildBackgroundValue(
  value: string | readonly string[],
  direction: GradientDirection,
): string {
  if (typeof value === "string") {
    return value;
  }

  if (value.length === 0) {
    return "transparent";
  }

  if (value.length === 1) {
    return value[0];
  }

  const step = 100 / value.length;
  const stops = value.flatMap((color, index) => {
    const start = `${Number((index * step).toFixed(4))}%`;
    const end = `${Number(((index + 1) * step).toFixed(4))}%`;
    return [`${color} ${start}`, `${color} ${end}`];
  });

  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}

export function ColorSelectGroup({
  options,
  selected,
  onToggle,
  direction = "to left",
  ariaLabel = "انتخاب رنگ",
  className,
}: ColorSelectGroupProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("flex flex-row flex-wrap gap-x-2.5 gap-y-3", className)}
    >
      {options.map((c) => {
        const isSelected = selected.includes(c.slug);
        const background = buildBackgroundValue(c.value, direction);

        return (
          <div className="flex flex-col items-center" key={c.id}>
            {/* ── پرنت: مسئول بوردر و انتخاب ── */}
            <button
              type="button"
              onClick={() => onToggle(c.slug)}
              aria-label={c.name}
              aria-pressed={isSelected}
              title={c.name}
              className={cn(
                "cursor-pointer rounded-lg transition-[border-color,transform] duration-150",
                "hover:scale-102",
                isSelected
                  ? "border-primary/90 border-2 p-0.5"
                  : "border-primary/50 border p-[3px]",
              )}
            >
              {/* ── المنت رنگ داخلی ── */}
              <span
                aria-hidden="true"
                className={cn(
                  "block size-11 rounded-md",
                  c.needsBorder && "ring-1 ring-black/15 ring-inset",
                )}
                style={{ background }}
              />
            </button>

            <span className="text-2xs text-muted-foreground mt-0.5">
              {c.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
