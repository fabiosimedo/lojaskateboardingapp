// Página de administração da loja (/admin): login, anúncios do telão, admins e senha.
// TypeScript puro (sem three.js): carrega rápido no celular. Os textos digitados entram na
// página só como texto (textContent), nunca como HTML.

import type { Anuncio } from '../data/anuncios.ts';
import { LIMITES, limparTexto, validarCampos } from '../data/validacaoAnuncio.ts';
import { PX_A, PX_L, desenharCelula, type FotoCelula } from '../loja/desenhoCelula.ts';
import { ErroApi, api, type ContaAdmin } from './api.ts';

const app = document.getElementById('app')!;
const SENHA_MIN = 10;

// ------------------------------------------------------------------ utilitários

type Filho = Node | string | null | false | undefined;
/** Cria um elemento: h('button', { className: 'principal', onclick }, 'Salvar'). */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {}, ...filhos: Filho[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  for (const f of filhos) if (f) e.append(f);
  return e;
}

function mostrar(...conteudo: Filho[]): void {
  app.replaceChildren(...conteudo.filter((c): c is Node | string => !!c));
  window.scrollTo(0, 0);
}

/** Campo com rótulo (e contador de caracteres, se tiver limite). */
function campo(rotulo: string, input: HTMLInputElement | HTMLTextAreaElement, limite?: number): HTMLElement {
  const id = 'c' + Math.random().toString(36).slice(2);
  input.id = id;
  const lbl = h('label', { htmlFor: id }, rotulo);
  if (limite) {
    input.maxLength = limite;
    const cont = h('span', { className: 'contador' });
    const atualizar = () => { cont.textContent = `${input.value.length}/${limite}`; };
    input.addEventListener('input', atualizar);
    atualizar();
    lbl.append(cont);
  }
  return h('div', {}, lbl, input);
}

/** Roda uma ação com o botão travado e a mensagem de erro no lugar certo. */
async function executar(botao: HTMLButtonElement, saida: HTMLElement, fn: () => Promise<void>): Promise<void> {
  botao.disabled = true;
  saida.className = 'erro';
  saida.textContent = '';
  try {
    await fn();
  } catch (e) {
    if (e instanceof ErroApi && e.status === 401) { await iniciar(); return; } // sessão venceu
    saida.textContent = e instanceof Error ? e.message : 'Algo deu errado.';
  } finally {
    botao.disabled = false;
  }
}

// ------------------------------------------------------------------ telas

async function iniciar(): Promise<void> {
  try {
    const est = await api.estado();
    if (!est.configurado) telaSemConta();
    else if (!est.logado) telaLogin();
    else await telaAnuncios();
  } catch (e) {
    mostrar(h('div', { className: 'cartao estreito' },
      h('h1', {}, 'Admin da loja'),
      h('p', { className: 'erro' }, e instanceof Error ? e.message : 'Servidor indisponível.'),
      h('button', { onclick: () => void iniciar() }, 'Tentar de novo')));
  }
}

/** Banco sem nenhum admin: a conta nasce dos segredos do servidor, não desta página. */
function telaSemConta(): void {
  mostrar(h('div', { className: 'cartao estreito' },
    h('h1', {}, 'Admin da loja'),
    h('p', {}, 'Ainda não existe conta de administrador.'),
    h('p', { className: 'dica' },
      'Defina os segredos ADMIN_EMAIL e ADMIN_SENHA no servidor (no computador: arquivo .dev.vars; ',
      'na Cloudflare: wrangler secret put) e recarregue esta página.'),
    h('button', { onclick: () => void iniciar() }, 'Recarregar')));
}

function telaLogin(): void {
  const email = h('input', { type: 'email', autocomplete: 'username', required: true });
  const senha = h('input', { type: 'password', autocomplete: 'current-password', required: true });
  const botao = h('button', { className: 'principal', type: 'submit' }, 'Entrar');
  const saida = h('p', { className: 'erro' });
  const form = h('form', { className: 'cartao estreito' },
    h('h1', {}, 'Admin da loja'),
    campo('Email', email), campo('Senha', senha),
    h('div', { className: 'linha' }, botao), saida);
  form.onsubmit = (ev) => {
    ev.preventDefault();
    void executar(botao, saida, async () => {
      await api.login(email.value.trim(), senha.value);
      await telaAnuncios();
    });
  };
  mostrar(form);
  email.focus();
}

