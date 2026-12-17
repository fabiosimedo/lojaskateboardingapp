// ============================================================================
// CATÁLOGO EM ARQUIVO (sem servidor) — usado no GitHub Pages
// Os produtos do telão ficam em public/catalogo/produtos.json e as fotos em
// public/catalogo/imagens/. Para mudar o telão: edite o JSON, faça commit e push.
//
// As regras são as MESMAS do admin (validacaoAnuncio.ts): assim, quando o servidor voltar,
// tudo que vale aqui continua valendo lá. Este arquivo também é usado no build
// (vite.config.ts), que se recusa a publicar um catálogo com erro.
// ============================================================================

import type { Anuncio } from './anuncios.ts';
import { limparTexto, validarCampos } from './validacaoAnuncio.ts';

/** Pasta das fotos, relativa à raiz do site. */
export const PASTA_IMAGENS = 'catalogo/imagens/';

/**
 * Só nome de arquivo simples (sem pastas e sem endereço de outro site): a foto precisa estar
 * no MESMO site, senão o navegador não deixa desenhar no telão (CORS).
 */
const NOME_IMAGEM = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(jpe?g|png|webp)$/i;

export interface ResultadoCatalogo {
  anuncios: Anuncio[];
  erros: string[]; // um aviso por produto ignorado (vazio = tudo certo)
}

/** Confere o conteúdo do produtos.json. Produto com erro é ignorado e vira um aviso. */
export function lerCatalogo(dados: unknown): ResultadoCatalogo {
  const erros: string[] = [];
  const lista = dados && typeof dados === 'object' ? (dados as Record<string, unknown>).produtos : undefined;
  if (!Array.isArray(lista)) return { anuncios: [], erros: ['O arquivo precisa ter { "produtos": [ ... ] }.'] };

  const anuncios: Anuncio[] = [];
  lista.forEach((item: unknown, i) => {
    const n = i + 1;
    if (!item || typeof item !== 'object') { erros.push(`Produto ${n}: não é um objeto { ... }.`); return; }
    const d = item as Record<string, unknown>;
    const campos = {
      titulo: limparTexto(d.titulo),
      descricao: limparTexto(d.descricao),
      preco: limparTexto(d.preco),
      link: limparTexto(d.link),
    };
    const problemas = validarCampos(campos);
    const imagem = limparTexto(d.imagem);
    if (imagem && !NOME_IMAGEM.test(imagem)) {
      problemas.push(`Imagem "${imagem}": use só o nome do arquivo (.jpg, .png ou .webp) que está em ${PASTA_IMAGENS}`);
    }
    if (problemas.length) { erros.push(`Produto ${n} (${campos.titulo || 'sem título'}): ${problemas.join(' ')}`); return; }
    anuncios.push({ id: `p${n}`, ...campos, imagem: imagem ? PASTA_IMAGENS + imagem : '' });
  });
  return { anuncios, erros };
}

/** Busca o catálogo publicado junto com o site. null = arquivo não carregou. */
export async function carregarCatalogo(): Promise<Anuncio[] | null> {
  try {
    // no-cache: o navegador sempre pergunta se há versão nova (deploy novo aparece na hora)
    const r = await fetch(import.meta.env.BASE_URL + 'catalogo/produtos.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    const { anuncios, erros } = lerCatalogo(await r.json());
    for (const e of erros) console.warn('[loja] catálogo:', e);
    return anuncios;
  } catch (e) {
    console.warn('[loja] não consegui ler o catálogo:', e);
    return null;
  }
}
