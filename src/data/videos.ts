// ============================================================================
// VÍDEOS DA TV (YouTube) — lista em public/catalogo/videos.json
// Aceita links youtu.be/ID, youtube.com/watch?v=ID, /embed/ID e /shorts/ID. Parâmetros extras
// (ex.: ?si=... de compartilhamento) são ignorados. O jogo sorteia qual passar.
// Usado no navegador (TV.ts) e no build (vite.config.ts, que recusa link inválido).
// ============================================================================

/** ID de vídeo do YouTube: sempre 11 caracteres (letras, números, - e _). */
const ID = /^[A-Za-z0-9_-]{11}$/;

/** Extrai o ID de um link do YouTube. null = link não reconhecido. */
export function idDoVideo(link: string): string | null {
  let u: URL;
  try { u = new URL(link.trim()); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([^/]+)/);
      if (m) id = m[2];
    }
  }
  return id && ID.test(id) ? id : null;
}

export interface ResultadoVideos { ids: string[]; erros: string[] }

/** Confere o conteúdo do videos.json. Link inválido é ignorado e vira um aviso. */
export function lerVideos(dados: unknown): ResultadoVideos {
  const lista = dados && typeof dados === 'object' ? (dados as Record<string, unknown>).videos : undefined;
  if (!Array.isArray(lista)) return { ids: [], erros: ['O arquivo precisa ter { "videos": [ "link", ... ] }.'] };
  const ids: string[] = [], erros: string[] = [];
  lista.forEach((v: unknown, i) => {
    const id = typeof v === 'string' ? idDoVideo(v) : null;
    if (!id) erros.push(`Vídeo ${i + 1}: link do YouTube não reconhecido (${String(v)}).`);
    else if (!ids.includes(id)) ids.push(id);
  });
  return { ids, erros };
}

/** Busca a lista publicada junto com o site. Lista vazia = TV mostra só a marca. */
export async function carregarVideos(): Promise<string[]> {
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'catalogo/videos.json', { cache: 'no-cache' });
    if (!r.ok) return [];
    const { ids, erros } = lerVideos(await r.json());
    for (const e of erros) console.warn('[loja] vídeos:', e);
    return ids;
  } catch {
    return [];
  }
}
