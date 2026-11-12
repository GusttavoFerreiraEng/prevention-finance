import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-symbol" aria-hidden="true">
        <ArrowUpRight />
        <ArrowDownLeft />
      </span>
      <span>
        Prevention<span className="brand-finance">Finance</span>
      </span>
    </span>
  );
}
