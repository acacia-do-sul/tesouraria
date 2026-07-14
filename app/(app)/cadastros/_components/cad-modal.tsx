"use client";

import { useEffect, useState } from "react";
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

export type CadField =
  | { key: string; label: string; type: "text"; placeholder?: string }
  | { key: string; label: string; type: "select"; options: string[] }
  | { key: string; label: string; type: "money" };

type CadModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  fields: CadField[];
  initial: Record<string, string>;
  onSave: (values: Record<string, string>) => Promise<{ error?: string }>;
};

/** Formulário genérico de cadastro (Novo/Editar) num modal. */
export function CadModal({
  open,
  onOpenChange,
  title,
  fields,
  initial,
  onSave,
}: CadModalProps) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reinicia ao (re)abrir
  useEffect(() => {
    if (open) {
      setValues(initial);
      setError(null);
    }
  }, [open]);

  function set(key: string, v: string) {
    setValues((prev) => ({ ...prev, [key]: v }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const res = await onSave(values);
    setPending(false);
    if (res.error) setError(res.error);
    else onOpenChange(false);
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {fields.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`f-${field.key}`}>{field.label}</Label>
            {field.type === "text" ? (
              <Input
                id={`f-${field.key}`}
                value={values[field.key] ?? ""}
                placeholder={field.placeholder}
                onChange={(e) => set(field.key, e.target.value)}
              />
            ) : field.type === "money" ? (
              <MaskedInput
                id={`f-${field.key}`}
                mask="currency"
                value={values[field.key] ?? ""}
                onValueChange={(v) => set(field.key, v)}
                placeholder="0,00"
              />
            ) : (
              <Select
                value={values[field.key] ?? ""}
                onValueChange={(v) => set(field.key, v)}
              >
                <SelectTrigger id={`f-${field.key}`}>
                  <SelectValue placeholder="Selecione…" />
                </SelectTrigger>
                <SelectContent>
                  {field.options.map((opt) => (
                    <SelectItem key={opt} value={opt}>
                      {opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        ))}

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
