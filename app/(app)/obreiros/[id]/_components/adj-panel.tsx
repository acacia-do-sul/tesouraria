"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import { StatusChip } from "@/components/ui/status-chip";
import { lancarAjuste } from "@/features/obreiros/actions";
import { brDateToISO, isoDateToBR } from "@/lib/dates";
import { parseBRLToCentavos } from "@/lib/money";

function hojeBR() {
  return isoDateToBR(new Date().toISOString().slice(0, 10));
}

export function AdjPanel({
  obreiroId,
  onClose,
}: {
  obreiroId: number;
  onClose: () => void;
}) {
  const [sinal, setSinal] = useState<"credito" | "divida">("credito");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [data, setData] = useState(hojeBR());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function lancar() {
    setError(null);
    const iso = brDateToISO(data);
    if (!iso) return setError("Data inválida");
    const abs = parseBRLToCentavos(valor) ?? 0;
    const signed = sinal === "credito" ? abs : -abs;
    setPending(true);
    const res = await lancarAjuste(obreiroId, {
      valor: signed,
      motivo,
      data: iso,
    });
    setPending(false);
    if (res.error) return setError(res.error);
    toast.success("Ajuste lançado.");
    onClose();
  }

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <b className="text-sm">Ajuste</b>
        <StatusChip variant="info">sem dinheiro no banco</StatusChip>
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
        Altera a dívida <b>sem</b> registrar dinheiro — perdão, acordo, correção
        ou crédito. Não afeta saldo bancário.
      </p>

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1.5">
          <Label>Tipo</Label>
          <div className="flex overflow-hidden rounded-md border">
            <button
              type="button"
              onClick={() => setSinal("credito")}
              className={`px-3 py-2 text-sm ${sinal === "credito" ? "bg-ok text-white" : "hover:bg-muted"}`}
            >
              Crédito (+)
            </button>
            <button
              type="button"
              onClick={() => setSinal("divida")}
              className={`px-3 py-2 text-sm ${sinal === "divida" ? "bg-deve text-white" : "hover:bg-muted"}`}
            >
              Dívida (−)
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="av">Valor (R$)</Label>
          <MaskedInput
            id="av"
            mask="currency"
            value={valor}
            onValueChange={setValor}
            className="w-36"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ad">Data</Label>
          <MaskedInput
            id="ad"
            mask="date"
            value={data}
            onValueChange={setData}
            className="w-32"
          />
        </div>
      </div>

      <div className="mt-3 space-y-1.5">
        <Label htmlFor="am">Motivo (obrigatório)</Label>
        <Input
          id="am"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="ex.: acordo de quitação parcial"
        />
      </div>

      {error ? <p className="mt-2 text-sm text-deve">{error}</p> : null}

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={lancar} disabled={pending}>
          {pending ? "Lançando…" : "Lançar ajuste"}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
