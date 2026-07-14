"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MaskedInput } from "@/components/ui/masked-input";
import { Modal } from "@/components/ui/modal";
import { Money } from "@/components/ui/money";
import { ratear } from "@/features/movimentacoes/actions";
import type {
  MovimentacaoRow,
  ObreiroAtribuir,
} from "@/features/movimentacoes/queries";
import { isoDateToBR } from "@/lib/dates";
import { formatBRL, parseBRLToCentavos } from "@/lib/money";

type Fatia = { obreiroId: string; valor: string };

const selectCls =
  "h-9 flex-1 rounded-md border border-input bg-transparent px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * Modal de rateio (ticket 08). "Restante a atribuir" ao vivo; parcial permitido
 * (sobra fica); soma nunca excede o total; overpay de um obreiro vira crédito.
 */
export function RateioModal({
  mov,
  obreiros,
  onOpenChange,
  onDone,
}: {
  mov: MovimentacaoRow | null;
  obreiros: ObreiroAtribuir[];
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const [fatias, setFatias] = useState<Fatia[]>([{ obreiroId: "", valor: "" }]);
  const [pending, setPending] = useState(false);

  const total = mov ? Math.abs(mov.valor) : 0;
  const soma = fatias.reduce(
    (s, f) => s + (parseBRLToCentavos(f.valor) || 0),
    0,
  );
  const restante = total - soma;

  function set(i: number, patch: Partial<Fatia>) {
    setFatias((prev) => prev.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  }
  function add() {
    setFatias((prev) => [...prev, { obreiroId: "", valor: "" }]);
  }
  function remove(i: number) {
    setFatias((prev) => prev.filter((_, j) => j !== i));
  }

  async function confirmar() {
    if (!mov || pending) return;
    const limpas = fatias
      .map((f) => ({
        obreiroId: Number(f.obreiroId),
        valor: parseBRLToCentavos(f.valor) || 0,
      }))
      .filter((f) => f.obreiroId > 0 && f.valor > 0);
    if (limpas.length === 0) {
      toast.error("Adicione ao menos um obreiro com valor.");
      return;
    }
    if (limpas.reduce((s, f) => s + f.valor, 0) > total) {
      toast.error("A soma excede o valor do lançamento.");
      return;
    }
    setPending(true);
    const res = await ratear(mov.id, { fatias: limpas });
    setPending(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Rateio confirmado.");
    setFatias([{ obreiroId: "", valor: "" }]);
    onDone();
  }

  return (
    <Modal
      open={mov !== null}
      onOpenChange={(o) => {
        if (!o) setFatias([{ obreiroId: "", valor: "" }]);
        onOpenChange(o);
      }}
      title={mov ? `Dividir lançamento — ${formatBRL(total)}` : "Dividir"}
      description={
        mov ? `${mov.descricao ?? "—"} · ${isoDateToBR(mov.data)}` : undefined
      }
      className="sm:max-w-xl"
      footer={
        <div className="flex w-full items-center gap-2">
          <span className="mr-auto text-xs text-muted-foreground">
            Sobra vira crédito; a soma nunca excede {formatBRL(total)}.
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={pending}>
            {pending ? "Confirmando…" : "Confirmar rateio"}
          </Button>
        </div>
      }
    >
      <div className="max-h-80 space-y-2 overflow-auto py-1">
        {fatias.map((f, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fatias são posicionais
          <div key={i} className="flex items-center gap-2">
            <select
              value={f.obreiroId}
              onChange={(e) => set(i, { obreiroId: e.target.value })}
              className={selectCls}
              aria-label="Obreiro"
            >
              <option value="">Escolha o obreiro…</option>
              {obreiros.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                  {o.saldo < 0 ? ` · deve ${formatBRL(o.saldo)}` : ""}
                </option>
              ))}
            </select>
            <MaskedInput
              mask="currency"
              value={f.valor}
              onValueChange={(v) => set(i, { valor: v })}
              placeholder="0,00"
              className="w-32 text-right"
            />
            <button
              type="button"
              onClick={() => remove(i)}
              title="Remover fatia"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center">
        <Button variant="outline" size="sm" onClick={add} className="gap-1.5">
          <Plus className="size-4" /> adicionar obreiro
        </Button>
        <span className="ml-auto text-sm text-muted-foreground">
          Restante a atribuir:{" "}
          <Money centavos={restante} colorBySign={restante < 0} />
        </span>
      </div>
    </Modal>
  );
}
