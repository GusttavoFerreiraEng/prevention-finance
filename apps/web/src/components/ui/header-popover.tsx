"use client";

import {
  useEffect,
  useCallback,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

type Props = {
  label: string;
  trigger: ReactNode;
  children: (close: () => void, open: boolean) => ReactNode;
  variant: "period" | "user" | "calendar";
  triggerRef?: RefObject<HTMLButtonElement | null>;
  dialogLabel?: string;
  onOpen?: () => void;
};

// Popovers não modais na top layer: sem recorte pelos cards ou pelas animações do header.
export function HeaderPopover({
  label,
  trigger,
  children,
  variant,
  triggerRef,
  dialogLabel,
  onOpen,
}: Props) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({
    visibility: "hidden",
  });
  const place = useCallback(() => {
    if (!button.current || !panel.current) return;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0,
      top = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? window.innerWidth,
      height = viewport?.height ?? window.innerHeight;
    const margin = 12,
      gap = 10;
    const desired = Math.min(
      variant === "calendar" ? 350 : variant === "period" ? 320 : 240,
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
    const next: CSSProperties = {
      visibility: "visible",
      width: desired,
      left: Math.max(
        left + margin,
        Math.min(
          variant === "calendar" ? rect.left : rect.right - desired,
          left + width - desired - margin,
        ),
      ),
      top: y,
      maxHeight: height - margin * 2,
    };
    setPosition((previous) =>
      Object.keys(next).every(
        (key) =>
          previous[key as keyof CSSProperties] ===
          next[key as keyof CSSProperties],
      )
        ? previous
        : next,
    );
  }, [variant]);
  useEffect(() => {
    if (!open) return;
    place();
    let frame = 0;
    const reposition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    const observer = new ResizeObserver(reposition);
    if (panel.current) observer.observe(panel.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
    };
  }, [open, place]);
  return (
    <div
      className={
        variant === "period"
          ? "period-picker"
          : variant === "calendar"
            ? "date-picker"
            : "user-menu"
      }
    >
      <button
        ref={(element) => {
          button.current = element;
          if (triggerRef) triggerRef.current = element;
        }}
        type="button"
        className={
          variant === "calendar"
            ? "date-trigger icon-button"
            : "header-menu-trigger"
        }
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
        role={variant === "user" ? "group" : "dialog"}
        aria-label={
          dialogLabel ??
          (variant === "period" ? "Escolha o período" : "Opções da conta")
        }
        className={`popover header-popover ${variant === "period" ? "period-popover" : variant === "calendar" ? "calendar-popover" : ""}`}
        style={position}
        onToggle={(event) => {
          if (event.target !== event.currentTarget) return;
          event.stopPropagation();
          const shown = event.currentTarget.matches(":popover-open");
          setOpen(shown);
          if (shown) {
            onOpen?.();
            place();
            if (variant !== "calendar")
              requestAnimationFrame(() =>
                panel.current
                  ?.querySelector<HTMLElement>("input, a, button")
                  ?.focus({ preventScroll: true }),
              );
          } else
            setPosition((previous) => ({ ...previous, visibility: "hidden" }));
        }}
      >
        {children(() => {
          panel.current?.hidePopover();
          button.current?.focus({ preventScroll: true });
        }, open)}
      </div>
    </div>
  );
}
