/**
 * Competência e datas (ADR-0006).
 * - Competência: string `AAAA-MM` (ordena/compara como texto = cronológico).
 * - Datas de negócio: dia civil ISO `AAAA-MM-DD` (sem hora/fuso).
 * A exibição é sempre pt-BR na borda; o armazenamento é ISO.
 */

const MESES_PT = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** `"2026-07"` é uma competência válida? */
export function isCompetencia(value: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  return true;
}

/** Exibe competência `AAAA-MM` como `"07/2026"`. */
export function formatCompetencia(competencia: string): string {
  const [ano, mes] = competencia.split("-");
  return `${mes}/${ano}`;
}

/** Exibe competência `AAAA-MM` como `"julho/2026"`. */
export function formatCompetenciaLongo(competencia: string): string {
  const [ano, mes] = competencia.split("-");
  return `${MESES_PT[Number(mes) - 1]}/${ano}`;
}

/** Compara duas competências. <0 se a<b, 0 se iguais, >0 se a>b. */
export function compareCompetencia(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Próxima competência de `AAAA-MM` (rola o ano em dezembro). */
export function proximaCompetencia(competencia: string): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const d = mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 };
  return `${d.ano}-${String(d.mes).padStart(2, "0")}`;
}

/** Converte `dd/mm/aaaa` para ISO `aaaa-mm-dd`. Retorna null se inválido. */
export function brDateToISO(input: string): string | null {
  const m = input.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [, dd, mm, aaaa] = m;
  const dia = Number(dd);
  const mesNum = Number(mm);
  if (mesNum < 1 || mesNum > 12 || dia < 1 || dia > 31) return null;
  // valida dia real do mês (ex.: 31/02 inválido)
  const iso = `${aaaa}-${mm}-${dd}`;
  const parsed = new Date(`${iso}T00:00:00`);
  if (
    parsed.getUTCFullYear() !== Number(aaaa) ||
    parsed.getUTCMonth() + 1 !== mesNum ||
    parsed.getUTCDate() !== dia
  ) {
    return null;
  }
  return iso;
}

/** Converte ISO `aaaa-mm-dd` para `dd/mm/aaaa` (exibição). */
export function isoDateToBR(iso: string): string {
  const [aaaa, mm, dd] = iso.split("-");
  return `${dd}/${mm}/${aaaa}`;
}
