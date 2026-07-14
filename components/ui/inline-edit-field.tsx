"use client";

import { Check, Pencil, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MaskedInput } from "@/components/ui/masked-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { brDateToISO, isoDateToBR } from "@/lib/dates";

type Option = { value: string; label: string };

type InlineEditFieldProps = {
  label: string;
  value: string | null;
  type?: "text" | "select" | "date";
  options?: Option[];
  placeholder?: string;
  onSave: (value: string | null) => Promise<{ error?: string }>;
};

/** Campo com edição in-place: exibe valor + ✎; ao editar, input/select + ✓/✕. */
export function InlineEditField({
  label,
  value,
  type = "text",
  options,
  placeholder,
  onSave,
}: InlineEditFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function abrir() {
    setDraft(type === "date" ? (value ? isoDateToBR(value) : "") : (value ?? ""));
    setError(null);
    setEditing(true);
  }

  async function salvar() {
    let out: string | null = draft.trim() === "" ? null : draft;
    if (type === "date" && out) {
      const iso = brDateToISO(out);
      if (!iso) {
        setError("Data inválida");
        return;
      }
      out = iso;
    }
    setPending(true);
    const res = await onSave(out);
    setPending(false);
    if (res.error) setError(res.error);
    else setEditing(false);
  }

  const display =
    type === "select"
      ? (options?.find((o) => o.value === value)?.label ?? value)
      : type === "date"
        ? value
          ? isoDateToBR(value)
          : null
        : value;

  if (!editing) {
    return (
      <div className="group flex items-center gap-2 py-1.5">
        <span className="w-28 shrink-0 text-xs text-muted-foreground">
          {label}
        </span>
        <span className="flex-1 text-sm">
          {display || <span className="text-muted-foreground">—</span>}
        </span>
        <button
          type="button"
          onClick={abrir}
          className="flex items-center gap-1 text-xs text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
        >
          <Pencil className="size-3" /> editar
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 py-1.5">
      <span className="w-28 shrink-0 text-xs text-muted-foreground">
        {label}
      </span>
      <div className="flex-1">
        {type === "select" && options ? (
          <Select value={draft} onValueChange={setDraft}>
            <SelectTrigger className="h-8">
              <SelectValue placeholder="Selecione…" />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : type === "date" ? (
          <MaskedInput
            mask="date"
            value={draft}
            onValueChange={setDraft}
            placeholder="dd/mm/aaaa"
            className="h-8"
          />
        ) : (
          <Input
            value={draft}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            className="h-8"
            // biome-ignore lint/a11y/noAutofocus: foco ao abrir a edição inline
            autoFocus
          />
        )}
        {error ? <p className="mt-1 text-xs text-deve">{error}</p> : null}
      </div>
      <Button
        type="button"
        size="icon"
        className="size-8"
        disabled={pending}
        onClick={salvar}
      >
        <Check className="size-4" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-8"
        onClick={() => setEditing(false)}
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
