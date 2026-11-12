"use client";
import { useRef, type ReactNode, type CSSProperties } from "react";

export function GlowCard({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const frame = useRef(0);
  return (
    <section
      className={`glow-card ${className}`}
      style={style}
      onPointerMove={(event) => {
        if (
          event.pointerType !== "mouse" ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const element = event.currentTarget,
          rect = element.getBoundingClientRect();
        const x = event.clientX - rect.left,
          y = event.clientY - rect.top;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          element.style.setProperty("--glow-x", `${x}px`);
          element.style.setProperty("--glow-y", `${y}px`);
        });
      }}
      onPointerLeave={() => cancelAnimationFrame(frame.current)}
    >
      {children}
    </section>
  );
}
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}
