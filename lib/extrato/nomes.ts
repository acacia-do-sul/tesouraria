/**
 * Comparação de nomes/descrições PURA para o import de extrato: o banco escreve
 * nomes sem acento, abreviados ("Guilherme T Ramos Maia") ou cortados ("ROGELIO
 * BAT"), e históricos abreviados ("TAR.MANUT.CTA ATIVA").
 */

// Conectivos e sufixos de razão social não dizem nada sobre quem é quem.
const PALAVRAS_VAZIAS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "e",
  "ltda",
  "eireli",
  "epp",
  "me",
  "sa",
]);
const ABREVIACOES: Record<string, string> = { tar: "tarifa", cta: "conta" };

/** Palavras significativas, sem acento, minúsculas, abreviações expandidas. */
export function tokens(s: string | null | undefined): string[] {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t.length >= 2 && !PALAVRAS_VAZIAS.has(t))
    .map((t) => ABREVIACOES[t] ?? t);
}

/** Mesma palavra, ou uma é o começo da outra (nome cortado: "bat" ~ "batista"). */
function casa(a: string, b: string): boolean {
  return (
    a === b ||
    (a.length >= 3 && b.startsWith(a)) ||
    (b.length >= 3 && a.startsWith(b))
  );
}

function quantasCasam(de: string[], em: string[]): number {
  return de.filter((t) => em.some((u) => casa(t, u))).length;
}

/**
 * O obreiro que pagou, pelo nome que veio no extrato. Exige ≥ 2 palavras em comum
 * e ≥ 60% das palavras do extrato; empate entre obreiros = sem sugestão (melhor
 * não atribuir do que atribuir ao errado).
 */
export function casarObreiro<T extends { nome: string }>(
  nome: string | null,
  obreiros: T[],
): T | null {
  const tn = tokens(nome);
  if (tn.length < 2) return null;
  let melhor: T | null = null;
  let melhorScore = 0;
  let melhorCobertura = 0;
  let empate = false;
  for (const o of obreiros) {
    const to = tokens(o.nome);
    const m = quantasCasam(tn, to);
    if (m < 2) continue;
    const score = m / tn.length;
    if (score < 0.6) continue;
    const cobertura = m / to.length;
    if (
      score > melhorScore ||
      (score === melhorScore && cobertura > melhorCobertura)
    ) {
      melhor = o;
      melhorScore = score;
      melhorCobertura = cobertura;
      empate = false;
    } else if (score === melhorScore && cobertura === melhorCobertura) {
      empate = true;
    }
  }
  return empate ? null : melhor;
}

/**
 * Semelhança 0–1 entre duas descrições (fração das palavras do menor texto que
 * aparecem no outro). Uma palavra só em comum precisa ter ≥ 4 letras.
 */
export function semelhanca(a: string | null, b: string | null): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.length === 0 || tb.length === 0) return 0;
  const [menor, maior] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const comuns = menor.filter((t) => maior.some((u) => casa(t, u)));
  if (comuns.length === 0) return 0;
  if (comuns.length === 1 && comuns[0].length < 4) return 0;
  return comuns.length / menor.length;
}
