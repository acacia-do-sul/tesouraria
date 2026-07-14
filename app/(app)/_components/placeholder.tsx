/** Placeholder de tela ainda não implementada (será substituída pelo seu ticket). */
export function Placeholder({
  titulo,
  ticket,
}: {
  titulo: string;
  ticket: string;
}) {
  return (
    <div className="mx-auto w-full max-w-2xl p-8">
      <h2 className="text-2xl font-semibold tracking-tight">{titulo}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Em breve — implementado no {ticket}.
      </p>
    </div>
  );
}
