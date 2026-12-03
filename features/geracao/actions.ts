"use server";

import { desc, eq, inArray, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  agendamentos,
  geracoes,
  mensalidades,
  obreiros,
  relacionamentos,
  type SnapshotGeracao,
} from "@/db/schema";
import { diffCampos } from "@/features/auditoria/diff";
import { registrarAuditoria } from "@/features/auditoria/registrar";
import { requireSession } from "@/features/auth/guard";
import { formatBRL } from "@/lib/money";
import { planejarGeracao } from "./planejar";
import { carregarDadosGeracao } from "./queries";
import { gerarSchema, precoSchema } from "./validators";

const INVALIDO = "Dados inválidos";

/** Edita a grade de preços (§5). O reajuste só afeta gerações FUTURAS (congelamento, §4.2). */
export async function atualizarPreco(
  id: number,
  input: unknown,
): Promise<{ error?: string }> {
  const { email } = await requireSession();
  const p = precoSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const novo = { loja: p.data.loja, agape: p.data.agape, festa: p.data.festa };
  await db.transaction(async (tx) => {
    const [antes] = await tx
      .select()
      .from(relacionamentos)
      .where(eq(relacionamentos.id, id));
    if (!antes) return;
    const diff = diffCampos(antes, novo);
    if (!diff) return; // nada mudou — nem grava, nem loga
    await tx
      .update(relacionamentos)
      .set(novo)
      .where(eq(relacionamentos.id, id));
    const partes = Object.keys(diff.depois).map(
      (k) =>
        `${k} ${formatBRL(diff.antes[k] as number)} → ${formatBRL(diff.depois[k] as number)}`,
    );
    await registrarAuditoria(tx, {
      por: email,
      acao: "preco.alterar",
      entidade: "relacionamento",
      entidadeId: id,
      resumo: `Preço de "${antes.label}": ${partes.join(", ")}`,
      detalhes: diff,
    });
  });
  revalidatePath("/logs");
  // A grade muda mensalidades FUTURAS e o valor exibido nos selects de obreiros.
  revalidatePath("/geracao");
  revalidatePath("/obreiros");
  return {};
}

export type GerarResult = {
  error?: string;
  nObreiros?: number;
  total?: number;
};

/**
 * Geração idempotente da competência `C` (spec §4.3). Tudo numa transação:
 *  1. Se `C` já foi gerada → aborta (não duplica).
 *  2. Promove agendamentos `efetivo_em ≤ C` não aplicados (trocar / inativar) e marca `aplicado_em`.
 *  3. Cria 1 mensalidade por obreiro Ativo sem mensalidade em `C`, com componentes CONGELADOS.
 *  4. Registra a geração.
 *
 * Idempotência em três camadas: (a) checagem de `geracoes` dentro da transação;
 * (b) `unique(competencia)` em `geracoes`; (c) `unique(obreiro_id, competencia)` em
 * `mensalidades`. Qualquer corrida perde no commit e não duplica.
 */
export async function gerarCompetencia(input: unknown): Promise<GerarResult> {
  const { email } = await requireSession();
  const p = gerarSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const competencia = p.data.competencia;
  const por = email ?? "Tesoureiro";

  try {
    const resultado = await db.transaction(async (tx) => {
      // 1. Idempotência: aborta se a competência já foi gerada.
      const [existente] = await tx
        .select({ id: geracoes.id })
        .from(geracoes)
        .where(eq(geracoes.competencia, competencia))
        .limit(1);
      if (existente) return { jaGerada: true as const };

      // 2. Carrega dados e planeja (lógica pura) — na mesma transação.
      const dados = await carregarDadosGeracao(tx, competencia);
      const plano = planejarGeracao(dados);

      // 3. Promove os agendamentos que entram, guardando o estado ANTERIOR de cada
      //    obreiro alterado (snapshot) para permitir desfazer a geração.
      const agora = new Date();
      const estadoOriginal = new Map(dados.obreiros.map((o) => [o.id, o]));
      const snapshot: SnapshotGeracao = plano.promocoes.flatMap((promo) => {
        const o = estadoOriginal.get(promo.obreiroId);
        return o
          ? [
              {
                agendamentoId: promo.agendamentoId,
                obreiroId: promo.obreiroId,
                tipo: promo.tipo,
                relacionamentoIdAntes: o.relacionamentoId,
                statusAntes: o.status,
              },
            ]
          : [];
      });
      for (const promo of plano.promocoes) {
        if (promo.tipo === "inativar") {
          await tx
            .update(obreiros)
            .set({ status: "Inativo" })
            .where(eq(obreiros.id, promo.obreiroId));
        } else if (promo.novoRelacionamentoId != null) {
          await tx
            .update(obreiros)
            .set({ relacionamentoId: promo.novoRelacionamentoId })
            .where(eq(obreiros.id, promo.obreiroId));
        }
        await tx
          .update(agendamentos)
          .set({ aplicadoEm: agora })
          .where(eq(agendamentos.id, promo.agendamentoId));
      }

      // 4. Cria as mensalidades com componentes congelados.
      if (plano.mensalidades.length > 0) {
        await tx.insert(mensalidades).values(
          plano.mensalidades.map((m) => ({
            obreiroId: m.obreiroId,
            competencia,
            valor: m.valor,
            loja: m.loja,
            agape: m.agape,
            festa: m.festa,
            geradaEm: agora,
          })),
        );
      }

      // 5. Só a última geração pode ser desfeita: as anteriores perdem o snapshot.
      await tx
        .update(geracoes)
        .set({ snapshot: null })
        .where(isNotNull(geracoes.snapshot));

      // 6. Registra a geração (com o snapshot) e o log.
      const [g] = await tx
        .insert(geracoes)
        .values({
          competencia,
          geradaEm: agora,
          por,
          nObreiros: plano.nObreiros,
          total: plano.total,
          snapshot,
        })
        .returning({ id: geracoes.id });
      await registrarAuditoria(tx, {
        por,
        acao: "geracao.gerar",
        entidade: "geracao",
        entidadeId: g.id,
        resumo: `Gerou ${competencia}: ${plano.nObreiros} mensalidade(s), total ${formatBRL(plano.total)}${
          snapshot.length > 0
            ? `, ${snapshot.length} mudança(s) agendada(s) aplicada(s)`
            : ""
        }`,
        detalhes: {
          competencia,
          nObreiros: plano.nObreiros,
          total: plano.total,
          promocoes: snapshot,
        },
      });

      return {
        jaGerada: false as const,
        nObreiros: plano.nObreiros,
        total: plano.total,
      };
    });

    if (resultado.jaGerada) {
      return { error: "Competência já gerada — não duplica." };
    }
    revalidatePath("/geracao");
    revalidatePath("/obreiros");
    revalidatePath("/logs");
    return { nObreiros: resultado.nObreiros, total: resultado.total };
  } catch (e) {
    // Corrida perdida numa unique constraint = já gerada por outra chamada.
    if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
      return { error: "Competência já gerada — não duplica." };
    }
    return { error: "Não foi possível gerar a competência." };
  }
}

