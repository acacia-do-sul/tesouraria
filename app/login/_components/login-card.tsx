"use client";

import Image from "next/image";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type LoginState, login } from "@/features/auth/actions";

const initial: LoginState = {};

export function LoginCard() {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-lg">
      <div className="mb-6 flex flex-col items-center text-center">
        <Image
          src="/logo.png"
          alt="Loja Acácia do Sul"
          width={80}
          height={80}
          className="mb-3 size-20 object-contain"
          priority
        />
        <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Acácia do Sul
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Tesouraria</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Entre para gerenciar a finança da Loja.
        </p>
      </div>

      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            autoFocus
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="senha">Senha</Label>
          <Input
            id="senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>

        {state.error ? (
          <p className="text-sm text-deve" role="alert">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </div>
  );
}
