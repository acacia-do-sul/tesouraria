/**
 * Lógica PURA da auditoria: compara dois estados de um registro e devolve só os
 * campos que mudaram. Mantém o log pequeno (só o que importa) e legível.
 */

export type Diff = {
  antes: Record<string, unknown>;
  depois: Record<string, unknown>;
};

function igual(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/**
 * Campos de `depois` cujo valor difere de `antes`. Campos ausentes em `depois` não
 * são comparados (updates parciais). Retorna null quando nada mudou.
 */
export function diffCampos(
  antes: Record<string, unknown>,
  depois: Record<string, unknown>,
): Diff | null {
  const a: Record<string, unknown> = {};
  const d: Record<string, unknown> = {};
  for (const k of Object.keys(depois)) {
    if (!igual(antes[k], depois[k])) {
      a[k] = antes[k] ?? null;
      d[k] = depois[k] ?? null;
    }
  }
  return Object.keys(d).length === 0 ? null : { antes: a, depois: d };
}
