"use client";

import { InlineEditField } from "@/components/ui/inline-edit-field";
import { atualizarCampo } from "@/features/obreiros/actions";
import type { CampoEditavel } from "@/features/obreiros/validators";

type Props = {
  id: number;
  grau: string | null;
  status: string;
  contato: string | null;
  nascimento: string | null;
  ingresso: string | null;
};

export function DadosCadastrais({ id, ...o }: Props) {
  const save = (campo: CampoEditavel) => (valor: string | null) =>
    atualizarCampo(id, campo, valor);

  return (
    <div className="rounded-xl border">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Dados cadastrais</h3>
      </div>
      <div className="divide-y px-4 py-1">
        <InlineEditField
          label="Grau"
          value={o.grau}
          type="select"
          options={[
            { value: "Aprendiz", label: "Aprendiz" },
            { value: "Companheiro", label: "Companheiro" },
            { value: "Mestre", label: "Mestre" },
          ]}
          onSave={save("grau")}
        />
        <InlineEditField
          label="Status"
          value={o.status}
          type="select"
          options={[
            { value: "Ativo", label: "Ativo" },
            { value: "Inativo", label: "Inativo" },
          ]}
          onSave={save("status")}
        />
        <InlineEditField
          label="Contato"
          value={o.contato}
          onSave={save("contato")}
        />
        <InlineEditField
          label="Nascimento"
          value={o.nascimento}
          type="date"
          onSave={save("nascimento")}
        />
        <InlineEditField
          label="Ingresso"
          value={o.ingresso}
          type="date"
          onSave={save("ingresso")}
        />
      </div>
    </div>
  );
}
