"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { KebabMenu } from "@/components/ui/kebab-menu";
import { MaskedInput } from "@/components/ui/masked-input";
import { Modal } from "@/components/ui/modal";

export function KitInteractive() {
  const [data, setData] = useState("");
  const [valor, setValor] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid max-w-sm grid-cols-2 gap-4">
        <label htmlFor="kit-data" className="space-y-1 text-sm">
          <span className="text-muted-foreground">Data (dd/mm/aaaa)</span>
          <MaskedInput
            id="kit-data"
            mask="date"
            value={data}
            onValueChange={setData}
            placeholder="30/06/2026"
          />
        </label>
        <label htmlFor="kit-valor" className="space-y-1 text-sm">
          <span className="text-muted-foreground">Valor (R$)</span>
          <MaskedInput
            id="kit-valor"
            mask="currency"
            value={valor}
            onValueChange={setValor}
            placeholder="0,00"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => setModalOpen(true)}>
          Abrir Modal
        </Button>
        <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
          Ação perigosa
        </Button>
        <KebabMenu
          actions={[
            { label: "Editar", onSelect: () => toast("Editar") },
            {
              label: "Desfazer",
              destructive: true,
              onSelect: () => toast.error("Desfeito"),
            },
          ]}
        />
      </div>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Exemplo de Modal"
        description="Overlay, foco preso, Esc fecha."
        footer={<Button onClick={() => setModalOpen(false)}>Fechar</Button>}
      >
        <p className="text-sm text-muted-foreground">
          Conteúdo do modal (formulário de cadastro, rateio etc.).
        </p>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        destructive
        title="Confirmar ação perigosa?"
        description="Isto simula desfazer uma atribuição ou gerar competência."
        confirmLabel="Sim, confirmar"
        onConfirm={() => toast.success("Confirmado")}
      />
    </div>
  );
}
