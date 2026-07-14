import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/db/client";
import { centrosDeCusto, contas, planoDeContas } from "@/db/schema";

export function listPlano() {
  return db.select().from(planoDeContas).orderBy(asc(planoDeContas.cod));
}

export function listCentros() {
  return db.select().from(centrosDeCusto).orderBy(asc(centrosDeCusto.nome));
}

export function listContas() {
  return db.select().from(contas).orderBy(asc(contas.nome));
}

export type PlanoRow = Awaited<ReturnType<typeof listPlano>>[number];
export type CentroRow = Awaited<ReturnType<typeof listCentros>>[number];
export type ContaRow = Awaited<ReturnType<typeof listContas>>[number];
