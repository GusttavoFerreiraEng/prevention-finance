"use client";

import { DayPicker } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { calendarDate, isoFromCalendar, localToday } from "@/lib/civil-date";

export default function DateCalendar({
  value,
  onSelect,
  required,
  range,
}: {
  value: string;
  onSelect: (iso: string) => void;
  required?: boolean;
  range?: { from: string; to: string };
}) {
  const selected = calendarDate(value),
    today = calendarDate(localToday())!;
  const start = range ? calendarDate(range.from) : undefined;
  const end = range ? calendarDate(range.to) : undefined;
  return (
    <>
      <DayPicker
        className="pf-calendar"
        mode="single"
        required={required}
        locale={ptBR}
        timeZone="UTC"
        today={today}
        selected={selected}
        defaultMonth={selected ?? start ?? today}
        startMonth={calendarDate("1900-01-01")}
        endMonth={calendarDate("9999-12-31")}
        showOutsideDays
        fixedWeeks
        autoFocus
        navLayout="around"
        onSelect={(date: Date | undefined) => {
          if (date) onSelect(isoFromCalendar(date));
          else if (!required) onSelect("");
        }}
        labels={{
          labelNav: () => "Navegação do calendário",
          labelPrevious: () => "Mês anterior",
          labelNext: () => "Próximo mês",
        }}
        modifiers={
          start && end && start <= end
            ? {
                range_start: start,
                range_end: end,
                range_middle: { after: start, before: end },
              }
            : {}
        }
        modifiersClassNames={{
          range_start: "is-range-start",
          range_end: "is-range-end",
          range_middle: "is-range-middle",
        }}
      />
      <div className="calendar-footer">
        <button
          type="button"
          className="text-button"
          onClick={() => onSelect(localToday())}
        >
          Hoje
        </button>
        {!required && (
          <button
            type="button"
            className="text-button"
            onClick={() => onSelect("")}
          >
            Limpar
          </button>
        )}
      </div>
      <p className="sr-only">
        Use as setas para navegar, Enter para selecionar e Escape para fechar.
        Page Up e Page Down mudam o mês.
      </p>
    </>
  );
}