function topo(titulo: string, ...acoes: HTMLElement[]): HTMLElement {
  return h('div', { className: 'topo' }, h('h1', {}, titulo), h('div', { className: 'acoes' }, ...acoes));
}

async function telaAnuncios(aviso?: string): Promise<void> {
  const lista = await api.listar();
  const sair = h('button', {}, 'Sair');
  sair.onclick = async () => { await api.logout().catch(() => undefined); telaLogin(); };
  const novo = h('button', { className: 'principal', onclick: () => telaFormulario(null) }, '+ Novo anúncio');
  const senha = h('button', { onclick: telaSenha }, 'Trocar senha');
  const admins = h('button', { onclick: () => void telaAdmins() }, 'Admins');

  const grade = h('div', { className: 'grade' });
  for (const a of lista) grade.append(cartaoAnuncio(a));

  mostrar(
    topo('Anúncios do telão', novo, admins, senha, sair),
    h('p', { className: 'dica' },
      `${lista.length} anúncio(s). O telão mostra 6 por página, os mais recentes primeiro. `,
      h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Abrir a loja ›')),
    aviso ? h('p', { className: 'ok' }, aviso) : null,
    lista.length ? grade : h('div', { className: 'vazio' }, 'Nenhum anúncio ainda. Clique em "+ Novo anúncio".'),
  );
}

function cartaoAnuncio(a: Anuncio): HTMLElement {
  const editar = h('button', { onclick: () => telaFormulario(a) }, 'Editar');
  const remover = h('button', { className: 'perigo' }, 'Remover');
  const saida = h('p', { className: 'erro' });
  remover.onclick = () => {
    if (!confirm(`Remover o anúncio "${a.titulo}"? Isso não pode ser desfeito.`)) return;
    void executar(remover, saida, async () => {
      await api.apagar(a.id);
      await telaAnuncios('Anúncio removido.');
    });
  };
  return h('div', { className: 'anuncio' },
    h('img', { src: a.imagem ?? '', alt: '', loading: 'lazy' }),
    h('div', { className: 'info' },
      h('div', { className: 'titulo' }, a.titulo),
      a.preco ? h('div', { className: 'preco' }, a.preco) : null,
      a.descricao ? h('div', { className: 'desc' }, a.descricao) : null,
      h('div', { className: 'linha' }, editar, remover), saida));
}

// ------------------------------------------------------------- formulário

/** Reduz a foto no navegador (máx. 640 px, WebP): menos dados para enviar e guardar. */
async function reduzirImagem(arq: File): Promise<{ blob: Blob; foto: ImageBitmap }> {
  if (arq.size > 25 * 1024 * 1024) throw new Error('Arquivo grande demais (máximo 25 MB antes de reduzir).');
  let original: ImageBitmap;
  try { original = await createImageBitmap(arq); } catch { throw new Error('Não consegui abrir esta imagem. Use JPG, PNG ou WebP.'); }
  const esc = Math.min(1, 640 / Math.max(original.width, original.height));
  const c = document.createElement('canvas');
  c.width = Math.round(original.width * esc);
  c.height = Math.round(original.height * esc);
  c.getContext('2d')!.drawImage(original, 0, 0, c.width, c.height);
  original.close();
  const comoBlob = (tipo: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob(ok, tipo, q));
  // alguns navegadores (Safari antigo) não geram WebP: aí vai JPEG
  let blob = await comoBlob('image/webp', 0.85);
  if (!blob || blob.type !== 'image/webp') blob = await comoBlob('image/jpeg', 0.88);
  if (!blob) throw new Error('Não consegui preparar a imagem.');
  if (blob.size > LIMITES.imagemBytes) throw new Error('Imagem grande demais mesmo reduzida.');
  return { blob, foto: await createImageBitmap(c) };
}

function telaFormulario(existente: Anuncio | null): void {
  const titulo = h('input', { type: 'text', value: existente?.titulo ?? '' });
  const descricao = h('textarea', { value: existente?.descricao ?? '' });
  const preco = h('input', { type: 'text', value: existente?.preco ?? '', placeholder: 'R$ 249,90' });
  const link = h('input', { type: 'url', value: existente?.link ?? '', placeholder: 'https://www.mercadolivre.com.br/...' });
  const arquivo = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const previa = h('canvas', { className: 'previa', width: PX_L, height: PX_A });
  const ctx = previa.getContext('2d')!;
  const salvar = h('button', { className: 'principal', type: 'submit' }, existente ? 'Salvar alterações' : 'Publicar no telão');
  const cancelar = h('button', { type: 'button', onclick: () => void telaAnuncios() }, 'Cancelar');
  const saida = h('p', { className: 'erro' });

  let foto: FotoCelula = null;
  let novaImagem: Blob | null = null;

  const campos = () => ({
    titulo: limparTexto(titulo.value), descricao: limparTexto(descricao.value),
    preco: limparTexto(preco.value), link: limparTexto(link.value),
  });
  const redesenhar = () => {
    const c = campos();
    desenharCelula(ctx, { id: 'previa', ...c, titulo: c.titulo || 'Título do produto' }, foto);
  };
  for (const i of [titulo, descricao, preco, link]) i.addEventListener('input', redesenhar);

  if (existente?.imagem) {
    const img = new Image();
    img.onload = () => { if (!novaImagem) { foto = img; redesenhar(); } };
    img.src = existente.imagem;
  }
  arquivo.onchange = () => {
    const f = arquivo.files?.[0];
    if (!f) return;
    void executar(salvar, saida, async () => {
      const r = await reduzirImagem(f);
      novaImagem = r.blob;
      foto = r.foto;
      redesenhar();
    });
  };

  const form = h('form', {},
    topo(existente ? 'Editar anúncio' : 'Novo anúncio'),
    h('div', { className: 'form-anuncio' },
      h('div', { className: 'cartao' },
        campo('Título', titulo, LIMITES.titulo),
        campo('Descrição (opcional)', descricao, LIMITES.descricao),
        campo('Preço (opcional, texto livre)', preco, LIMITES.preco),
        campo('Link de venda (Mercado Livre, https)', link),
        campo(existente ? 'Trocar a imagem (opcional)' : 'Imagem do produto', arquivo),
        h('p', { className: 'dica' }, 'JPG, PNG ou WebP. A foto é reduzida automaticamente antes de enviar.'),
        h('div', { className: 'linha' }, salvar, cancelar), saida),
      h('div', {},
        h('h2', {}, 'Prévia no telão'),
        previa,
        h('p', { className: 'dica' }, 'É assim que a célula aparece na loja.'))));

  form.onsubmit = (ev) => {
    ev.preventDefault();
    void executar(salvar, saida, async () => {
      const c = campos();
      const erros = validarCampos(c);
      if (!existente && !novaImagem) erros.push('Escolha uma imagem.');
      if (erros.length) throw new Error(erros.join(' '));
      const dados = new FormData();
      dados.set('titulo', c.titulo);
      dados.set('descricao', c.descricao);
      dados.set('preco', c.preco);
      dados.set('link', c.link);
      if (novaImagem) dados.set('imagem', novaImagem, novaImagem.type === 'image/webp' ? 'foto.webp' : 'foto.jpg');
      await api.salvar(existente?.id ?? null, dados);
      await telaAnuncios(existente ? 'Anúncio atualizado.' : 'Anúncio publicado no telão.');
    });
  };
  mostrar(form);
  redesenhar();
  titulo.focus();
}

function telaSenha(): void {
  const atual = h('input', { type: 'password', autocomplete: 'current-password' });
  const nova = h('input', { type: 'password', autocomplete: 'new-password' });
  const conf = h('input', { type: 'password', autocomplete: 'new-password' });
  const botao = h('button', { className: 'principal', type: 'submit' }, 'Trocar senha');
  const voltar = h('button', { type: 'button', onclick: () => void telaAnuncios() }, 'Voltar');
  const saida = h('p', { className: 'erro' });
  const form = h('form', { className: 'cartao estreito' },
    h('h1', {}, 'Trocar senha'),
    campo('Senha atual', atual), campo(`Nova senha (mínimo ${SENHA_MIN} caracteres)`, nova), campo('Confirmar nova senha', conf),
    h('p', { className: 'dica' }, 'Outros aparelhos conectados serão desconectados.'),
    h('div', { className: 'linha' }, botao, voltar), saida);
  form.onsubmit = (ev) => {
    ev.preventDefault();
    void executar(botao, saida, async () => {
      if (nova.value.length < SENHA_MIN) throw new Error(`A nova senha precisa ter pelo menos ${SENHA_MIN} caracteres.`);
      if (nova.value !== conf.value) throw new Error('As senhas não conferem.');
      await api.trocarSenha(atual.value, nova.value);
      await telaAnuncios('Senha trocada.');
    });
  };
  mostrar(form);
  atual.focus();
}

// ------------------------------------------------------------- contas de admin

async function telaAdmins(aviso?: string): Promise<void> {
  const lista = await api.listarAdmins();
  const adicionar = h('button', { className: 'principal', onclick: telaNovoAdmin }, '+ Adicionar admin');
  const voltar = h('button', { onclick: () => void telaAnuncios() }, 'Voltar aos anúncios');
  mostrar(
    topo('Admins da loja', adicionar, voltar),
    h('p', { className: 'dica' }, 'Todos os admins podem gerenciar os anúncios e adicionar ou remover outros admins.'),
    aviso ? h('p', { className: 'ok' }, aviso) : null,
    h('div', { className: 'lista-admins' }, ...lista.map(linhaAdmin)),
  );
}

function linhaAdmin(a: ContaAdmin): HTMLElement {
  const saida = h('p', { className: 'erro' });
  const remover = h('button', { className: 'perigo' }, 'Remover');
  remover.onclick = () => {
    if (!confirm(`Remover o admin ${a.email}? Ele perde o acesso na hora.`)) return;
    void executar(remover, saida, async () => {
      await api.apagarAdmin(a.id);
      await telaAdmins('Admin removido.');
    });
  };
  const desde = new Date(a.criadoEm).toLocaleDateString('pt-BR');
  return h('div', { className: 'cartao admin' },
    h('div', { className: 'info' },
      h('div', { className: 'titulo' }, a.email, a.voce ? h('span', { className: 'selo' }, 'você') : null),
      h('div', { className: 'desc' }, `Admin desde ${desde}`)),
    a.voce ? null : remover, saida);
}

function telaNovoAdmin(): void {
  const email = h('input', { type: 'email', autocomplete: 'off', required: true });
  const senha = h('input', { type: 'password', autocomplete: 'new-password', required: true });
  const conf = h('input', { type: 'password', autocomplete: 'new-password', required: true });
  const botao = h('button', { className: 'principal', type: 'submit' }, 'Adicionar admin');
  const voltar = h('button', { type: 'button', onclick: () => void telaAdmins() }, 'Cancelar');
  const saida = h('p', { className: 'erro' });
  const form = h('form', { className: 'cartao estreito' },
    h('h1', {}, 'Adicionar admin'),
    campo('Email', email), campo(`Senha inicial (mínimo ${SENHA_MIN} caracteres)`, senha), campo('Confirmar senha', conf),
    h('p', { className: 'dica' }, 'Passe a senha para a pessoa por um canal seguro e peça que ela troque no primeiro login (botão "Trocar senha").'),
    h('div', { className: 'linha' }, botao, voltar), saida);
  form.onsubmit = (ev) => {
    ev.preventDefault();
    void executar(botao, saida, async () => {
      if (senha.value.length < SENHA_MIN) throw new Error(`A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`);
      if (senha.value !== conf.value) throw new Error('As senhas não conferem.');
      await api.criarAdmin(email.value.trim(), senha.value);
      await telaAdmins(`Admin ${email.value.trim().toLowerCase()} adicionado.`);
    });
  };
  mostrar(form);
  email.focus();
}

void iniciar();
