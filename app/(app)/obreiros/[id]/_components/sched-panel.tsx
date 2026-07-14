"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { agendarMudanca } from "@/features/obreiros/actions";
import type { RelacionamentoOption } from "@/features/obreiros/queries";
import { formatBRL } from "@/lib/money";

export function SchedPanel({
  obreiroId,
  relacionamentoAtualId,
  relacionamentos,
  onClose,
}: {
  obreiroId: number;
  relacionamentoAtualId: number;
  relacionamentos: RelacionamentoOption[];
  onClose: () => void;
}) {
  const [tipo, setTipo] = useState<"trocar" | "inativar">("trocar");
  const [efetivoEm, setEfetivoEm] = useState("");
  const [novoRel, setNovoRel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function agendar() {
    setError(null);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(efetivoEm))
      return setError("Informe a competência (mês/ano)");
    setPending(true);
    const res = await agendarMudanca(obreiroId, {
      tipo,
      efetivoEm,
      novoRelacionamentoId: tipo === "trocar" ? Number(novoRel) : undefined,
    });
    setPending(false);
    if (res.error) return setError(res.error);
    toast.success("Mudança agendada.");
    onClose();
  }

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        <b className="text-sm">Agendar mudança de cobrança</b>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Trocar relacionamento ou inativar <b>não é edição de campo</b> — entra
        em vigor na <b>geração</b> da competência com data efetiva.
      </p>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label>Tipo</Label>
          <div className="flex overflow-hidden rounded-md border">
            <button
              type="button"
              onClick={() => setTipo("trocar")}
              className={`px-3 py-2 text-sm ${tipo === "trocar" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              Trocar relacionamento
            </button>
            <button
              type="button"
              onClick={() => setTipo("inativar")}
              className={`px-3 py-2 text-sm ${tipo === "inativar" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              Inativar
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sef">Efetivo em (competência)</Label>
          <Input
            id="sef"
            type="month"
            value={efetivoEm}
            onChange={(e) => setEfetivoEm(e.target.value)}
            className="w-40"
          />
        </div>
      </div>

      <div className="mt-3">
        {tipo === "trocar" ? (
          <div className="space-y-1.5">
            <Label>Novo relacionamento</Label>
            <Select value={novoRel} onValueChange={setNovoRel}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione…" />
              </SelectTrigger>
              <SelectContent>
                {relacionamentos
                  .filter((r) => r.id !== relacionamentoAtualId)
                  .map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {r.label} · {formatBRL(r.mensalidade)}/mês
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            → O obreiro é <b>inativado</b> na data efetiva. A dívida existente é{" "}
            <b>preservada</b>; ele deixa de gerar novas mensalidades.
          </p>
        )}
      </div>

      {error ? <p className="mt-2 text-sm text-deve">{error}</p> : null}

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={agendar} disabled={pending}>
          {pending ? "Agendando…" : "Agendar"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
