// Chamadas da página de admin para o Worker (/api/admin/...).
// O cookie de sessão é HttpOnly: o JavaScript nunca o vê; o navegador o envia sozinho.

import type { Anuncio } from '../data/anuncios.ts';

export class ErroApi extends Error {
  constructor(mensagem: string, readonly status: number) { super(mensagem); }
}

async function pedir<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api/admin/' + caminho, { credentials: 'same-origin', ...init });
  } catch {
    throw new ErroApi('Sem conexão com o servidor.', 0);
  }
  let dados: unknown = null;
  try { dados = await r.json(); } catch { /* resposta sem JSON */ }
  if (!r.ok) {
    const msg = dados && typeof dados === 'object' && 'erro' in dados && typeof dados.erro === 'string'
      ? dados.erro : `Erro ${r.status}.`;
    throw new ErroApi(msg, r.status);
  }
  return dados as T;
}

const comJson = (metodo: string, corpo: unknown): RequestInit => ({
  method: metodo,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
});

export const api = {
  estado: () => pedir<{ configurado: boolean; logado: boolean }>('estado'),
  login: (email: string, senha: string) => pedir<unknown>('login', comJson('POST', { email, senha })),
  logout: () => pedir<unknown>('logout', { method: 'POST' }),
  trocarSenha: (atual: string, nova: string) => pedir<unknown>('senha', comJson('POST', { atual, nova })),
  listar: () => pedir<Anuncio[]>('anuncios'),
  /** Cria (id null) ou edita. "dados" é multipart: titulo, descricao, preco, link e imagem (opcional ao editar). */
  salvar: (id: string | null, dados: FormData) => pedir<unknown>(id ? `anuncios/${encodeURIComponent(id)}` : 'anuncios', {
    method: id ? 'PUT' : 'POST', body: dados,
  }),
  apagar: (id: string) => pedir<unknown>(`anuncios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  listarAdmins: () => pedir<ContaAdmin[]>('usuarios'),
  criarAdmin: (email: string, senha: string) => pedir<unknown>('usuarios', comJson('POST', { email, senha })),
  apagarAdmin: (id: string) => pedir<unknown>(`usuarios/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export interface ContaAdmin { id: string; email: string; criadoEm: number; voce: boolean }
