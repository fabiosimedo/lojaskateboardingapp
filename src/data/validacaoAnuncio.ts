// Regras de um anúncio do telão — as MESMAS no servidor (worker/) e na página de admin.
// O admin avisa antes de enviar; o servidor confere de novo (nunca confiar só no navegador).

import { linkPermitido } from '../core/links.ts';

export const LIMITES = { titulo: 80, descricao: 300, preco: 20, link: 2000, imagemBytes: 2 * 1024 * 1024 };

export interface CamposAnuncio {
  titulo: string;
  descricao: string;
  preco: string;
  link: string;
}

/** Limpa espaços e caracteres de controle (quebras de linha viram espaço). */
export function limparTexto(t: unknown): string {
  return typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim() : '';
}

/** Lista de erros em português (vazia = tudo certo). */
export function validarCampos(c: CamposAnuncio): string[] {
  const erros: string[] = [];
  if (!c.titulo) erros.push('Informe o título.');
  if (c.titulo.length > LIMITES.titulo) erros.push(`Título com no máximo ${LIMITES.titulo} caracteres.`);
  if (c.descricao.length > LIMITES.descricao) erros.push(`Descrição com no máximo ${LIMITES.descricao} caracteres.`);
  if (c.preco.length > LIMITES.preco) erros.push(`Preço com no máximo ${LIMITES.preco} caracteres.`);
  if (!c.link) erros.push('Informe o link de venda.');
  else if (c.link.length > LIMITES.link || !linkPermitido(c.link)) {
    erros.push('O link precisa começar com https:// e ser do Mercado Livre.');
  }
  return erros;
}

/** Tipo da imagem pelos primeiros bytes do arquivo (não pela extensão, que é fácil de falsificar). */
export function tipoImagem(b: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  const txt = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (txt(0, 4) === 'RIFF' && txt(8, 4) === 'WEBP') return 'webp';
  return null;
}

export const MIME: Record<'jpg' | 'png' | 'webp', string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
