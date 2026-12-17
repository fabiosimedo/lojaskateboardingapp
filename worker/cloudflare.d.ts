// Tipos mínimos dos serviços da Cloudflare usados pelo Worker (só os métodos que usamos).
// Escritos à mão para não instalar @cloudflare/workers-types, que brigaria com os tipos do
// navegador (DOM) no tsconfig único do projeto.

interface D1Result<T> { results: T[] }

interface D1PreparedStatement {
  bind(...valores: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(comandos: D1PreparedStatement[]): Promise<unknown[]>;
}

interface R2HTTPMetadata { contentType?: string; cacheControl?: string }

interface R2ObjectBody {
  body: ReadableStream;
  httpEtag: string;
  httpMetadata?: R2HTTPMetadata;
}

interface R2Bucket {
  put(chave: string, valor: ArrayBuffer, opcoes?: { httpMetadata?: R2HTTPMetadata }): Promise<unknown>;
  get(chave: string): Promise<R2ObjectBody | null>;
  delete(chave: string): Promise<void>;
}

/** Serviços ligados ao Worker (nomes iguais aos do wrangler.jsonc). */
interface Env {
  DB: D1Database;
  IMAGENS: R2Bucket;
  /** Primeira conta de admin, criada sozinha com o banco vazio (.dev.vars / wrangler secret). */
  ADMIN_EMAIL?: string;
  ADMIN_SENHA?: string;
}
