// ============================================================================
// ANÚNCIOS DO TELÃO (links de afiliado do Mercado Livre)
// Os anúncios de verdade vêm do ARQUIVO DO CATÁLOGO (public/catalogo/produtos.json, ver
// catalogo.ts) ou, quando o backend voltar, da PÁGINA DE ADMIN (carregarAnuncios) — a escolha
// fica em CONFIG.fonteAnuncios. A lista abaixo é só de EXEMPLO: aparece se nenhum carregar.
// O telão mostra 6 por vez (uma "página" do carrossel). Com mais de 6 aparecem as setas
// ◀ ▶ nas laterais: cada 6 anúncios a mais = mais uma página.
// Só abrem links https do Mercado Livre (ver src/core/links.ts).
// ============================================================================

export interface Anuncio {
  id: string;
  titulo: string;
  descricao?: string; // texto curto embaixo do título
  preco?: string;     // texto livre, ex.: 'R$ 349,90'
  imagem?: string;    // '/img/...' (servidor) ou caminho dentro de public/
  link: string;       // link de afiliado
}

export const ANUNCIOS: Anuncio[] = [
  { id: 'shape', titulo: 'Shape Maple 8.0" (exemplo)', preco: 'R$ 249,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'truck', titulo: 'Truck 139mm par (exemplo)', preco: 'R$ 399,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'rodas', titulo: 'Rodas 53mm 99A (exemplo)', preco: 'R$ 189,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'rolamentos', titulo: 'Rolamentos ABEC 7 (exemplo)', preco: 'R$ 89,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'tenis', titulo: 'Tênis de skate camurça (exemplo)', preco: 'R$ 299,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'bone', titulo: 'Boné aba curva (exemplo)', preco: 'R$ 79,90', link: 'https://www.mercadolivre.com.br/' },
  // ---- página 2 do carrossel ----
  { id: 'lixa', titulo: 'Lixa de skate preta 9" x 33" (exemplo)', preco: 'R$ 59,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'parafusos', titulo: 'Parafusos de base 1" kit com 8 (exemplo)', preco: 'R$ 24,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'capacete', titulo: 'Capacete de skate certificado (exemplo)', preco: 'R$ 189,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'joelheira', titulo: 'Kit joelheira e cotoveleira (exemplo)', preco: 'R$ 129,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'mochila', titulo: 'Mochila com porta-skate (exemplo)', preco: 'R$ 219,90', link: 'https://www.mercadolivre.com.br/' },
  { id: 'meias', titulo: 'Meias cano alto kit 3 pares (exemplo)', preco: 'R$ 49,90', link: 'https://www.mercadolivre.com.br/' },
];

/**
 * Busca os anúncios cadastrados no admin. null = servidor indisponível (aí ficam os exemplos).
 * Uma lista vazia é resposta válida: o telão mostra só a marca nas células.
 */
export async function carregarAnuncios(): Promise<Anuncio[] | null> {
  try {
    const r = await fetch('/api/anuncios', { headers: { Accept: 'application/json' } });
    if (!r.ok || !r.headers.get('Content-Type')?.includes('application/json')) return null;
    const dados: unknown = await r.json();
    if (!Array.isArray(dados)) return null;
    const texto = (v: unknown) => (typeof v === 'string' ? v : '');
    return dados
      .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
      .map((d) => ({
        id: texto(d.id), titulo: texto(d.titulo), descricao: texto(d.descricao),
        preco: texto(d.preco), imagem: texto(d.imagem), link: texto(d.link),
      }))
      .filter((a) => a.titulo && a.link);
  } catch {
    return null;
  }
}
