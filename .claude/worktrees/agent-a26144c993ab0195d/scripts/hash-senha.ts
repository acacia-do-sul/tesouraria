import { hashSenha } from "../features/auth/password";

/**
 * Gera o hash scrypt de uma senha para colar em TESOUREIRO_SENHA_HASH.
 * Uso: pnpm hash-senha "minha-senha"
 */
async function main() {
  const senha = process.argv[2];
  if (!senha) {
    console.error('Uso: pnpm hash-senha "minha-senha"');
    process.exit(1);
  }
  console.log(await hashSenha(senha));
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
