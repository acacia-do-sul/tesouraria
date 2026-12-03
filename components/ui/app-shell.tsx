"use client";

import {
  ArrowLeftRight,
  Boxes,
  ChevronDown,
  ChevronRight,
  Database,
  History,
  LayoutGrid,
  ListTree,
  LogOut,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: React.ReactNode };

const OPERACIONAL: NavItem[] = [
  { href: "/", label: "Dashboard", icon: <LayoutGrid className="size-4" /> },
  { href: "/obreiros", label: "Obreiros", icon: <Users className="size-4" /> },
  {
    href: "/movimentacoes",
    label: "Movimentações",
    icon: <ArrowLeftRight className="size-4" />,
  },
  {
    href: "/geracao",
    label: "Geração",
    icon: <Sparkles className="size-4" />,
  },
  { href: "/dados", label: "Dados", icon: <Database className="size-4" /> },
  { href: "/logs", label: "Log de alterações", icon: <History className="size-4" /> },
];

const CADASTROS: NavItem[] = [
  {
    href: "/cadastros/plano",
    label: "Plano de Contas",
    icon: <ListTree className="size-4" />,
  },
  {
    href: "/cadastros/centros",
    label: "Centros de Custo",
    icon: <Boxes className="size-4" />,
  },
  {
    href: "/cadastros/contas",
    label: "Contas de Movimentação",
    icon: <Wallet className="size-4" />,
  },
];

const TITULOS: Record<string, string> = {
  "/": "Dashboard",
  "/obreiros": "Obreiros",
  "/movimentacoes": "Movimentações",
  "/geracao": "Geração de competência",
  "/dados": "Dados",
  "/logs": "Log de alterações",
  "/cadastros/plano": "Plano de Contas",
  "/cadastros/centros": "Centros de Custo",
  "/cadastros/contas": "Contas de Movimentação",
};

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function tituloDe(pathname: string): string {
  if (TITULOS[pathname]) return TITULOS[pathname];
  // sub-rota (ex.: /obreiros/123) → usa o prefixo operacional
  const item = [...OPERACIONAL, ...CADASTROS].find(
    (i) => i.href !== "/" && pathname.startsWith(i.href),
  );
  return item ? TITULOS[item.href] : "Acácia do Sul";
}

/** Moldura navegável das rotas autenticadas: sidebar 2 níveis + topbar. */
export function AppShell({
  email,
  children,
}: {
  email?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const cadastrosAtivo = CADASTROS.some((i) => pathname.startsWith(i.href));
  const [cadastrosAberto, setCadastrosAberto] = useState(cadastrosAtivo);

  return (
    <div className="fixed inset-0 flex overflow-hidden">
      <aside className="flex w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-3 px-5 py-4">
          <Image
            src="/logo.png"
            alt="Loja Acácia do Sul"
            width={40}
            height={40}
            className="size-10 shrink-0 object-contain"
            priority
          />
          <div className="min-w-0">
            <div className="truncate font-mono text-[11px] uppercase tracking-widest text-sidebar-foreground/60">
              Acácia do Sul
            </div>
            <div className="text-sm font-semibold text-white">Tesouraria</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {OPERACIONAL.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isActive(pathname, item.href)}
            />
          ))}

          <button
            type="button"
            onClick={() => setCadastrosAberto((v) => !v)}
            className="mt-2 flex w-full items-center justify-between rounded-md px-3 py-2 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/60 hover:text-sidebar-foreground"
          >
            <span>Cadastros</span>
            {cadastrosAberto ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </button>
          {cadastrosAberto
            ? CADASTROS.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  active={isActive(pathname, item.href)}
                />
              ))
            : null}
        </nav>

        <div className="border-t border-sidebar-border px-3 py-3">
          <div className="truncate px-2 pb-2 text-xs text-sidebar-foreground/60">
            {email}
          </div>
          <form action={logout}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
            >
              <LogOut className="size-4" />
              Sair
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center border-b px-6">
          <h1 className="text-sm font-semibold tracking-tight">
            {tituloDe(pathname)}
          </h1>
        </header>
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
        active
          ? "bg-sidebar-accent text-white"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-white",
      )}
    >
      {item.icon}
      {item.label}
    </Link>
  );
}
