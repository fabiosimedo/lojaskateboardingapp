// Texturas desenhadas por código (Canvas 2D): zero download, carregam na hora.
// Todas usam semente fixa → a loja fica igual em todo acesso.

import * as THREE from 'three';

/** Gerador aleatório com semente (mulberry32): mesmo número de entrada → mesma textura. */
function aleatorio(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function novoCanvas(largura: number, altura: number) {
  const c = document.createElement('canvas');
  c.width = largura;
  c.height = altura;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');
  return { c, ctx };
}

function paraTextura(c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; // é cor → sRGB (senão fica lavada)
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8; // o three limita ao máximo da placa de vídeo
  return t;
}

/** Madeira clara com veios (emenda sem costura: ondas com período = largura). */
export function texturaMadeira(base: string, semente: number, rx = 1, ry = 1): THREE.CanvasTexture {
  const T = 512;
  const { c, ctx } = novoCanvas(T, T);
  const r = aleatorio(semente);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, T, T);
  for (let i = 0; i < 170; i++) {
    const y = r() * T;
    const amp = 2 + r() * 7;
    const freq = ((1 + Math.floor(r() * 3)) * Math.PI * 2) / T; // período inteiro → emenda perfeita
    const fase = r() * Math.PI * 2;
    ctx.strokeStyle = r() < 0.6
      ? `rgba(70,40,15,${0.05 + r() * 0.13})`
      : `rgba(255,228,185,${0.04 + r() * 0.08})`;
    ctx.lineWidth = 0.5 + r() * 2.5;
    ctx.beginPath();
    for (let x = 0; x <= T; x += 8) {
      const yy = y + Math.sin(x * freq + fase) * amp;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  return paraTextura(c, rx, ry);
}

/** Concreto queimado escuro (piso da referência). */
export function texturaConcreto(rx = 1, ry = 1): THREE.CanvasTexture {
  const T = 512;
  const { c, ctx } = novoCanvas(T, T);
  const r = aleatorio(7);
  ctx.fillStyle = '#3c3b3a';
  ctx.fillRect(0, 0, T, T);
  // manchas grandes e suaves (desenhadas também do outro lado para emendar)
  for (let i = 0; i < 26; i++) {
    const x = r() * T, y = r() * T, raio = 40 + r() * 120;
    const claro = r() < 0.5;
    for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, raio);
      g.addColorStop(0, claro ? 'rgba(120,118,112,0.10)' : 'rgba(10,10,10,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + dx - raio, y + dy - raio, raio * 2, raio * 2);
    }
  }
  // granulado fino
  for (let i = 0; i < 14000; i++) {
    const v = Math.floor(30 + r() * 70);
    ctx.fillStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.2})`;
    ctx.fillRect(r() * T, r() * T, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  return paraTextura(c, rx, ry);
}

/**
 * Piso de TIJOLINHOS (20 × 10 cm, assentados em "amarração": cada fileira desloca meio tijolo)
 * com rejunte ESCURO. Devolve a cor e um mapa de relevo (rejunte fundo, tijolo alto) que faz a
 * luz dos spots "pegar" nas bordas. A arte cobre 1,2 × 1,2 m e emenda sem costura.
 */
export const TIJOLO = { tamanhoArte: 1.2, colunas: 6, fileiras: 12 };

export function texturasTijolinho(rx = 1, ry = 1): { cor: THREE.CanvasTexture; relevo: THREE.CanvasTexture } {
  const T = 1024;
  const { colunas, fileiras } = TIJOLO;
  const bw = T / colunas, bh = T / fileiras;
  const rejunte = 7; // px ≈ 8 mm
  const cor = novoCanvas(T, T), relevo = novoCanvas(T, T);
  const r = aleatorio(31);

  // fundo = rejunte (escuro na cor, baixo no relevo)
  cor.ctx.fillStyle = '#211d1b';
  cor.ctx.fillRect(0, 0, T, T);
  relevo.ctx.fillStyle = '#000';
  relevo.ctx.fillRect(0, 0, T, T);

  for (let f = 0; f < fileiras; f++) {
    const desloc = f % 2 ? bw / 2 : 0;
    for (let c = -1; c < colunas; c++) {
      const x = c * bw + desloc, y = f * bh;
      // tom de barro: cada tijolo um pouco diferente (queima desigual no forno)
      const h = 12 + r() * 10, sat = 38 + r() * 14, lum = 30 + r() * 10;
      const desenhar = (dx: number) => {
        const x0 = x + dx + rejunte / 2, y0 = y + rejunte / 2, w = bw - rejunte, hh = bh - rejunte;
        cor.ctx.fillStyle = `hsl(${h}, ${sat}%, ${lum}%)`;
        cor.ctx.fillRect(x0, y0, w, hh);
        // bordas gastas um pouco mais escuras
        cor.ctx.strokeStyle = `hsla(${h}, ${sat}%, ${lum - 8}%, 0.6)`;
        cor.ctx.lineWidth = 3;
        cor.ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, hh - 3);
        relevo.ctx.fillStyle = '#fff';
        relevo.ctx.fillRect(x0 + 2, y0 + 2, w - 4, hh - 4);
      };
      desenhar(0);
      if (x + bw > T) desenhar(-T); // tijolo cortado na borda reaparece do outro lado (emenda)
    }
  }
  // poeira/porosidade do barro
  for (let i = 0; i < 22000; i++) {
    const v = r() < 0.5 ? 0 : 255;
    cor.ctx.fillStyle = `rgba(${v},${v},${v},${0.04 + r() * 0.06})`;
    cor.ctx.fillRect(r() * T, r() * T, 1 + r() * 2, 1 + r() * 2);
  }
  // relevo suave nas bordas (rejunte em "canal", não um degrau seco)
  const suave = novoCanvas(T, T);
  suave.ctx.filter = 'blur(2px)';
  suave.ctx.drawImage(relevo.c, 0, 0);

  const tCor = paraTextura(cor.c, rx, ry);
  const tRelevo = paraTextura(suave.c, rx, ry);
  tRelevo.colorSpace = THREE.NoColorSpace; // relevo é dado, não cor
  return { cor: tCor, relevo: tRelevo };
}

/** Parede off-white levemente texturizada. */
export function texturaParede(rx = 1, ry = 1): THREE.CanvasTexture {
  const T = 256;
  const { c, ctx } = novoCanvas(T, T);
  const r = aleatorio(3);
  ctx.fillStyle = '#e6ded1';
  ctx.fillRect(0, 0, T, T);
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = r() < 0.5 ? 'rgba(120,105,85,0.05)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(r() * T, r() * T, 1 + r() * 2, 1 + r() * 2);
  }
  return paraTextura(c, rx, ry);
}

/** Rua à noite vista pela vitrine: prédios, janelas acesas, carro e reflexos, desfocado. */
export function texturaRua(): THREE.CanvasTexture {
  const L = 1024, A = 512;
  const { c, ctx } = novoCanvas(L, A);
  const r = aleatorio(11);
  const ceu = ctx.createLinearGradient(0, 0, 0, A);
  ceu.addColorStop(0, '#0b1020');
  ceu.addColorStop(0.55, '#1a2133');
  ceu.addColorStop(1, '#0c0d10');
  ctx.fillStyle = ceu;
  ctx.fillRect(0, 0, L, A);
  // prédios do outro lado da rua
  let x = 0;
  while (x < L) {
    const w = 120 + r() * 160, h = 180 + r() * 200, topo = A * 0.72 - h;
    ctx.fillStyle = `rgb(${28 + r() * 20},${30 + r() * 20},${38 + r() * 20})`;
    ctx.fillRect(x, topo, w, h);
    for (let jy = topo + 14; jy < A * 0.68; jy += 34) {
      for (let jx = x + 10; jx < x + w - 20; jx += 30) {
        if (r() < 0.45) continue;
        ctx.fillStyle = r() < 0.7 ? `rgba(255,${190 + r() * 40},${120 + r() * 60},0.85)` : 'rgba(150,180,230,0.6)';
        ctx.fillRect(jx, jy, 16, 20);
      }
    }
    x += w + 6;
  }
  // calçada e asfalto molhado
  ctx.fillStyle = '#16171a';
  ctx.fillRect(0, A * 0.72, L, A * 0.28);
  for (let i = 0; i < 14; i++) {
    const rx = r() * L;
    const g = ctx.createLinearGradient(rx, A * 0.72, rx, A);
    g.addColorStop(0, 'rgba(255,200,130,0.35)');
    g.addColorStop(1, 'rgba(255,200,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx - 4, A * 0.72, 8, A * 0.28);
  }
  // carro estacionado (silhueta + faróis)
  ctx.fillStyle = '#222630';
  ctx.beginPath();
  ctx.roundRect(560, A * 0.66, 260, 60, 18);
  ctx.roundRect(610, A * 0.6, 150, 50, 20);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.95)';
  ctx.beginPath(); ctx.arc(810, A * 0.69, 7, 0, Math.PI * 2); ctx.fill();
  // poste de luz
  ctx.fillStyle = 'rgba(255,215,150,0.9)';
  ctx.beginPath(); ctx.arc(240, A * 0.3, 10, 0, Math.PI * 2); ctx.fill();
  // desfoque (profundidade de campo); navegadores sem ctx.filter só ficam mais nítidos
  const { c: c2, ctx: ctx2 } = novoCanvas(L, A);
  ctx2.filter = 'blur(4px)';
  ctx2.drawImage(c, 0, 0);
  const t = paraTextura(c2);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * Símbolo da marca (igual ao bordado do boné): círculo metade preta / metade branca, com um
 * skate de perfil atravessando o meio — a cor do skate e das rodas inverte em cada metade.
 */
export function desenharSimbolo(ctx: CanvasRenderingContext2D, cx: number, cy: number, raio: number): void {
  const PRETO = '#111111', BRANCO = '#f4f1ea';
  ctx.save();
  ctx.fillStyle = PRETO;
  ctx.beginPath(); ctx.arc(cx, cy, raio, Math.PI / 2, Math.PI * 1.5); ctx.fill();
  ctx.fillStyle = BRANCO;
  ctx.beginPath(); ctx.arc(cx, cy, raio, -Math.PI / 2, Math.PI / 2); ctx.fill();
  // contorno: branco por fora (o "debrum" do bordado) e preto fino por dentro
  ctx.lineWidth = raio * 0.07;
  ctx.strokeStyle = BRANCO;
  ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = raio * 0.025;
  ctx.strokeStyle = PRETO;
  ctx.beginPath(); ctx.arc(cx, cy, raio * 0.95, 0, Math.PI * 2); ctx.stroke();

  // skate desenhado duas vezes, cada metade "recortada" com a cor oposta ao fundo
  const shape = () => {
    const w = raio * 0.62, alt = raio * 0.06;
    ctx.lineWidth = raio * 0.085;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w - raio * 0.08, cy - alt * 2.2);          // nose levantado
    ctx.quadraticCurveTo(cx - w, cy, cx - w + raio * 0.12, cy);
    ctx.lineTo(cx + w - raio * 0.12, cy);
    ctx.quadraticCurveTo(cx + w, cy, cx + w + raio * 0.08, cy - alt * 2.2); // tail levantado
    ctx.stroke();
  };
  const roda = (x: number, cor: string, furo: string) => {
    ctx.fillStyle = cor;
    ctx.beginPath(); ctx.arc(x, cy + raio * 0.22, raio * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = furo;
    ctx.beginPath(); ctx.arc(x, cy + raio * 0.22, raio * 0.04, 0, Math.PI * 2); ctx.fill();
  };
  for (const lado of [-1, 1]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(lado < 0 ? cx - raio : cx, cy - raio, raio, raio * 2);
    ctx.clip();
    ctx.strokeStyle = lado < 0 ? BRANCO : PRETO;
    shape();
    ctx.restore();
  }
  roda(cx - raio * 0.42, BRANCO, PRETO);
  roda(cx + raio * 0.42, PRETO, BRANCO);
  ctx.restore();
}

/**
 * Arte da tábua-letreiro (shape horizontal, proporção 1,5 × 0,4 m): fundo off-white,
 * símbolo à esquerda e o nome da marca (sem furos de parafuso: só a "pílula" lisa).
 */
export function texturaTabua(): THREE.CanvasTexture {
  const L = 2048, A = 546;
  const { c, ctx } = novoCanvas(L, A);
  // laca off-white com leve escurecimento nas pontas (verniz acumulado)
  const fundo = ctx.createLinearGradient(0, 0, L, 0);
  fundo.addColorStop(0, '#e4dfd3');
  fundo.addColorStop(0.15, '#efebe2');
  fundo.addColorStop(0.85, '#efebe2');
  fundo.addColorStop(1, '#e4dfd3');
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, L, A);

  desenharSimbolo(ctx, 330, A / 2, 190);

  ctx.fillStyle = '#121212';
  ctx.font = '800 205px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('skateboardingapp', 580, A / 2 + 12, L - 580 - 110);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Tapete da entrada (1,6 × 0,9 m): fibra escura com faixa de borda, símbolo da marca e
 * "skateboardingapp" em branco. Girado 180° na textura: fica legível para quem anda em direção
 * à porta (o visitante já começa depois do tapete e só o vê de frente ao sair).
 */
export function texturaTapete(): THREE.CanvasTexture {
  const L = 1024, A = 576;
  const { c, ctx } = novoCanvas(L, A);
  const r = aleatorio(53);
  ctx.fillStyle = '#1d1d1d';
  ctx.fillRect(0, 0, L, A);
  // fibra: risquinhos claros e escuros em direções variadas (tapete de vinil/fibra)
  for (let i = 0; i < 26000; i++) {
    const v = r() < 0.5 ? 8 : 52;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.4})`;
    ctx.fillRect(r() * L, r() * A, 1 + r() * 2.5, 1);
  }
  // faixa de borda um pouco mais clara (acabamento costurado)
  ctx.strokeStyle = 'rgba(70,70,70,0.9)';
  ctx.lineWidth = 22;
  ctx.strokeRect(30, 30, L - 60, A - 60);

  // símbolo + nome, centralizados
  desenharSimbolo(ctx, L / 2, 225, 120);
  ctx.fillStyle = '#ffffff'; // branco puro: a entrada é pouco iluminada
  ctx.font = '800 92px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('skateboardingapp', L / 2, 440, L - 160);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; // visto bem de lado (de pé, olhando o chão)
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI;
  return t;
}

