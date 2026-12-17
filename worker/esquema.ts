// Tabelas do banco D1. Criadas sozinhas na 1ª requisição (IF NOT EXISTS): não há passo de
// "migração" manual nem no computador nem na Cloudflare.

const TABELAS = [
  `CREATE TABLE IF NOT EXISTS admin (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     senha_hash TEXT NOT NULL,
     senha_sal TEXT NOT NULL,
     iteracoes INTEGER NOT NULL,
     criado_em INTEGER NOT NULL
   )`,
  // guarda o HASH do token: quem ler o banco não consegue usar a sessão
  `CREATE TABLE IF NOT EXISTS sessao (
     token_hash TEXT PRIMARY KEY,
     admin_id INTEGER NOT NULL,
     expira_em INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS anuncio (
     id INTEGER PRIMARY KEY,
     titulo TEXT NOT NULL,
     descricao TEXT NOT NULL DEFAULT '',
     preco TEXT NOT NULL DEFAULT '',
     link TEXT NOT NULL,
     imagem_chave TEXT NOT NULL,
     criado_em INTEGER NOT NULL,
     atualizado_em INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS tentativa_login (
     chave TEXT PRIMARY KEY,
     janela_inicio INTEGER NOT NULL,
     contagem INTEGER NOT NULL
   )`,
];

let pronto: Promise<unknown> | null = null;

/** Garante as tabelas (uma vez por instância do Worker). */
export function garantirEsquema(db: D1Database): Promise<unknown> {
  pronto ??= db.batch(TABELAS.map((sql) => db.prepare(sql))).catch((e: unknown) => {
    pronto = null; // tenta de novo na próxima requisição
    throw e;
  });
  return pronto;
}
