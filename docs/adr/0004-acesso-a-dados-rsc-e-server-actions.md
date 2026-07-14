# Acesso a dados é RSC-first + Server Actions, sem camada REST

As **leituras** acontecem em **Server Components**, que consultam o banco direto via
Drizzle (sem `route.ts`/fetch no meio). As **mutações** acontecem em **Server Actions**
(`"use server"`), chamadas pelos formulários. Não há API REST (`app/api/*`) para o
domínio. Cada action e cada Server Component que dependem de autenticação **validam a
sessão iron-session ali dentro** — nunca confiando só no middleware.

**Contexto / trade-off:** é um app de **um único usuário** (o tesoureiro), sem
consumidores externos previstos — o portal do obreiro e integrações estão explicitamente
fora do MVP. O estilo RSC-first elimina a camada REST inteira: menos boilerplate, tipos
ponta a ponta (o mesmo tipo do Drizzle chega ao componente), e revalidação simples via
`revalidatePath`/`revalidateTag`. Casa com o driver serverless do Neon (cold start baixo).

Consideramos **API routes + TanStack Query** (estilo B). Rejeitado: adiciona uma
fronteira JSON e uma lib de cache no cliente que só se pagam quando há um consumidor
externo da API — que não existe. Se um dia surgir (app móvel, portal do obreiro),
promove-se as queries/actions a `route.ts` sem reescrever o domínio.

**Segurança (CVE-2025-29927):** o middleware do Next **não** é fronteira de
autorização confiável — validar a sessão dentro da server action / Server Component é
obrigatório, não opcional. O estilo RSC-first concentra essa checagem no lugar natural
(início de cada action/loader), reduzindo a chance de esquecer.

**Consequência prática:** o **scroll infinito das Movimentações** é uma Server Action
paginada chamada por um client component — sem lib de data-fetching. A organização de
código segue `db/` central (schema, client, helpers de saldo) + `features/<domínio>/`
(queries, actions, validators).
