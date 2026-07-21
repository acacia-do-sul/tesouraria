"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { KebabMenu } from "@/components/ui/kebab-menu";
import { type CadField, CadModal } from "./cad-modal";

export type CrudConfig<Row extends { id: number }> = {
  novoLabel: string;
  editarLabel: string;
  excluirLabel: string;
  fields: CadField[];
  columns: Column<Row>[];
  searchText: (r: Row) => string;
  /** Rodapé opcional (ex.: linha de total) — recebe as linhas filtradas. */
  footer?: (rows: Row[]) => React.ReactNode;
  toValues: (r: Row) => Record<string, string>;
  toInput: (v: Record<string, string>) => unknown;
  create: (input: unknown) => Promise<{ error?: string }>;
  update: (id: number, input: unknown) => Promise<{ error?: string }>;
  remove: (id: number) => Promise<{ error?: string }>;
};

const emptyValues = (fields: CadField[]) =>
  Object.fromEntries(fields.map((f) => [f.key, ""]));

/** CRUD genérico de cadastro: tabela + Novo/Editar (modal) + Excluir (confirmação). */
export function CadCrud<Row extends { id: number }>({
  config,
  data,
}: {
  config: CrudConfig<Row>;
  data: Row[];
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [confirming, setConfirming] = useState<Row | null>(null);

  const initial = editing
    ? config.toValues(editing)
    : emptyValues(config.fields);

  function novo() {
    setEditing(null);
    setModalOpen(true);
  }

  function editar(row: Row) {
    setEditing(row);
    setModalOpen(true);
  }

  async function salvar(values: Record<string, string>) {
    const input = config.toInput(values);
    const res = editing
      ? await config.update(editing.id, input)
      : await config.create(input);
    if (!res.error) toast.success(editing ? "Alterado." : "Criado.");
    return res;
  }

  async function excluir() {
    if (!confirming) return;
    const res = await config.remove(confirming.id);
    if (res.error) toast.error(res.error);
    else toast.success("Excluído.");
    setConfirming(null);
  }

  return (
    <div className="p-6">
      <DataTable
        columns={config.columns}
        data={data}
        getRowKey={(r) => r.id}
        searchText={config.searchText}
        footer={config.footer}
        toolbar={
          <Button onClick={novo} className="gap-1.5">
            <Plus className="size-4" />
            {config.novoLabel}
          </Button>
        }
        rowActions={(row) => (
          <KebabMenu
            actions={[
              { label: "Editar", onSelect: () => editar(row) },
              {
                label: "Excluir",
                destructive: true,
                onSelect: () => setConfirming(row),
              },
            ]}
          />
        )}
      />

      <CadModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? config.editarLabel : config.novoLabel}
        fields={config.fields}
        initial={initial}
        onSave={salvar}
      />

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(o) => !o && setConfirming(null)}
        destructive
        title={config.excluirLabel}
        description="Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={excluir}
      />
    </div>
  );
}
