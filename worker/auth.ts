// Login do admin: senha com PBKDF2 (WebCrypto, sem biblioteca), sessão em cookie HttpOnly,
// limite de tentativas e conferência de origem (CSRF).

const ITERACOES = 100_000;        // máximo aceito pelo PBKDF2 dos Workers
const SESSAO_SEG = 7 * 24 * 3600; // 7 dias
const COOKIE = 'sessao';
const JANELA_MS = 15 * 60 * 1000; // limite de tentativas: 5 erros a cada 15 min
const MAX_ERROS = 5;

const enc = new TextEncoder();

function paraB64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function deB64(t: string): Uint8Array<ArrayBuffer> {
  const s = atob(t);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
function paraHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compara sem "vazar" pelo tempo quantos caracteres batem. */
export function iguaisTempoConstante(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

async function derivar(senha: string, sal: Uint8Array<ArrayBuffer>, iteracoes: number): Promise<string> {
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iteracoes }, chave, 256);
  return paraB64(new Uint8Array(bits));
}

export async function gerarHashSenha(senha: string): Promise<{ hash: string; sal: string; iteracoes: number }> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derivar(senha, sal, ITERACOES), sal: paraB64(sal), iteracoes: ITERACOES };
}

export async function conferirSenha(senha: string, hash: string, sal: string, iteracoes: number): Promise<boolean> {
  return iguaisTempoConstante(await derivar(senha, deB64(sal), iteracoes), hash);
}

/** Hash usado para comparar a senha de um email que não existe (mesmo tempo de resposta). */
export const HASH_FALSO = { hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', sal: 'AAAAAAAAAAAAAAAAAAAAAA==', iteracoes: ITERACOES };

// ---------------------------------------------------------------------- sessão

async function hashToken(token: string): Promise<string> {
  return paraHex(await crypto.subtle.digest('SHA-256', enc.encode(token)));
}

/** Cria a sessão e devolve o cabeçalho Set-Cookie. */
export async function criarSessao(db: D1Database, adminId: number, url: URL): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = paraB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const agora = Date.now();
  await db.batch([
    db.prepare('DELETE FROM sessao WHERE expira_em < ?').bind(agora), // faxina das vencidas
    db.prepare('INSERT INTO sessao (token_hash, admin_id, expira_em) VALUES (?, ?, ?)')
      .bind(await hashToken(token), adminId, agora + SESSAO_SEG * 1000),
  ]);
  return cookie(token, SESSAO_SEG, url);
}

/** Cookie só para o servidor (HttpOnly), nunca enviado por outros sites (SameSite=Strict). */
function cookie(valor: string, maxAge: number, url: URL): string {
  // "Secure" só em https: no computador (http://127.0.0.1) o navegador recusaria o cookie
  const seguro = url.protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${valor}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${seguro}`;
}

function lerCookie(req: Request): string | null {
  const c = req.headers.get('Cookie') ?? '';
  for (const parte of c.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === COOKIE) return v.join('=') || null;
  }
  return null;
}

/** id do admin logado, ou null. */
export async function adminDaSessao(db: D1Database, req: Request): Promise<number | null> {
  const token = lerCookie(req);
  if (!token || token.length > 100) return null;
  const linha = await db.prepare('SELECT admin_id, expira_em FROM sessao WHERE token_hash = ?')
    .bind(await hashToken(token)).first<{ admin_id: number; expira_em: number }>();
  if (!linha || linha.expira_em < Date.now()) return null;
  return linha.admin_id;
}

/** Apaga a sessão atual e devolve o cookie que a remove do navegador. */
export async function encerrarSessao(db: D1Database, req: Request, url: URL): Promise<string> {
  const token = lerCookie(req);
  if (token) await db.prepare('DELETE FROM sessao WHERE token_hash = ?').bind(await hashToken(token)).run();
  return cookie('', 0, url);
}

/** Ao trocar a senha: derruba todas as outras sessões. */
export async function encerrarTodasSessoes(db: D1Database, adminId: number): Promise<void> {
  await db.prepare('DELETE FROM sessao WHERE admin_id = ?').bind(adminId).run();
}

// ---------------------------------------------------------- limite de tentativas

/** true = bloqueado (muitos erros recentes para esta chave). */
export async function bloqueado(db: D1Database, chave: string): Promise<boolean> {
  const l = await db.prepare('SELECT janela_inicio, contagem FROM tentativa_login WHERE chave = ?')
    .bind(chave).first<{ janela_inicio: number; contagem: number }>();
  return !!l && Date.now() - l.janela_inicio < JANELA_MS && l.contagem >= MAX_ERROS;
}

export async function registrarErro(db: D1Database, chave: string): Promise<void> {
  const agora = Date.now();
  // janela vencida → recomeça a contagem; senão soma 1
  await db.prepare(
    `INSERT INTO tentativa_login (chave, janela_inicio, contagem) VALUES (?1, ?2, 1)
     ON CONFLICT(chave) DO UPDATE SET
       contagem = CASE WHEN ?2 - janela_inicio >= ?3 THEN 1 ELSE contagem + 1 END,
       janela_inicio = CASE WHEN ?2 - janela_inicio >= ?3 THEN ?2 ELSE janela_inicio END`,
  ).bind(chave, agora, JANELA_MS).run();
}

export async function limparErros(db: D1Database, chave: string): Promise<void> {
  await db.prepare('DELETE FROM tentativa_login WHERE chave = ?').bind(chave).run();
}

// ------------------------------------------------------------------------ CSRF

/** Pedidos que mudam algo só valem vindos da própria loja (cabeçalho Origin igual). */
export function origemValida(req: Request, url: URL): boolean {
  return req.headers.get('Origin') === url.origin;
}
