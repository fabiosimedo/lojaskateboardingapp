// Endpoints da loja. Públicos: lista de anúncios e imagens. Admin: login, CRUD de anúncios e
// contas de admin (a primeira nasce dos segredos ADMIN_EMAIL / ADMIN_SENHA).

import { LIMITES, MIME, limparTexto, tipoImagem, validarCampos, type CamposAnuncio } from '../src/data/validacaoAnuncio.ts';
import {
  HASH_FALSO, adminDaSessao, bloqueado, conferirSenha, criarSessao, encerrarSessao,
  encerrarTodasSessoes, gerarHashSenha, limparErros, origemValida, registrarErro,
} from './auth.ts';

const SENHA_MIN = 10, SENHA_MAX = 200;

// ------------------------------------------------------------------ respostas

const SEGURANCA = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };

function json(dados: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEGURANCA, ...extra },
  });
}
const erro = (status: number, mensagem: string) => json({ erro: mensagem }, status);

async function lerJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const d: unknown = await req.json();
    return d && typeof d === 'object' ? (d as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------- roteamento

export async function rotear(req: Request, env: Env, url: URL): Promise<Response> {
  const { pathname: p } = url;
  const m = req.method;

  // ---- públicos ----
  if (p === '/api/anuncios' && m === 'GET') return listarPublico(env);
  if (p.startsWith('/img/') && m === 'GET') return imagem(env, p.slice(5));

  if (!p.startsWith('/api/admin/')) return erro(404, 'Não encontrado.');
  // tudo que muda algo precisa vir da própria loja (proteção contra CSRF)
  if (m !== 'GET' && !origemValida(req, url)) return erro(403, 'Origem não permitida.');

  const rota = p.slice('/api/admin/'.length);
  if (rota === 'estado' && m === 'GET') return estado(env, req);
  if (rota === 'login' && m === 'POST') return login(env, req, url);
  if (rota === 'logout' && m === 'POST') {
    return json({ ok: true }, 200, { 'Set-Cookie': await encerrarSessao(env.DB, req, url) });
  }

  // ---- daqui para baixo: só logado ----
  const adminId = await adminDaSessao(env.DB, req);
  if (adminId === null) return erro(401, 'Faça login novamente.');

  if (rota === 'senha' && m === 'POST') return trocarSenha(env, req, url, adminId);
  if (rota === 'anuncios' && m === 'GET') return listarAdmin(env);
  if (rota === 'anuncios' && m === 'POST') return salvarAnuncio(env, req, null);
  const id = /^anuncios\/(\d{1,10})$/.exec(rota)?.[1];
  if (id && m === 'PUT') return salvarAnuncio(env, req, Number(id));
  if (id && m === 'DELETE') return apagarAnuncio(env, Number(id));
  if (rota === 'usuarios' && m === 'GET') return listarAdmins(env, adminId);
  if (rota === 'usuarios' && m === 'POST') return criarAdmin(env, req);
  const uid = /^usuarios\/(\d{1,10})$/.exec(rota)?.[1];
  if (uid && m === 'DELETE') return apagarAdmin(env, Number(uid), adminId);
  return erro(404, 'Não encontrado.');
}

// ------------------------------------------------------------------ públicos

interface LinhaAnuncio {
  id: number; titulo: string; descricao: string; preco: string; link: string; imagem_chave: string;
}

function paraPublico(l: LinhaAnuncio) {
  return { id: String(l.id), titulo: l.titulo, descricao: l.descricao, preco: l.preco, link: l.link, imagem: '/img/' + l.imagem_chave };
}

async function listarPublico(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT id, titulo, descricao, preco, link, imagem_chave FROM anuncio ORDER BY criado_em DESC, id DESC LIMIT 60',
  ).all<LinhaAnuncio>();
  // cache curto: o admin vê a mudança na loja em até 30 s
  return json(results.map(paraPublico), 200, { 'Cache-Control': 'public, max-age=30' });
}

const CHAVE_IMAGEM = /^anuncios\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

async function imagem(env: Env, chave: string): Promise<Response> {
  if (!CHAVE_IMAGEM.test(chave)) return erro(404, 'Imagem não encontrada.');
  const obj = await env.IMAGENS.get(chave);
  if (!obj) return erro(404, 'Imagem não encontrada.');
  const ext = chave.slice(chave.lastIndexOf('.') + 1) as keyof typeof MIME;
  return new Response(obj.body, {
    headers: {
      'Content-Type': MIME[ext],
      // a chave muda a cada upload: pode guardar "para sempre"
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: obj.httpEtag,
      ...SEGURANCA,
    },
  });
}

// -------------------------------------------------------------- conta/login

async function existeAdmin(env: Env): Promise<boolean> {
  return (await env.DB.prepare('SELECT 1 AS x FROM admin LIMIT 1').first()) !== null;
}

async function estado(env: Env, req: Request): Promise<Response> {
  return json({ configurado: await existeAdmin(env), logado: (await adminDaSessao(env.DB, req)) !== null });
}

