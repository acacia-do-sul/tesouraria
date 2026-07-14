"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaskedInput } from "@/components/ui/masked-input";
import { Modal } from "@/components/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { criarObreiro } from "@/features/obreiros/actions";
import type { RelacionamentoOption } from "@/features/obreiros/queries";
import { brDateToISO } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

const GRAUS = ["Aprendiz", "Companheiro", "Mestre"];

export function NovoObreiroModal({
  open,
  onOpenChange,
  relacionamentos,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  relacionamentos: RelacionamentoOption[];
}) {
  const router = useRouter();
  const [placet, setPlacet] = useState("");
  const [nome, setNome] = useState("");
  const [relId, setRelId] = useState("");
  const [grau, setGrau] = useState("");
  const [contato, setContato] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [ingresso, setIngresso] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const res = await criarObreiro({
      placet: Number(placet),
      nome,
      relacionamentoId: Number(relId),
      grau: grau || null,
      contato: contato || null,
      nascimento: nascimento ? brDateToISO(nascimento) : null,
      ingresso: ingresso ? brDateToISO(ingresso) : null,
    });
    setPending(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    toast.success("Obreiro cadastrado.");
    onOpenChange(false);
    if (res.id) router.push(`/obreiros/${res.id}`);
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Novo obreiro">
      <form onSubmit={salvar} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="no-placet">PLACET</Label>
            <Input
              id="no-placet"
              inputMode="numeric"
              value={placet}
              onChange={(e) => setPlacet(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="no-grau">Grau</Label>
            <Select value={grau} onValueChange={setGrau}>
              <SelectTrigger id="no-grau">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {GRAUS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="no-nome">Nome</Label>
          <Input
            id="no-nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="no-rel">Relacionamento</Label>
          <Select value={relId} onValueChange={setRelId}>
            <SelectTrigger id="no-rel">
              <SelectValue placeholder="Selecione…" />
            </SelectTrigger>
            <SelectContent>
              {relacionamentos.map((r) => (
                <SelectItem key={r.id} value={String(r.id)}>
                  {r.label} · {formatBRL(r.mensalidade)}/mês
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="no-contato">Contato</Label>
          <Input
            id="no-contato"
            value={contato}
            onChange={(e) => setContato(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="no-nasc">Nascimento</Label>
            <MaskedInput
              id="no-nasc"
              mask="date"
              value={nascimento}
              onValueChange={setNascimento}
              placeholder="dd/mm/aaaa"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="no-ing">Ingresso</Label>
            <MaskedInput
              id="no-ing"
              mask="date"
              value={ingresso}
              onValueChange={setIngresso}
              placeholder="dd/mm/aaaa"
            />
          </div>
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
            {pending ? "Salvando…" : "Cadastrar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
