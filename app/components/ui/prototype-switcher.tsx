// PROTOTYPE — throwaway. A floating bottom bar that switches UI prototype
// variants through the ?variant= URL search param. Never merges to main.
import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PrototypeVariantOption {
  key: string;
  name: string;
}

// Arrow keys inside these would fight the widget that owns them.
const ARROW_KEY_NO_GO =
  "input, textarea, [contenteditable='true'], [role='dialog'], [role='menu'], [role='tablist'], [role='listbox']";

const CONTROLS =
  "inline-flex h-6 items-center justify-center gap-1 rounded-full px-2 text-xs font-medium transition-opacity hover:opacity-100 disabled:opacity-40";

export function PrototypeSwitcher({
  variants,
  current,
  extras,
}: {
  variants: PrototypeVariantOption[];
  current: string;
  // Prototype-specific controls and the state readout, rendered inside the bar.
  extras?: ReactNode;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const index = Math.max(
    0,
    variants.findIndex((v) => v.key === current)
  );
  const option = variants[index];

  function cycle(step: number) {
    const next = variants[(index + step + variants.length) % variants.length];
    if (!next) return;
    const search = new URLSearchParams(searchParams);
    search.set("variant", next.key);
    setSearchParams(search, { replace: true, preventScrollReset: true });
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(ARROW_KEY_NO_GO)) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      cycle(event.key === "ArrowLeft" ? -1 : 1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, variants, searchParams, setSearchParams]);

  if (process.env.NODE_ENV === "production") return null;

  return (
    <div
      role="toolbar"
      aria-label="Prototype variant switcher"
      className="fixed bottom-4 left-1/2 z-[80] -translate-x-1/2 rounded-2xl border border-dashed border-amber-400 bg-neutral-900 px-2 py-1.5 text-neutral-50 shadow-2xl dark:bg-neutral-100 dark:text-neutral-900"
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous variant"
          onClick={() => cycle(-1)}
          className={CONTROLS}
        >
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="min-w-56 text-center font-mono text-xs font-semibold">
          {option.key} · {option.name}
        </span>
        <button
          type="button"
          aria-label="Next variant"
          onClick={() => cycle(1)}
          className={CONTROLS}
        >
          <ChevronRight className="size-3.5" />
        </button>
        {extras && <span className="mx-1 h-4 w-px bg-current opacity-30" />}
        {extras}
      </div>
    </div>
  );
}

export { CONTROLS as PROTOTYPE_CONTROL_CLASS };
