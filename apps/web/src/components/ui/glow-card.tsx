"use client";
import { useEffect, useRef, type ReactNode, type CSSProperties } from "react";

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
  const pointer = useRef({ x: 0, y: 0 });
  const motion = useRef<MediaQueryList | null>(null);
  useEffect(() => {
    motion.current = window.matchMedia("(prefers-reduced-motion: reduce)");
    return () => cancelAnimationFrame(frame.current);
  }, []);
  return (
    <section
      className={`glow-card ${className}`}
      style={style}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || motion.current?.matches) return;
        const element = event.currentTarget;
        pointer.current = { x: event.clientX, y: event.clientY };
        if (frame.current) return;
        frame.current = requestAnimationFrame(() => {
          frame.current = 0;
          const rect = element.getBoundingClientRect();
          element.style.setProperty(
            "--glow-x",
            `${pointer.current.x - rect.left}px`,
          );
          element.style.setProperty(
            "--glow-y",
            `${pointer.current.y - rect.top}px`,
          );
        });
      }}
      onPointerLeave={() => {
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      }}
    >
      {children}
    </section>
  );
}
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}
