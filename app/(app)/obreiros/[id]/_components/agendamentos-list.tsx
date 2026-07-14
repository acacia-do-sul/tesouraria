"use client";

import { CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelarAgendamento } from "@/features/obreiros/actions";
import type { AgendamentoItem } from "@/features/obreiros/queries";
import { formatCompetencia } from "@/lib/dates";

export function AgendamentosList({
  obreiroId,
  agendamentos,
}: {
  obreiroId: number;
  agendamentos: AgendamentoItem[];
}) {
  async function cancelar(id: number) {
    const res = await cancelarAgendamento(id, obreiroId);
    if (res.error) toast.error(res.error);
    else toast.success("Agendamento cancelado.");
  }

  return (
    <div className="rounded-xl border">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Agendamentos</h3>
        <span className="text-xs text-muted-foreground">entram na geração</span>
      </div>
      <div className="p-2">
        {agendamentos.length === 0 ? (
          <p className="px-2 py-4 text-center text-sm text-muted-foreground">
            Nenhuma mudança agendada.
          </p>
        ) : (
          agendamentos.map((a) => (
            <div key={a.id} className="flex items-center gap-2 px-2 py-2">
              <CalendarClock className="size-4 text-muted-foreground" />
              <div className="flex-1 text-sm">
                {a.tipo === "trocar" ? (
                  <>
                    Trocar p/ <b>{a.novoRelLabel}</b>
                  </>
                ) : (
                  <>
                    <b>Inativar</b> o obreiro
                  </>
                )}
                <div className="text-xs text-muted-foreground">
                  efetivo em {formatCompetencia(a.efetivoEm)} ·{" "}
                  {a.aplicadoEm ? "aplicado" : "aplica na geração"}
                </div>
              </div>
              {a.aplicadoEm ? null : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-deve"
                  onClick={() => cancelar(a.id)}
                >
                  cancelar
                </Button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
