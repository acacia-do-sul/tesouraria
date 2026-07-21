import {
  type CadastrosParsed,
  fingerprintMov,
  type MovParsed,
  normalizarTexto,
  type TipoPlano,
} from "@/lib/planilha";

/**
 * Montagem PURA da prévia de importação (ticket 08): dado o que foi lido da
 * planilha e um retrato do banco, decide o veredito de cada linha SEM gravar
 * nada. As regras vêm do issue 14 / ADR-0007:
 *  - dedup por impressão digital COM CONTAGEM (3 na planilha, 2 no banco → 1 nova);
 *  - cadastro criar-se-faltar por chave natural; divergência = "App vence";
 *  - atribuição só para lançamento novo com pagador resolvido.
 * A gravação (lote) é o ticket 09.
 */

/** Retrato do banco necessário para a prévia (montado pela camada de dados). */
export type SnapshotBanco = {
  /** Impressões digitais das movimentações já existentes (para dedup). */
  fingerprints: string[];
  centros: string[];
  contas: string[];
  planos: { cod: string; nome: string }[];
  obreiros: { placet: number; nome: string }[];
};

export type StatusMov = "novo" | "novo_cad" | "pular" | "filtrado";

export type PreviaMov = {
  data: string | null;
  tipo: string;
  valor: number;
  descricao: string | null;
  conta: string | null;
  plano: string | null;
  planoCod: string | null;
  status: StatusMov;
  atribuicao: string | null;
  /** PLACET do obreiro que receberá a atribuição (só em linha nova resolvida). */
  pagadorPlacet: number | null;
  aviso: string | null;
};

export type StatusCad = "criar" | "app-vence";
export type TipoCad =
  | "Obreiro"
  | "Plano de contas"
  | "Conta"
  | "Centro de custo";

/**
 * Origem estruturada de uma linha de cadastro — o que a gravação (ticket 09)
 * precisa para inserir. Anda junto com a linha de exibição para garantir que o
 * que é gravado é exatamente o que a prévia mostrou (mesma ordem, mesmo índice).
 */
export type FonteCad =
  | { kind: "centro"; nome: string }
  | { kind: "conta"; nome: string }
  | { kind: "plano"; cod: string; nome: string; tipo: TipoPlano }
  | {
      kind: "obreiro";
      placet: number;
      nome: string;
      codRelacionamento: number;
    };

export type PreviaCad = {
  tipo: TipoCad;
  chave: string;
  cria: string;
  status: StatusCad;
  aviso: string | null;
  fonte: FonteCad;
};

export type ContadoresPrevia = {
  novos: number;
  atribuidas: number;
  cadastros: number;
  duplicadas: number;
  filtrados: number;
  avisos: number;
};

export type Previa = {
  movimentacoes: PreviaMov[];
  cadastros: PreviaCad[];
  contadores: ContadoresPrevia;
};

/** Resolve o pagador ("Obreiro/Fornecedor") a um obreiro por PLACET ou nome. */
function resolverPagador(
  pagador: string | null,
  porPlacet: Map<number, string>,
  porNome: Map<string, number>,
): { placet: number; nome: string } | null {
  if (!pagador) return null;
  const comoNumero = Number(pagador.replace(/\D/g, ""));
  if (porPlacet.has(comoNumero)) {
    return { placet: comoNumero, nome: porPlacet.get(comoNumero) as string };
  }
  const placet = porNome.get(normalizarTexto(pagador));
  if (placet != null) return { placet, nome: porPlacet.get(placet) as string };
  return null;
}

function montarCadastros(
  cad: CadastrosParsed,
  snap: SnapshotBanco,
): { cadastros: PreviaCad[]; obreirosNovos: Set<number> } {
  const cadastros: PreviaCad[] = [];
  const obreirosNovos = new Set<number>();

  const centrosBanco = new Set(snap.centros.map(normalizarTexto));
  for (const nome of dedupePorChave(cad.centros, normalizarTexto)) {
    if (!centrosBanco.has(normalizarTexto(nome))) {
      cadastros.push({
        tipo: "Centro de custo",
        chave: "—",
        cria: nome,
        status: "criar",
        aviso: null,
        fonte: { kind: "centro", nome },
      });
    }
  }

  const contasBanco = new Set(snap.contas.map(normalizarTexto));
  for (const nome of dedupePorChave(cad.contas, normalizarTexto)) {
    if (!contasBanco.has(normalizarTexto(nome))) {
      cadastros.push({
        tipo: "Conta",
        chave: nome,
        cria: nome,
        status: "criar",
        aviso: null,
        fonte: { kind: "conta", nome },
      });
    }
  }

  const planoBanco = new Map(snap.planos.map((p) => [p.cod, p.nome]));
  for (const p of dedupePorChave(cad.planos, (x) => x.cod)) {
    const existente = planoBanco.get(p.cod);
    const fonte: FonteCad = {
      kind: "plano",
      cod: p.cod,
      nome: p.nome,
      tipo: p.tipo,
    };
    if (existente == null) {
      cadastros.push({
        tipo: "Plano de contas",
        chave: p.cod,
        cria: `${p.nome} · ${p.tipo}`,
        status: "criar",
        aviso: null,
        fonte,
      });
    } else if (normalizarTexto(existente) !== normalizarTexto(p.nome)) {
      cadastros.push({
        tipo: "Plano de contas",
        chave: p.cod,
        cria: p.nome,
        status: "app-vence",
        aviso: `Já existe como “${existente}” — app vence, nada muda`,
        fonte,
      });
    }
  }

  const obreiroBanco = new Map(snap.obreiros.map((o) => [o.placet, o.nome]));
  for (const o of dedupePorChave(cad.obreiros, (x) => String(x.placet))) {
    const existente = obreiroBanco.get(o.placet);
    const fonte: FonteCad = {
      kind: "obreiro",
      placet: o.placet,
      nome: o.nome,
      codRelacionamento: o.codRelacionamento,
    };
    if (existente == null) {
      obreirosNovos.add(o.placet);
      cadastros.push({
        tipo: "Obreiro",
        chave: `PLACET ${o.placet}`,
        cria: o.nome,
        status: "criar",
        aviso: null,
        fonte,
      });
    } else if (normalizarTexto(existente) !== normalizarTexto(o.nome)) {
      cadastros.push({
        tipo: "Obreiro",
        chave: `PLACET ${o.placet}`,
        cria: o.nome,
        status: "app-vence",
        aviso: `Já existe como “${existente}” — app vence, nada muda`,
        fonte,
      });
    }
  }

  return { cadastros, obreirosNovos };
}

