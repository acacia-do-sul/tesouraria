"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusChip } from "@/components/ui/status-chip";
import { registrarPagamento } from "@/features/obreiros/actions";
import type { ContaOption, EntradaLivre } from "@/features/obreiros/queries";
import { brDateToISO, isoDateToBR } from "@/lib/dates";
import { formatBRL, parseBRLToCentavos } from "@/lib/money";

function hojeBR() {
  return isoDateToBR(new Date().toISOString().slice(0, 10));
}

export function PayPanel({
  obreiroId,
  sugestaoCentavos,
  entradasLivres,
  contas,
  onClose,
}: {
  obreiroId: number;
  sugestaoCentavos: number;
  entradasLivres: EntradaLivre[];
  contas: ContaOption[];
  onClose: () => void;
}) {
  const [valor, setValor] = useState(String(sugestaoCentavos));
  const [modo, setModo] = useState<"vincular" | "especie">("vincular");
  const [data, setData] = useState(hojeBR());
  const [movId, setMovId] = useState("");
  const [contaId, setContaId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function confirmar() {
    setError(null);
    const iso = brDateToISO(data);
    if (!iso) return setError("Data inválida");
    setPending(true);
    const res = await registrarPagamento(obreiroId, {
      modo,
      valor: parseBRLToCentavos(valor) ?? 0,
      data: iso,
      movimentacaoId:
        modo === "vincular" ? Number(movId) || undefined : undefined,
      contaId: modo === "especie" ? Number(contaId) || undefined : undefined,
    });
    setPending(false);
    if (res.error) return setError(res.error);
    toast.success("Pagamento registrado.");
    onClose();
  }

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <b className="text-sm">Registrar pagamento</b>
        <StatusChip variant="credito">dinheiro que entrou</StatusChip>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="pv">Valor pago (R$)</Label>
          <MaskedInput
            id="pv"
            mask="currency"
            value={valor}
            onValueChange={setValor}
            className="w-36"
          />
        </div>
        <div className="space-y-1.5">
          <Label>De onde vem?</Label>
          <div className="flex overflow-hidden rounded-md border">
            <button
              type="button"
              onClick={() => setModo("vincular")}
              className={`px-3 py-2 text-sm ${modo === "vincular" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              Vincular a um Pix
            </button>
            <button
              type="button"
              onClick={() => setModo("especie")}
              className={`px-3 py-2 text-sm ${modo === "especie" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              Recebi em espécie
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pd">Data</Label>
          <MaskedInput
            id="pd"
            mask="date"
            value={data}
            onValueChange={setData}
            className="w-32"
          />
        </div>
      </div>

      <div className="mt-3">
        {modo === "vincular" ? (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              → Vira uma <b>Atribuição</b> ligada a uma entrada real do banco.
            </p>
            <Select value={movId} onValueChange={setMovId}>
              <SelectTrigger>
                <SelectValue placeholder="Entrada bancária livre…" />
              </SelectTrigger>
              <SelectContent>
                {entradasLivres.length === 0 ? (
                  <SelectItem value="none" disabled>
                    Nenhuma entrada livre
                  </SelectItem>
                ) : (
                  entradasLivres.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {isoDateToBR(e.data)} · {e.descricao ?? "—"} ·{" "}
                      {formatBRL(e.valor)} ({e.contaNome})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              → Cria um <b>Lançamento</b> novo (Caixa/Espécie) + Atribuição.
            </p>
            <Select value={contaId} onValueChange={setContaId}>
              <SelectTrigger>
                <SelectValue placeholder="Conta…" />
              </SelectTrigger>
              <SelectContent>
                {contas.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.nome} ({c.tipo})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {error ? <p className="mt-2 text-sm text-deve">{error}</p> : null}

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={confirmar} disabled={pending}>
          {pending ? "Confirmando…" : "Confirmar pagamento"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <span className="text-xs text-muted-foreground">
          Para perdão/acordo sem dinheiro, use <b>Ajuste</b>.
        </span>
      </div>
    </div>
  );
}
