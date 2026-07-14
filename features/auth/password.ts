import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const KEYLEN = 64;

/**
 * Deriva um hash scrypt da senha, no formato `saltHex:hashHex`.
 * Sem dependência externa (usa node:crypto). Guardado em TESOUREIRO_SENHA_HASH.
 */
export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scryptAsync(senha, salt, KEYLEN)) as Buffer;
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

/** Verifica a senha contra `saltHex:hashHex`, com comparação em tempo constante. */
export async function verifySenha(
  senha: string,
  armazenado: string,
): Promise<boolean> {
  const [saltHex, hashHex] = armazenado.split(":");
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const esperado = Buffer.from(hashHex, "hex");
  const derived = (await scryptAsync(senha, salt, KEYLEN)) as Buffer;
  if (derived.length !== esperado.length) return false;
  return timingSafeEqual(derived, esperado);
}
