"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type Ref } from "react";
import { CalendarDays } from "lucide-react";
import { dateISO, dateText } from "@/lib/civil-date";
import { HeaderPopover } from "./header-popover";

const Calendar = dynamic(() => import("./date-calendar"), {
  ssr: false,
  loading: () => (
    <div className="calendar-loading" role="status">
      Carregando calendário…
    </div>
  ),
});

export function DateField({
  label,
  value,
  onChange,
  required,
  inputRef,
  invalid,
  describedBy,
  range,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  invalid?: boolean;
  describedBy?: string;
  range?: { from: string; to: string };
}) {
  const id = useId(),
    field = useRef<HTMLInputElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState(() => dateText(value));
  const accepted = useRef(value);
  useEffect(() => {
    if (accepted.current !== value) {
      accepted.current = value;
      setText(dateText(value));
    }
  }, [value]);
  useEffect(() => {
    field.current?.setCustomValidity(
      text && !dateISO(text)
        ? "Informe uma data válida no formato dia/mês/ano."
        : "",
    );
  }, [text]);
  function update(iso: string) {
    accepted.current = iso;
    setText(dateText(iso));
    field.current?.setCustomValidity("");
    onChange(iso);
    // A seleção pelo calendário participa da mesma recuperação do AppForm que a digitação.
    requestAnimationFrame(() =>
      field.current?.dispatchEvent(new Event("input", { bubbles: true })),
    );
  }
  return (
    <div className="date-field">
      <label htmlFor={id}>{label}</label>
      <div className="date-field-control">
        <input
          ref={(element) => {
            field.current = element;
            if (typeof inputRef === "function") inputRef(element);
            else if (inputRef) inputRef.current = element;
          }}
          id={id}
          className="field"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          required={required}
          value={text}
          aria-invalid={invalid}
          aria-describedby={[id + "-format", describedBy]
            .filter(Boolean)
            .join(" ")}
          onKeyDown={(event) => {
            if (event.altKey && event.key === "ArrowDown") {
              event.preventDefault();
              trigger.current?.click();
            }
          }}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
            const next = [
              digits.slice(0, 2),
              digits.slice(2, 4),
              digits.slice(4),
            ]
              .filter(Boolean)
              .join("/");
            setText(next);
            const iso = dateISO(next);
            accepted.current = iso;
            onChange(iso);
          }}
        />
        <span id={id + "-format"} className="sr-only">
          Data no formato dia/mês/ano. Alt e seta para baixo abrem o calendário.
        </span>
        <HeaderPopover
          variant="calendar"
          label={`Abrir calendário: ${label}`}
          dialogLabel={`Calendário: ${label}`}
          triggerRef={trigger}
          trigger={<CalendarDays size={17} />}
        >
          {(close, open) =>
            open && (
              <Calendar
                value={value}
                required={required}
                range={range}
                onSelect={(iso) => {
                  update(iso);
                  close();
                }}
              />
            )
          }
        </HeaderPopover>
      </div>
    </div>
  );
}
