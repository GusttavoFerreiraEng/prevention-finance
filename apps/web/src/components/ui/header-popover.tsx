"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

type Props = {
  label: string;
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  variant: "period" | "user";
};

// Popovers não modais na top layer: sem recorte pelos cards ou pelas animações do header.
export function HeaderPopover({ label, trigger, children, variant }: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({
    visibility: "hidden",
  });
  function place() {
    if (!button.current || !panel.current) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0,
      top = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? window.innerWidth,
      height = viewport?.height ?? window.innerHeight;
    const margin = 12,
      gap = 10;
    const desired = Math.min(
      variant === "period" ? 300 : 240,
      width - margin * 2,
    );
    const rect = button.current.getBoundingClientRect();
    const popupHeight = Math.min(
      panel.current.scrollHeight,
      height - margin * 2,
    );
    const below = rect.bottom + gap;
    const y =
      below + popupHeight <= top + height - margin
        ? below
        : Math.max(top + margin, rect.top - gap - popupHeight);
    setPosition({
      visibility: "visible",
      width: desired,
      left: Math.max(
        left + margin,
        Math.min(rect.right - desired, left + width - desired - margin),
      ),
      top: y,
      maxHeight: height - margin * 2,
    });
  }
  useEffect(() => {
    if (!open) return;
    place();
    const reposition = () => place();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    const observer = new ResizeObserver(reposition);
    if (panel.current) observer.observe(panel.current);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
    };
  }, [open]);
  return (
    <div className={variant === "period" ? "period-picker" : "user-menu"}>
      <button
        ref={button}
        type="button"
        className="header-menu-trigger"
        popoverTarget={id}
        aria-label={label}
        aria-expanded={open}
      >
        {trigger}
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role={variant === "period" ? "dialog" : "group"}
        aria-label={
          variant === "period" ? "Escolha o período" : "Opções da conta"
        }
        className={`popover header-popover ${variant === "period" ? "period-popover" : ""}`}
        style={position}
        onToggle={(event) => {
          const shown = event.currentTarget.matches(":popover-open");
          setOpen(shown);
          if (shown) {
            place();
            requestAnimationFrame(() =>
              panel.current
                ?.querySelector<HTMLElement>("input, a, button")
                ?.focus({ preventScroll: true }),
            );
          } else
            setPosition((previous) => ({ ...previous, visibility: "hidden" }));
        }}
      >
        {children(() => panel.current?.hidePopover())}
      </div>
    </div>
  );
}