/** Só o símbolo da marca, fundo transparente (estampa das camisetas da arara). */
export function texturaSimbolo(): THREE.CanvasTexture {
  const T = 256;
  const { c, ctx } = novoCanvas(T, T);
  ctx.clearRect(0, 0, T, T);
  desenharSimbolo(ctx, T / 2, T / 2, T / 2 - 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Placa preta da frente do balcão (proporção 1,6 × 0,4 m): símbolo da marca à esquerda,
 * "LOJA" pequeno e espaçado em cima e o nome da marca grande embaixo, em off-white.
 */
export function texturaPlacaBalcao(): THREE.CanvasTexture {
  const L = 2048, A = 512;
  const { c, ctx } = novoCanvas(L, A);
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 0, L, A);
  // filete fino off-white por dentro da borda: acabamento de placa pintada
  ctx.strokeStyle = '#f4f1ea55';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, L - 56, A - 56);

  desenharSimbolo(ctx, 290, A / 2, 165);

  ctx.fillStyle = '#f4f1ea';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 92px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.letterSpacing = '28px';
  ctx.fillText('LOJA', 510, 205);
  ctx.letterSpacing = '0px';
  ctx.font = '800 190px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.fillText('skateboardingapp', 500, 395, L - 500 - 90);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Relevo de tecido de malha (normal map procedural, tileável): fios finos verticais com leve
 * variação — de perto a camiseta deixa de parecer plástico.
 */
export function texturaMalha(): THREE.CanvasTexture {
  const T = 128;
  const { c, ctx } = novoCanvas(T, T);
  const r = aleatorio(21);
  ctx.fillStyle = 'rgb(128,128,255)'; // normal "reto" (0,0,1)
  ctx.fillRect(0, 0, T, T);
  for (let x = 0; x < T; x += 2) {
    const v = 128 + (x % 4 === 0 ? 38 : -38);
    ctx.fillStyle = `rgb(${v},128,255)`;
    ctx.fillRect(x, 0, 1, T);
  }
  for (let i = 0; i < 900; i++) {
    const v = 128 + (r() - 0.5) * 50;
    ctx.fillStyle = `rgb(128,${v},255)`;
    ctx.fillRect(r() * T, r() * T, 2, 1);
  }
  const t = paraTextura(c, 6, 6);
  t.colorSpace = THREE.NoColorSpace; // normal = dado, não cor
  return t;
}