const emailValido = (e: string) => e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const senhaValida = (s: string) => s.length >= SENHA_MIN && s.length <= SENHA_MAX;

let adminInicial: Promise<void> | null = null;

/**
 * Cria a primeira conta de admin a partir dos segredos ADMIN_EMAIL / ADMIN_SENHA (local: .dev.vars;
 * nuvem: wrangler secret). Só age com o banco SEM nenhum admin: depois disso a senha vale a do
 * banco (trocar o segredo não muda uma conta que já existe).
 */
export function garantirAdminInicial(env: Env): Promise<void> {
  adminInicial ??= (async () => {
    if (await existeAdmin(env)) return;
    const email = limparTexto(env.ADMIN_EMAIL).toLowerCase();
    const senha = env.ADMIN_SENHA ?? '';
    if (!emailValido(email) || !senhaValida(senha)) {
      console.warn('[admin] defina ADMIN_EMAIL e ADMIN_SENHA (mínimo 10 caracteres) para criar a conta');
      return;
    }
    const h = await gerarHashSenha(senha);
    // "WHERE NOT EXISTS": duas instâncias do Worker ao mesmo tempo não criam a conta duas vezes
    await env.DB.prepare(
      `INSERT INTO admin (email, senha_hash, senha_sal, iteracoes, criado_em)
       SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM admin)`,
    ).bind(email, h.hash, h.sal, h.iteracoes, Date.now()).run();
  })().catch((e: unknown) => {
    adminInicial = null; // tenta de novo na próxima requisição
    throw e;
  });
  return adminInicial;
}

async function login(env: Env, req: Request, url: URL): Promise<Response> {
  const d = await lerJson(req);
  const email = limparTexto(d.email).toLowerCase();
  const senha = typeof d.senha === 'string' ? d.senha.slice(0, SENHA_MAX) : '';
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  // duas chaves: por email (protege a conta) e por IP (protege contra varredura)
  const chaves = ['email:' + email, 'ip:' + ip];
  for (const c of chaves) if (await bloqueado(env.DB, c)) return erro(429, 'Muitas tentativas. Espere 15 minutos.');

  const a = await env.DB.prepare('SELECT id, senha_hash, senha_sal, iteracoes FROM admin WHERE email = ?')
    .bind(email).first<{ id: number; senha_hash: string; senha_sal: string; iteracoes: number }>();
  // confere a senha mesmo sem conta (mesmo tempo de resposta: não revela se o email existe)
  const ref = a ? { hash: a.senha_hash, sal: a.senha_sal, iteracoes: a.iteracoes } : HASH_FALSO;
  const ok = await conferirSenha(senha, ref.hash, ref.sal, ref.iteracoes);
  if (!a || !ok) {
    for (const c of chaves) await registrarErro(env.DB, c);
    return erro(401, 'Email ou senha incorretos.');
  }
  for (const c of chaves) await limparErros(env.DB, c);
  return json({ ok: true }, 200, { 'Set-Cookie': await criarSessao(env.DB, a.id, url) });
}

async function trocarSenha(env: Env, req: Request, url: URL, adminId: number): Promise<Response> {
  const d = await lerJson(req);
  const atual = typeof d.atual === 'string' ? d.atual.slice(0, SENHA_MAX) : '';
  const nova = typeof d.nova === 'string' ? d.nova : '';
  const a = await env.DB.prepare('SELECT senha_hash, senha_sal, iteracoes FROM admin WHERE id = ?')
    .bind(adminId).first<{ senha_hash: string; senha_sal: string; iteracoes: number }>();
  if (!a || !(await conferirSenha(atual, a.senha_hash, a.senha_sal, a.iteracoes))) return erro(403, 'Senha atual incorreta.');
  if (!senhaValida(nova)) return erro(400, `A nova senha precisa ter de ${SENHA_MIN} a ${SENHA_MAX} caracteres.`);
  const h = await gerarHashSenha(nova);
  await env.DB.prepare('UPDATE admin SET senha_hash = ?, senha_sal = ?, iteracoes = ? WHERE id = ?')
    .bind(h.hash, h.sal, h.iteracoes, adminId).run();
  // derruba as outras sessões (ex.: um computador esquecido logado) e abre uma nova aqui
  await encerrarTodasSessoes(env.DB, adminId);
  return json({ ok: true }, 200, { 'Set-Cookie': await criarSessao(env.DB, adminId, url) });
}

// ------------------------------------------------------------------ anúncios

async function listarAdmin(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    'SELECT id, titulo, descricao, preco, link, imagem_chave FROM anuncio ORDER BY criado_em DESC, id DESC',
  ).all<LinhaAnuncio>();
  return json(results.map(paraPublico));
}

