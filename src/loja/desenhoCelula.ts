// Desenho de UMA célula do telão num Canvas 2D (640 × 360).
// Usado pelo telão da loja E pela prévia da página de admin: o que o admin vê é exatamente o
// que vai aparecer na loja. Não depende do three.js.

import type { Anuncio } from '../data/anuncios.ts';

export const PX_L = 640, PX_A = 360;

/** Imagem já carregada (foto do produto) ou null enquanto carrega. */
export type FotoCelula = HTMLImageElement | ImageBitmap | null;

export function desenharCelula(ctx: CanvasRenderingContext2D, a: Anuncio | undefined, foto: FotoCelula): void {
  const fundo = ctx.createLinearGradient(0, 0, 0, PX_A);
  fundo.addColorStop(0, '#1b1e26');
  fundo.addColorStop(1, '#0b0c10');
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, PX_L, PX_A);

  if (!a) {
    ctx.fillStyle = '#555b66';
    ctx.font = '700 34px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('skateboardingapp', PX_L / 2, PX_A / 2);
    ctx.textAlign = 'left';
    return;
  }

  // foto do produto (quadrado branco à esquerda, imagem "contida" sem distorcer)
  const m = 20, lado = PX_A - m * 2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(m, m, lado, lado, 14); ctx.fill();
  if (foto) {
    const esc = Math.min((lado - 20) / foto.width, (lado - 20) / foto.height);
    const w = foto.width * esc, h = foto.height * esc;
    ctx.drawImage(foto, m + (lado - w) / 2, m + (lado - h) / 2, w, h);
  } else {
    ctx.fillStyle = '#c9ccd2';
    ctx.font = '600 26px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('foto do produto', m + lado / 2, m + lado / 2);
  }

  // título (até 2 linhas), descrição (até 3 linhas, menor), preço e botão
  const x0 = m * 2 + lado, larguraTexto = PX_L - x0 - m;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '700 28px system-ui, Arial, sans-serif';
  let y = m + 2;
  for (const linha of quebrarTexto(ctx, a.titulo, larguraTexto, 2)) { ctx.fillText(linha, x0, y); y += 33; }
  if (a.descricao) {
    ctx.fillStyle = '#aab0bb';
    ctx.font = '400 20px system-ui, Arial, sans-serif';
    y += 4;
    for (const linha of quebrarTexto(ctx, a.descricao, larguraTexto, 3)) { ctx.fillText(linha, x0, y); y += 25; }
  }
  if (a.preco) {
    ctx.fillStyle = '#ffe600';
    ctx.font = '800 38px system-ui, Arial, sans-serif';
    ctx.fillText(a.preco, x0, PX_A - m - 106, larguraTexto);
  }
  ctx.fillStyle = '#ffe600';
  ctx.beginPath(); ctx.roundRect(x0, PX_A - m - 56, larguraTexto, 56, 12); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = '700 22px system-ui, Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ver no Mercado Livre ›', x0 + 14, PX_A - m - 28, larguraTexto - 28);
}

/** Quebra o texto em linhas que cabem na largura; corta com "…" se passar do máximo. */
function quebrarTexto(ctx: CanvasRenderingContext2D, texto: string, largura: number, maxLinhas: number): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  let cortou = false;
  for (const p of palavras) {
    const teste = atual ? atual + ' ' + p : p;
    if (ctx.measureText(teste).width <= largura || !atual) { atual = teste; continue; }
    linhas.push(atual);
    atual = p;
    if (linhas.length === maxLinhas) { cortou = true; break; }
  }
  if (!cortou && atual) linhas.push(atual);
  if (cortou) {
    let ultima = linhas[maxLinhas - 1];
    while (ultima && ctx.measureText(ultima + '…').width > largura) ultima = ultima.replace(/\s*\S*$/, '');
    linhas[maxLinhas - 1] = (ultima || linhas[maxLinhas - 1]) + '…';
  }
  return linhas;
}
