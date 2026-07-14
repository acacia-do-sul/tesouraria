"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { editarObreiro } from "@/features/obreiros/actions";

export function EditarObreiroModal({
  open,
  onOpenChange,
  id,
  nome: nomeInicial,
  placet: placetInicial,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  id: number;
  nome: string;
  placet: number;
}) {
  const [nome, setNome] = useState(nomeInicial);
  const [placet, setPlacet] = useState(String(placetInicial));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia ao (re)abrir
  useEffect(() => {
    if (open) {
      setNome(nomeInicial);
      setPlacet(String(placetInicial));
      setError(null);
    }
  }, [open]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const res = await editarObreiro(id, { nome, placet: Number(placet) });
    setPending(false);
    if (res.error) return setError(res.error);
    toast.success("Dados atualizados.");
    onOpenChange(false);
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Editar obreiro">
      <form onSubmit={salvar} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="eo-nome">Nome</Label>
          <Input
            id="eo-nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="eo-placet">PLACET</Label>
          <Input
            id="eo-placet"
            inputMode="numeric"
            value={placet}
            onChange={(e) => setPlacet(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        {error ? (
          <p className="text-sm text-deve" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
