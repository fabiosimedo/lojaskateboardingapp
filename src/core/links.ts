// Abrir links externos com segurança: só https e só domínios do Mercado Livre.
// Assim um erro de digitação (ou um anúncio trocado por engano) nunca leva o visitante
// para um site estranho.

const DOMINIOS_PERMITIDOS = ['mercadolivre.com.br', 'mercadolivre.com', 'mercadolibre.com', 'meli.la'];

export function linkPermitido(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    return DOMINIOS_PERMITIDOS.some((d) => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch {
    return false;
  }
}

/** Abre em nova aba. Precisa ser chamado DENTRO do clique/toque, senão o navegador bloqueia. */
export function abrirLinkExterno(url: string): boolean {
  if (!linkPermitido(url)) {
    console.warn('[loja] link bloqueado (fora da lista de domínios permitidos):', url);
    return false;
  }
  // noopener: a aba nova não consegue controlar a loja (window.opener)
  window.open(url, '_blank', 'noopener');
  return true;
}