/** Cria (id = null) ou edita um anúncio. Corpo: multipart com os campos + "imagem". */
async function salvarAnuncio(env: Env, req: Request, id: number | null): Promise<Response> {
  if (Number(req.headers.get('Content-Length') ?? 0) > LIMITES.imagemBytes + 64 * 1024) {
    return erro(413, 'Imagem grande demais (máximo 2 MB).');
  }
  let form: FormData;
  try { form = await req.formData(); } catch { return erro(400, 'Formulário inválido.'); }

  const campos: CamposAnuncio = {
    titulo: limparTexto(form.get('titulo')),
    descricao: limparTexto(form.get('descricao')),
    preco: limparTexto(form.get('preco')),
    link: limparTexto(form.get('link')),
  };
  const erros = validarCampos(campos);
  if (erros.length) return erro(400, erros.join(' '));

  const anterior = id === null ? null
    : await env.DB.prepare('SELECT imagem_chave FROM anuncio WHERE id = ?').bind(id).first<{ imagem_chave: string }>();
  if (id !== null && !anterior) return erro(404, 'Anúncio não encontrado.');

  // imagem: obrigatória ao criar, opcional ao editar
  const arquivo = form.get('imagem');
  let novaChave: string | null = null;
  if (arquivo instanceof File && arquivo.size > 0) {
    if (arquivo.size > LIMITES.imagemBytes) return erro(413, 'Imagem grande demais (máximo 2 MB).');
    const bytes = await arquivo.arrayBuffer();
    const tipo = tipoImagem(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
    if (!tipo) return erro(400, 'A imagem precisa ser JPG, PNG ou WebP.');
    novaChave = `anuncios/${crypto.randomUUID()}.${tipo}`;
    await env.IMAGENS.put(novaChave, bytes, { httpMetadata: { contentType: MIME[tipo] } });
  } else if (id === null) {
    return erro(400, 'Escolha uma imagem para o anúncio.');
  }

  const agora = Date.now();
  if (id === null) {
    await env.DB.prepare(
      `INSERT INTO anuncio (titulo, descricao, preco, link, imagem_chave, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(campos.titulo, campos.descricao, campos.preco, campos.link, novaChave, agora, agora).run();
  } else {
    await env.DB.prepare(
      `UPDATE anuncio SET titulo = ?, descricao = ?, preco = ?, link = ?, imagem_chave = ?, atualizado_em = ? WHERE id = ?`,
    ).bind(campos.titulo, campos.descricao, campos.preco, campos.link, novaChave ?? anterior!.imagem_chave, agora, id).run();
    // a imagem antiga só sai do R2 depois que o banco já aponta para a nova
    if (novaChave && anterior) await env.IMAGENS.delete(anterior.imagem_chave);
  }
  return json({ ok: true });
}

async function apagarAnuncio(env: Env, id: number): Promise<Response> {
  const a = await env.DB.prepare('SELECT imagem_chave FROM anuncio WHERE id = ?').bind(id).first<{ imagem_chave: string }>();
  if (!a) return erro(404, 'Anúncio não encontrado.');
  await env.DB.prepare('DELETE FROM anuncio WHERE id = ?').bind(id).run();
  await env.IMAGENS.delete(a.imagem_chave);
  return json({ ok: true });
}

// ------------------------------------------------------------- contas de admin

async function listarAdmins(env: Env, adminId: number): Promise<Response> {
  const { results } = await env.DB.prepare('SELECT id, email, criado_em FROM admin ORDER BY id')
    .all<{ id: number; email: string; criado_em: number }>();
  return json(results.map((a) => ({ id: String(a.id), email: a.email, criadoEm: a.criado_em, voce: a.id === adminId })));
}

/** Qualquer admin logado pode criar outro (com senha inicial; a pessoa troca depois). */
async function criarAdmin(env: Env, req: Request): Promise<Response> {
  const d = await lerJson(req);
  const email = limparTexto(d.email).toLowerCase();
  const senha = typeof d.senha === 'string' ? d.senha : '';
  if (!emailValido(email)) return erro(400, 'Email inválido.');
  if (!senhaValida(senha)) return erro(400, `A senha precisa ter de ${SENHA_MIN} a ${SENHA_MAX} caracteres.`);
  if (await env.DB.prepare('SELECT 1 AS x FROM admin WHERE email = ?').bind(email).first()) {
    return erro(409, 'Já existe um admin com este email.');
  }
  const h = await gerarHashSenha(senha);
  await env.DB.prepare('INSERT INTO admin (email, senha_hash, senha_sal, iteracoes, criado_em) VALUES (?, ?, ?, ?, ?)')
    .bind(email, h.hash, h.sal, h.iteracoes, Date.now()).run();
  return json({ ok: true });
}

/** Remove outro admin (e derruba as sessões dele). Ninguém remove a própria conta: sempre sobra 1. */
async function apagarAdmin(env: Env, id: number, adminId: number): Promise<Response> {
  if (id === adminId) return erro(400, 'Você não pode remover a sua própria conta.');
  const a = await env.DB.prepare('SELECT 1 AS x FROM admin WHERE id = ?').bind(id).first();
  if (!a) return erro(404, 'Admin não encontrado.');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessao WHERE admin_id = ?').bind(id),
    env.DB.prepare('DELETE FROM admin WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}
