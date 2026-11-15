"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, X } from "lucide-react";

type Tone = "error" | "success";
type Toast = {
  id: string;
  message: string;
  tone: Tone;
  action?: ReactNode;
  origin?: HTMLElement | null;
};
type Actions = { show: (toast: Toast) => void; remove: (id: string) => void };
const ToastContext = createContext<Actions | null>(null);
const SUCCESS_DURATION = 6000;

function ToastCard({
  toast,
  remove,
}: {
  toast: Toast;
  remove: Actions["remove"];
}) {
  const card = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const remaining = useRef(SUCCESS_DURATION);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const paused = hovered || focused || hidden;
  const Icon = toast.tone === "error" ? CircleAlert : CircleCheck;

  useEffect(() => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const visibility = () => setHidden(document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  useEffect(() => {
    remaining.current = SUCCESS_DURATION;
  }, [toast.message, toast.tone]);
  useEffect(() => {
    if (toast.tone !== "success" || paused) return;
    const start = performance.now();
    const timeout = window.setTimeout(
      () => remove(toast.id),
      remaining.current,
    );
    return () => {
      window.clearTimeout(timeout);
      remaining.current = Math.max(
        0,
        remaining.current - (performance.now() - start),
      );
    };
  }, [toast.id, toast.message, toast.tone, paused, remove]);

  function close() {
    if (card.current?.contains(document.activeElement)) {
      const modal = document.querySelector<HTMLDialogElement>("dialog:modal");
      const origin = toast.origin ?? previousFocus.current;
      if (origin?.isConnected && (!modal || modal.contains(origin)))
        origin.focus();
      else
        modal
          ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
          ?.focus();
    }
    remove(toast.id);
  }
  return (
    <div
      ref={card}
      className={`toast toast-${toast.tone}${paused ? " is-paused" : ""}`}
      role={toast.tone === "error" ? "alert" : "status"}
      aria-atomic="true"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <Icon className="toast-icon" size={19} aria-hidden="true" />
      <div className="toast-copy">
        <p>{toast.message}</p>
        {toast.action && <div className="toast-action">{toast.action}</div>}
      </div>
      <button
        type="button"
        className="icon-button toast-close"
        aria-label="Fechar mensagem"
        onClick={close}
      >
        <X size={16} aria-hidden="true" />
      </button>
      {toast.tone === "success" && (
        <span
          key={toast.message}
          className="toast-progress"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function ToastViewport({
  items,
  remove,
}: {
  items: Toast[];
  remove: Actions["remove"];
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const update = () =>
      setTarget(
        document.querySelector<HTMLDialogElement>("dialog:modal") ??
          document.body,
      );
    update();
    // Avisos de um diálogo permanecem interativos dentro de sua área não inerte.
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = viewport.current;
    if (!element || !items.length) return;
    const active = document.activeElement;
    element.showPopover();
    if (document.activeElement !== active) {
      if (active instanceof HTMLElement && active !== document.body)
        active.focus({ preventScroll: true });
      else if (document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
    }
    return () => {
      if (element.matches(":popover-open")) element.hidePopover();
    };
  }, [items.length, target]);
  if (!target) return null;
  return createPortal(
    <div
      ref={viewport}
      popover="manual"
      className="toast-viewport"
      role="region"
      aria-label="Mensagens do aplicativo"
    >
      <div className="toast-list">
        {items.map((toast) => (
          <ToastCard key={toast.id} toast={toast} remove={remove} />
        ))}
      </div>
    </div>,
    target,
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target !== document.body &&
        !event.target.closest(".toast-viewport")
      )
        lastFocus.current = event.target;
    };
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, []);
  const remove = useCallback((id: string) => {
    setItems((previous) =>
      previous.some((toast) => toast.id === id)
        ? previous.filter((toast) => toast.id !== id)
        : previous,
    );
  }, []);
  const show = useCallback((toast: Toast) => {
    setItems((previous) =>
      [
        ...previous.filter(
          (item) =>
            item.id !== toast.id &&
            !(item.message === toast.message && item.tone === toast.tone),
        ),
        { ...toast, origin: lastFocus.current },
      ].slice(-3),
    );
  }, []);
  const actions = useMemo(() => ({ show, remove }), [show, remove]);
  return (
    <ToastContext.Provider value={actions}>
      {children}
      {items.length > 0 && <ToastViewport items={items} remove={remove} />}
    </ToastContext.Provider>
  );
}

// Ponte para os estados de resultado já existentes, sem reservar espaço no formulário.
export function FeedbackToast({
  message,
  tone = "error",
  children,
}: {
  message?: string;
  tone?: Tone;
  children?: ReactNode;
}) {
  const id = useId();
  const actions = useContext(ToastContext);
  useEffect(() => {
    if (!message || !actions) return;
    actions.show({ id, message, tone, action: children });
    return () => actions.remove(id);
    // A notificação acompanha o resultado; digitar em outro campo não a reabre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, message, tone, actions]);
  return null;
}
