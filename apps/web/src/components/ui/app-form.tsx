"use client";

import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type SubmitEvent,
} from "react";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
function validationMessage(field: Field) {
  const validity = field.validity;
  if (validity.customError) return field.validationMessage;
  if (validity.valueMissing)
    return field instanceof HTMLSelectElement
      ? "Selecione uma opção."
      : "Preencha este campo.";
  if (validity.typeMismatch) return "Informe um e-mail válido.";
  if (validity.tooShort && "minLength" in field)
    return `Use pelo menos ${field.minLength} caracteres.`;
  if (validity.rangeOverflow && "max" in field)
    return `Informe um valor até ${field.max}.`;
  if (validity.rangeUnderflow && "min" in field)
    return `Informe um valor a partir de ${field.min}.`;
  return "Confira o formato deste campo e tente novamente.";
}

// Usa as restrições semânticas dos campos, com mensagem, foco e ARIA pertencentes ao app.
export function AppForm({
  onSubmit,
  onInput,
  children,
  ...props
}: ComponentProps<"form">) {
  const errorId = useId();
  const invalid = useRef<{
    field: Field;
    describedBy: string | null;
    ariaInvalid: string | null;
  } | null>(null);
  const [error, setError] = useState("");
  function clear() {
    const previous = invalid.current;
    if (previous) {
      for (const [name, value] of [
        ["aria-describedby", previous.describedBy],
        ["aria-invalid", previous.ariaInvalid],
      ]) {
        if (value === null) previous.field.removeAttribute(name!);
        else previous.field.setAttribute(name!, value!);
      }
    }
    invalid.current = null;
    setError("");
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    clear();
    const field = Array.from(event.currentTarget.elements).find(
      (element): element is Field =>
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement ||
          element instanceof HTMLTextAreaElement) &&
        element.willValidate &&
        !element.validity.valid,
    );
    if (field) {
      const describedBy = field.getAttribute("aria-describedby");
      invalid.current = {
        field,
        describedBy,
        ariaInvalid: field.getAttribute("aria-invalid"),
      };
      field.setAttribute("aria-invalid", "true");
      field.setAttribute(
        "aria-describedby",
        [describedBy, errorId].filter(Boolean).join(" "),
      );
      setError(validationMessage(field));
      field.focus();
      return;
    }
    onSubmit?.(event);
  }
  return (
    <form
      {...props}
      noValidate
      onSubmit={submit}
      onInput={(event) => {
        if (invalid.current) clear();
        onInput?.(event);
      }}
    >
      {children}
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
