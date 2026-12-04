import "server-only";
import { getDocumentProxy } from "unpdf";
import type { TextoPdf } from "@/lib/extrato/tipos";

/** Extrai os pedaços de texto do PDF, com página e posição. Só no servidor. */
export async function extrairTextoPdf(buffer: Uint8Array): Promise<TextoPdf[]> {
  const pdf = await getDocumentProxy(buffer);
  const out: TextoPdf[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const conteudo = await page.getTextContent();
    for (const item of conteudo.items) {
      if (!("str" in item) || item.str.trim() === "") continue;
      out.push({
        pagina: p,
        x: item.transform[4],
        y: item.transform[5],
        texto: item.str,
      });
    }
  }
  if (out.length === 0) {
    throw new Error(
      "O PDF não tem texto (parece imagem/escaneado). Baixe o extrato pelo internet banking em PDF.",
    );
  }
  return out;
}
