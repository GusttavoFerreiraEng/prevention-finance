"use client";
import { useRef, useEffect } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Shapes,
  ChartNoAxesCombined,
  Settings2,
  CircleHelp,
  LogOut,
  X,
  ListFilter,
  Plus,
} from "lucide-react";
import { Brand } from "@/components/ui/brand";
export const sections = {
  "visao-geral": {
    title: "Visão geral",
    description: "Um olhar tranquilo para o seu dinheiro.",
    icon: LayoutDashboard,
  },
  contas: {
    title: "Minhas contas",
    description: "Cada conta, tudo em seu lugar.",
    icon: Wallet,
  },
  lancamento: {
    title: "Novo lançamento",
    description: "Registre uma receita ou despesa.",
    icon: Plus,
  },
  historico: {
    title: "Transações",
    description: "Encontre os detalhes da sua vida financeira.",
    icon: ListFilter,
  },
  categorias: {
    title: "Categorias",
    description: "Organização que faz sentido para você.",
    icon: Shapes,
  },
  transferencias: {
    title: "Transferências",
    description: "Seu dinheiro, entre suas contas.",
    icon: ArrowLeftRight,
  },
  analises: {
    title: "Análises",
    description: "Veja seus resultados com mais clareza.",
    icon: ChartNoAxesCombined,
  },
} as const;
export type Section = keyof typeof sections;
export function Sidebar({
  active,
  onNavigate,
  onLogout,
  open,
  onClose,
  busy,
}: {
  active: Section | "configuracoes";
  onNavigate: (section: Section) => void;
  onLogout: () => void;
  open: boolean;
  onClose: () => void;
  busy: boolean;
}) {
  const drawer = useRef<HTMLDialogElement>(null),
    help = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !drawer.current?.open) drawer.current?.showModal();
    else if (!open && drawer.current?.open) drawer.current?.close();
  }, [open]);
  function contents(mobile: boolean) {
    return (
      <div className="sidebar-inner">
        <div className="sidebar-brand">
          <Link
            href="/dashboard"
            aria-label="Prevention Finance, início"
            onClick={(event) => {
              event.preventDefault();
              onNavigate("visao-geral");
              onClose();
            }}
          >
            <Brand />
          </Link>
          {mobile && (
            <button
              className="icon-button"
              aria-label="Fechar menu"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>
        <p className="sidebar-caption">Seu espaço financeiro</p>
        <nav
          aria-label={mobile ? "Navegação móvel" : "Navegação financeira"}
          className="sidebar-nav"
        >
          {Object.entries(sections)
            .filter(([key]) => key !== "lancamento")
            .map(([key, item]) => {
              const Icon = item.icon;
              return (
                <button
                  key={key}
                  className={`sidebar-link ${active === key ? "is-active" : ""}`}
                  aria-current={active === key ? "page" : undefined}
                  aria-controls={
                    active === "configuracoes" ? undefined : `secao-${key}`
                  }
                  onClick={() => {
                    onNavigate(key as Section);
                    onClose();
                  }}
                >
                  <Icon size={17} strokeWidth={1.6} />
                  <span>{item.title}</span>
                  {active === key && <span className="nav-dot" />}
                </button>
              );
            })}
          <Link
            href="/configuracoes"
            className={`sidebar-link ${active === "configuracoes" ? "is-active" : ""}`}
            aria-current={active === "configuracoes" ? "page" : undefined}
          >
            <Settings2 size={17} strokeWidth={1.6} />
            Configurações
            {active === "configuracoes" && <span className="nav-dot" />}
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="status-dot" />
            <span>
              Um passo de cada vez.
              <br />
              <strong>Suas finanças sob controle.</strong>
            </span>
          </div>
          <button
            className="sidebar-link"
            onClick={() => {
              onClose();
              help.current?.showModal();
            }}
          >
            <CircleHelp size={17} />
            Ajuda
          </button>
          <button
            className="sidebar-link logout-link"
            disabled={busy}
            onClick={onLogout}
          >
            <LogOut size={17} />
            {busy ? "Saindo..." : "Sair"}
          </button>
          <span className="sidebar-copyright">
            Prevention Finance © {new Date().getFullYear()}
          </span>
        </div>
      </div>
    );
  }
  return (
    <>
      <aside className="desktop-sidebar">{contents(false)}</aside>
      <dialog
        ref={drawer}
        aria-label="Navegação financeira"
        className="mobile-drawer"
        onCancel={onClose}
        onClose={onClose}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {contents(true)}
      </dialog>
      <dialog
        ref={help}
        aria-label="Ajuda do Prevention Finance"
        className="help-dialog"
      >
        <div className="card-heading">
          <h2>Vamos começar?</h2>
          <button
            className="icon-button"
            aria-label="Fechar ajuda"
            onClick={() => help.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        <p>
          Adicione uma conta com seu saldo inicial. Depois, registre receitas e
          despesas em Transações.
        </p>
        <p>
          Use categorias para organizar seus gastos e transferências para mover
          valores entre contas. Seus resultados aparecem na Visão geral.
        </p>
        <button className="btn" onClick={() => help.current?.close()}>
          Entendi
        </button>
      </dialog>
    </>
  );
}