/** Remove repetidos por uma chave, preservando a ordem da 1ª ocorrência. */
function dedupePorChave<T>(itens: T[], chave: (x: T) => string): T[] {
  const vistos = new Set<string>();
  const out: T[] = [];
  for (const it of itens) {
    const k = chave(it);
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(it);
  }
  return out;
}

export function montarPrevia(
  movs: MovParsed[],
  cad: CadastrosParsed,
  snap: SnapshotBanco,
): Previa {
  const { cadastros, obreirosNovos } = montarCadastros(cad, snap);

  // obreiros que existirão após o import (do banco + criados) para atribuição
  const porPlacet = new Map(snap.obreiros.map((o) => [o.placet, o.nome]));
  for (const o of cad.obreiros) {
    if (!porPlacet.has(o.placet)) porPlacet.set(o.placet, o.nome);
  }
  const porNome = new Map(
    [...porPlacet].map(([placet, nome]) => [normalizarTexto(nome), placet]),
  );

  // multiconjunto de impressões digitais do banco (dedup com contagem)
  const restantes = new Map<string, number>();
  for (const fp of snap.fingerprints) {
    restantes.set(fp, (restantes.get(fp) ?? 0) + 1);
  }

  const movimentacoes: PreviaMov[] = movs.map((m) => {
    if (m.marcador) {
      return {
        data: m.data,
        tipo: m.tipo,
        valor: m.valor,
        descricao: m.descricao,
        conta: m.conta,
        plano: m.plano,
        planoCod: m.planoCod,
        status: "filtrado",
        atribuicao: null,
        pagadorPlacet: null,
        aviso: null,
      };
    }

    const fp = fingerprintMov(m);
    const disponivel = restantes.get(fp) ?? 0;
    if (disponivel > 0) {
      restantes.set(fp, disponivel - 1);
      return {
        data: m.data,
        tipo: m.tipo,
        valor: m.valor,
        descricao: m.descricao,
        conta: m.conta,
        plano: m.plano,
        planoCod: m.planoCod,
        status: "pular",
        atribuicao: null,
        pagadorPlacet: null,
        aviso: null,
      };
    }

    // lançamento novo → tenta atribuir ao pagador
    let atribuicao: string | null = null;
    let pagadorPlacet: number | null = null;
    let aviso: string | null = null;
    let status: StatusMov = "novo";
    if (m.pagador) {
      const obreiro = resolverPagador(m.pagador, porPlacet, porNome);
      if (obreiro) {
        atribuicao = `${obreiro.nome} · ${obreiro.placet}`;
        pagadorPlacet = obreiro.placet;
        if (obreirosNovos.has(obreiro.placet)) status = "novo_cad";
      } else {
        aviso = `Pagador “${m.pagador}” não bate com nenhum obreiro → entra sem atribuição`;
      }
    }

    return {
      data: m.data,
      tipo: m.tipo,
      valor: m.valor,
      descricao: m.descricao,
      conta: m.conta,
      plano: m.plano,
      planoCod: m.planoCod,
      status,
      atribuicao,
      pagadorPlacet,
      aviso,
    };
  });

  const novos = movimentacoes.filter(
    (m) => m.status === "novo" || m.status === "novo_cad",
  );
  const contadores: ContadoresPrevia = {
    novos: novos.length,
    atribuidas: novos.filter((m) => m.atribuicao != null).length,
    cadastros: cadastros.filter((c) => c.status === "criar").length,
    duplicadas: movimentacoes.filter((m) => m.status === "pular").length,
    filtrados: movimentacoes.filter((m) => m.status === "filtrado").length,
    avisos:
      movimentacoes.filter((m) => m.aviso != null).length +
      cadastros.filter((c) => c.aviso != null).length,
  };

  return { movimentacoes, cadastros, contadores };
}