export type DesfazerGeracaoResult = {
  error?: string;
  nMensalidades?: number;
  nObreirosRestaurados?: number;
};

/**
 * Desfaz a ÚLTIMA geração (spec auditoria-e-rollback). Tudo numa transação:
 *  1. Confere que `C` é a última competência gerada e tem snapshot.
 *  2. Restaura relacionamento/status dos obreiros alterados pela geração.
 *  3. Devolve os agendamentos aplicados para pendentes.
 *  4. Apaga as mensalidades de `C` e o registro da geração (o histórico fica no log).
 */
export async function desfazerGeracao(
  input: unknown,
): Promise<DesfazerGeracaoResult> {
  const { email } = await requireSession();
  const p = gerarSchema.safeParse(input);
  if (!p.success) return { error: p.error.issues[0]?.message ?? INVALIDO };
  const competencia = p.data.competencia;

  try {
    const r: DesfazerGeracaoResult = await db.transaction(async (tx) => {
      const [ultima] = await tx
        .select()
        .from(geracoes)
        .orderBy(desc(geracoes.competencia))
        .limit(1);
      if (!ultima || ultima.competencia !== competencia) {
        return { error: "Só a última competência gerada pode ser desfeita." };
      }
      if (!ultima.snapshot) {
        return {
          error:
            "Esta geração não guardou o estado anterior dos obreiros e não pode ser desfeita.",
        };
      }
      const snapshot = ultima.snapshot;

      // Um obreiro pode ter tido mais de uma promoção: todas guardam o MESMO estado
      // original (de antes da geração), então restaurar qualquer uma basta.
      const porObreiro = new Map(snapshot.map((s) => [s.obreiroId, s]));
      for (const s of porObreiro.values()) {
        await tx
          .update(obreiros)
          .set({
            relacionamentoId: s.relacionamentoIdAntes,
            status: s.statusAntes,
          })
          .where(eq(obreiros.id, s.obreiroId));
      }
      if (snapshot.length > 0) {
        await tx
          .update(agendamentos)
          .set({ aplicadoEm: null })
          .where(
            inArray(
              agendamentos.id,
              snapshot.map((s) => s.agendamentoId),
            ),
          );
      }

      const apagadas = await tx
        .delete(mensalidades)
        .where(eq(mensalidades.competencia, competencia))
        .returning({ id: mensalidades.id });
      await tx.delete(geracoes).where(eq(geracoes.id, ultima.id));

      await registrarAuditoria(tx, {
        por: email,
        acao: "geracao.desfazer",
        entidade: "geracao",
        entidadeId: ultima.id,
        resumo: `Desfez a geração de ${competencia}: ${apagadas.length} mensalidade(s) apagada(s) (total ${formatBRL(ultima.total)})${
          porObreiro.size > 0
            ? `, ${porObreiro.size} obreiro(s) restaurado(s)`
            : ""
        }`,
        detalhes: {
          competencia,
          geracao: {
            geradaEm: ultima.geradaEm,
            por: ultima.por,
            nObreiros: ultima.nObreiros,
            total: ultima.total,
          },
          mensalidadesApagadas: apagadas.length,
          obreirosRestaurados: snapshot,
        },
      });

      return {
        nMensalidades: apagadas.length,
        nObreirosRestaurados: porObreiro.size,
      };
    });

    if (!r.error) {
      revalidatePath("/geracao");
      revalidatePath("/obreiros");
      revalidatePath("/logs");
    }
    return r;
  } catch {
    return { error: "Não foi possível desfazer a geração." };
  }
}
