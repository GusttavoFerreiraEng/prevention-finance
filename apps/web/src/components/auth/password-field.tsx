"use client";
import { useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
export function PasswordField({
  id,
  value,
  onChange,
  error,
  label = "Senha",
  inputRef,
  autoComplete = "current-password",
  minLength,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  label?: string;
  inputRef?: Ref<HTMLInputElement>;
  autoComplete?: string;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <input
          ref={inputRef}
          id={id}
          className="field"
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
        />
        <button
          className="icon-button"
          type="button"
          aria-label={
            (shown ? "Ocultar " : "Mostrar ") + label.toLocaleLowerCase("pt-BR")
          }
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {error && (
        <p id={id + "-error"} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
