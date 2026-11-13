"use client";

import { useEffect, useId, useRef, useState } from "react";

type Confirmation = { title: string; description: string; action: string };
export function useConfirmation() {
  const [pending, setPending] = useState<Confirmation | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId(),
    descriptionId = useId();
  useEffect(() => {
    if (pending) {
      dialog.current?.showModal();
      cancel.current?.focus();
    }
  }, [pending]);
  useEffect(
    () => () => {
      resolver.current?.(false);
    },
    [],
  );
  function finish(accepted: boolean) {
    dialog.current?.close();
    resolver.current?.(accepted);
    resolver.current = null;
    setPending(null);
    if (trigger.current?.isConnected) trigger.current.focus();
  }
  function confirm(options: Confirmation) {
    if (resolver.current) return Promise.resolve(false);
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setPending(options);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }
  const confirmation = (
    <dialog
      ref={dialog}
      className="confirmation-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        finish(false);
      }}
    >
      <h2 id={titleId}>{pending?.title}</h2>
      <p id={descriptionId}>{pending?.description}</p>
      <div className="confirmation-actions">
        <button
          ref={cancel}
          className="btn btn-secondary"
          onClick={() => finish(false)}
        >
          Cancelar
        </button>
        <button className="btn btn-danger" onClick={() => finish(true)}>
          {pending?.action}
        </button>
      </div>
    </dialog>
  );
  return { confirm, confirmation };
}
