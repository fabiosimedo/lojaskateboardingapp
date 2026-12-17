// Molde do boné trucker da marca (fiel ao bone.webp), usado no balcão e nas prateleiras.
// Modelado por FÓRMULA (ParametricGeometry): a copa não é uma meia-esfera, mas o perfil real
// de um trucker: frente alta e "quadrada", traseira mais baixa e inclinada, topo um pouco à
// frente. Aba com curvatura nas laterais, costuras em fileira, debrum na borda, tela vazada
// atrás, abertura do snapback com a tira, botão no topo, logo bordado e o nome na lateral.
//
// Vários bonés = InstancedMesh (4 draw calls para todos), cada um com sua cor.
// Eixos locais: frente (aba) = +X, topo = +Y, borda da copa em y = 0, centro da cabeça na origem.

import * as THREE from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.ts';
import { desenharSimbolo } from './texturas.ts';

// ---- medidas de um boné real (metros) ----
const A = 0.104;          // meia-largura da abertura, de frente para trás
const B = 0.09;           // meia-largura de lado a lado
const ALTURA = 0.115;     // altura da copa (trucker é alto)
const AVANCO_TOPO = 0.014;// o topo fica um pouco à frente do centro
const ABA_COMP = 0.075;   // quanto a aba avança
const ABA_ANG = 1.25;     // rad — a aba cobre de −72° a +72° da frente
/** Distância da borda da copa (atrás) até a ponta da aba: útil para apoiar o boné. */
export const BONE_MEDIDAS = { tras: A, frente: A + ABA_COMP + 0.012, altura: ALTURA };

/** Raio da abertura (elipse) na direção φ (0 = frente). */
function raioBorda(phi: number): number {
  const c = Math.cos(phi) / A, s = Math.sin(phi) / B;
  return 1 / Math.sqrt(c * c + s * s);
}

/**
 * Ponto da copa: φ = direção em volta (0 = frente), t = 0 na borda → 1 no topo.
 * "inflar" afasta o ponto da superfície (para bordados e tira ficarem por cima do tecido).
 */
function pontoCopa(phi: number, t: number, inflar: number, alvo: THREE.Vector3): THREE.Vector3 {
  const th = (t * Math.PI) / 2;
  const frente = (1 + Math.cos(phi)) / 2;          // 1 na frente, 0 atrás
  const k = 0.8 - 0.22 * frente;                    // expoente < 1 = mais "estufado/quadrado"
  const m = 1.2 - 0.38 * frente;                    // frente sobe rápido; trás sobe devagar
  const r = raioBorda(phi) * Math.pow(Math.cos(th), k) + inflar;
  const y = ALTURA * Math.pow(Math.sin(th), m) + inflar * Math.sin(th);
  const avanco = AVANCO_TOPO * Math.sin(th) * Math.sin(th);
  return alvo.set(r * Math.cos(phi) + avanco, y, r * Math.sin(phi));
}

// ---------------------------------------------------------------------------------------
// Texturas (tons de cinza claros: a cor de cada boné vem da cor da instância, que multiplica)

const FRENTE_U = 1 / 6; // painéis da frente: |φ| < 60° → u entre 0,333 e 0,667

function canvas(l: number, a: number) {
  const c = document.createElement('canvas');
  c.width = l; c.height = a;
  return { c, ctx: c.getContext('2d')! };
}

/** Cor da copa: sarja na frente, tela atrás, costuras, ilhoses e o debrum na borda. */
function texturaCopa(): THREE.CanvasTexture {
  const W = 1024, H = 512;
  const { c, ctx } = canvas(W, H);
  const f0 = (0.5 - FRENTE_U) * W, f1 = (0.5 + FRENTE_U) * W;
  ctx.fillStyle = '#c9c9c9';            // tela: um pouco mais escura que o algodão
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f2f2f2';            // algodão da frente
  ctx.fillRect(f0, 0, f1 - f0, H);
  ctx.strokeStyle = 'rgba(0,0,0,0.06)'; // sarja (fios diagonais)
  ctx.lineWidth = 1.5;
  for (let x = f0 - H; x < f1; x += 5) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.5, 0); ctx.stroke(); }
  ctx.fillStyle = '#c9c9c9';            // recorta a sarja que passou para a tela
  ctx.fillRect(0, 0, f0, H);
  ctx.fillRect(f1, 0, W - f1, H);

  // costuras: pesponto duplo entre os gomos e costura central no topo da frente
  const costura = (x: number, y0: number, y1: number) => {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    for (const d of [-6, 6]) { ctx.beginPath(); ctx.moveTo(x + d, y0); ctx.lineTo(x + d, y1); ctx.stroke(); }
    ctx.setLineDash([]);
  };
  for (const u of [0.5 - FRENTE_U, 0.5 + FRENTE_U, 1 / 6, 5 / 6]) costura(u * W, 0, H);
  costura(1, 0, H); costura(W - 1, 0, H);
  costura(W / 2, 0, H * 0.3);            // y do canvas cresce para baixo: topo = 0

  // ilhoses bordados (ventilação) nos painéis da frente, perto do topo
  for (const u of [0.42, 0.58]) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(u * W, H * 0.24, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.9)';
    ctx.beginPath(); ctx.arc(u * W, H * 0.24, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // debrum (faixa) em volta da borda, com pesponto
  ctx.fillStyle = '#e6e6e6';
  ctx.fillRect(0, H - 14, W, 14);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.moveTo(0, H - 17); ctx.lineTo(W, H - 17); ctx.stroke();
  ctx.setLineDash([]);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Transparência da copa: furinhos da tela atrás + abertura em arco do snapback. */
function texturaFurosCopa(): THREE.CanvasTexture {
  const W = 1024, H = 512;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000';
  const f0 = (0.5 - FRENTE_U) * W, f1 = (0.5 + FRENTE_U) * W;
  const perto = (x: number, alvo: number) => Math.abs(x - alvo) < 12;
  for (let y = 6, lin = 0; y < H - 22; y += 11, lin++) {
    for (let x = (lin % 2) * 3.5; x < W; x += 7) {
      if (x > f0 - 12 && x < f1 + 12) continue;                // frente é algodão
      if (perto(x, W / 6) || perto(x, (5 * W) / 6) || x < 12 || x > W - 12) continue; // costuras
      ctx.fillRect(x, y, 4, 6);
    }
  }
  // abertura do snapback (arco na nuca), no fundo: u perto de 0 e 1, v baixo (= y alto no canvas)
  const larg = 0.075 * W, alt = 0.32 * H;
  for (const cx of [0, W]) {
    ctx.beginPath();
    ctx.ellipse(cx, H, larg, alt, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

/** Aba: algodão com as fileiras de pesponto paralelas à borda (como na foto). */
function texturaAba(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0,0,0,0.05)';
  for (let x = -H; x < W; x += 5) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.5, 0); ctx.stroke(); }
  // v = 1 na borda de fora → no canvas (flipY) é o topo; fileiras perto da borda de fora
  for (const v of [0.93, 0.83, 0.73, 0.63, 0.53, 0.43]) {
    const y = (1 - v) * H;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(0, y - 2); ctx.lineTo(W, y - 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------------------
// Geometrias

const _p = new THREE.Vector3();

/**
 * Onde vários vértices se encontram num ponto só (topo da copa, centro do disco do logo) a
 * ParametricGeometry calcula normal (0,0,0). No shader isso vira NaN, e o bloom espalha o NaN
 * pela tela inteira (tela preta!). Troca normal nula pela direção "para fora" do centro da cabeça.
 */
function consertarNormais(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i);
    if (Number.isFinite(x + y + z) && x * x + y * y + z * z > 1e-8) continue;
    _p.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    if (_p.lengthSq() === 0) _p.set(0, 1, 0);
    n.setXYZ(i, _p.x, _p.y, _p.z);
  }
  return g;
}

function geoCopa(): THREE.BufferGeometry {
  // u: volta completa começando atrás (u = 0,5 = frente); v: borda → topo
  return consertarNormais(new ParametricGeometry((u, v, alvo) => { pontoCopa((u - 0.5) * Math.PI * 2, v, 0, alvo); }, 72, 24));
}

/** Pedaço de superfície da copa (bordado/estampa): a = largura (lê da esquerda p/ direita), b = altura. */
function geoAdesivo(phiCentro: number, largPhi: number, t0: number, t1: number, inflar: number): THREE.BufferGeometry {
  // φ decrescendo = para a direita de quem olha de fora (em qualquer lado do boné)
  return new ParametricGeometry(
    (a, b, alvo) => { pontoCopa(phiCentro - (a - 0.5) * largPhi, t0 + (t1 - t0) * b, inflar, alvo); },
    24, 12,
  );
}

/** Ponto da aba: s de −1 a 1 (lado a lado), w de 0 (presa na copa) a 1 (ponta). */
function pontoAba(s: number, w: number, baixar: number, alvo: THREE.Vector3): THREE.Vector3 {
  const phi = s * ABA_ANG;
  const r0 = raioBorda(phi) * 0.995;
  const x0 = r0 * Math.cos(phi), z0 = r0 * Math.sin(phi);
  // contorno de fora em "D": avança muito no meio e pouco nas pontas
  const x1 = x0 + ABA_COMP * Math.pow(Math.cos((s * Math.PI) / 2), 0.55) + 0.012;
  const z1 = z0 + 0.012 * s;
  // curvatura: a aba inclina um pouco para baixo (~10° no meio) e as laterais um pouco mais
  // (~25°, aba "pré-curvada"). A queda é PROPORCIONAL ao comprimento da aba naquele ponto:
  // nas pontas a aba só tem ~1 cm, então lá ela desce pouco (antes descia 4 cm fixos e a
  // ponta virava uma "orelha" dobrada para baixo).
  const comp = Math.hypot(x1 - x0, z1 - z0);
  const queda = Math.pow(w, 1.3) * comp * (0.17 + 0.3 * s * s);
  return alvo.set(x0 + (x1 - x0) * w, -queda - baixar, z0 + (z1 - z0) * w);
}

/**
 * Igual ao geoAdesivo, mas em forma de DISCO (para o logo redondo). Importa porque o efeito de
 * sombra de canto (GTAO) enxerga a malha inteira, ignorando a transparência: um adesivo
 * quadrado deixaria um "quadrado" sombreado em volta do logo.
 */
function geoAdesivoRedondo(phiCentro: number, largPhi: number, t0: number, t1: number, inflar: number): THREE.BufferGeometry {
  // raio começa em 2% (e não em 0) para não haver um ponto onde todos os vértices se juntam
  const ab = (r: number, ang: number) => {
    const rr = 0.02 + 0.98 * r;
    return [0.5 + 0.5 * rr * Math.cos(ang * Math.PI * 2), 0.5 + 0.5 * rr * Math.sin(ang * Math.PI * 2)];
  };
  const g = new ParametricGeometry((r, ang, alvo) => {
    const [a, b] = ab(r, ang);
    pontoCopa(phiCentro - (a - 0.5) * largPhi, t0 + (t1 - t0) * b, inflar, alvo);
  }, 8, 40);
  // a UV da ParametricGeometry é (raio, ângulo); a textura precisa de (a, b)
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = ab(uv.getX(i), uv.getY(i));
    uv.setXY(i, a, b);
  }
  return consertarNormais(g);
}

function geoCorpo(): THREE.BufferGeometry {
  const topo = new ParametricGeometry((a, w, alvo) => { pontoAba(a * 2 - 1, w, 0, alvo); }, 32, 10);
  const baixo = new ParametricGeometry((a, w, alvo) => { pontoAba(a * 2 - 1, w, 0.004, alvo); }, 32, 10);
  // debrum: tubinho seguindo a borda de fora (dá a espessura da aba)
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) pts.push(pontoAba((i / 32) * 2 - 1, 1, 0.002, new THREE.Vector3()));
  const debrum = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0024, 6, false);
  // botão no topo
  const botao = new THREE.SphereGeometry(0.009, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  botao.scale(1, 0.55, 1);
  pontoCopa(0, 1, 0, _p);
  botao.translate(_p.x, _p.y - 0.001, _p.z);
  // tira do snapback (faixa curva na nuca, um pouco por fora da tela)
  const tira = new ParametricGeometry(
    (a, b, alvo) => { pontoCopa(Math.PI + (a - 0.5) * 0.75, 0.03 + b * 0.09, 0.0025, alvo); }, 16, 2,
  );
  const partes = [topo, baixo, debrum, botao, tira];
  const g = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  if (!g) throw new Error('Falha ao montar o corpo do boné');
  return consertarNormais(g);
}

// ---------------------------------------------------------------------------------------

export interface PoseBone {
  matriz: THREE.Matrix4;
  /** Cor do tecido (copa, aba, tira). */
  cor: THREE.ColorRepresentation;
  /** Cor do nome bordado na lateral (claro em boné escuro e vice-versa). */
  corNome: THREE.ColorRepresentation;
}

/**
 * Cria um conjunto de bonés (um ou vários) como InstancedMesh: copa, corpo (aba + botão +
 * tira), logo bordado e nome lateral = 4 draw calls para todos.
 */
export function criarBones(cena: THREE.Scene, poses: PoseBone[], sombra = true): THREE.Group {
  const n = poses.length;
  const comMSAA = CONFIG.render.msaa > 0;

  // algodão: o "sheen" dá o brilho aveludado de tecido visto de lado
  const tecido = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({
    map, roughness: 0.92, sheen: 0.6, sheenColor: new THREE.Color(0x777777), sheenRoughness: 0.6,
    side: THREE.DoubleSide,
  });
  const matCopa = tecido(texturaCopa());
  matCopa.alphaMap = texturaFurosCopa();
  matCopa.alphaTest = 0.5;               // recorte: barato e sem problema de ordem de desenho
  matCopa.alphaToCoverage = comMSAA;     // com MSAA, a borda dos furinhos fica lisa
  const matCorpo = tecido(texturaAba());

  const matLogo = new THREE.MeshStandardMaterial({
    // linha de bordado branca reflete menos que tinta: um cinza claro evita "estourar" sob o spot
    map: texturaLogoBordado(), color: 0xd4d4d4, alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide,
  });
  const matNome = new THREE.MeshStandardMaterial({
    map: texturaNome(), alphaTest: 0.4, roughness: 0.75, side: THREE.DoubleSide,
  });

  // logo: ~7,5 cm na frente, centrado; nome: na lateral de trás, perto da borda (os dois lados)
  const logo = geoAdesivoRedondo(0, 0.86, 0.12, 0.66, 0.0018);
  const nomes = mergeGeometries([
    geoAdesivo(Math.PI * 0.6, 1.3, 0.1, 0.21, 0.0012),
    geoAdesivo(-Math.PI * 0.6, 1.3, 0.1, 0.21, 0.0012),
  ]);
  if (!nomes) throw new Error('Falha ao montar o nome do boné');

  const malhas = [
    new THREE.InstancedMesh(geoCopa(), matCopa, n),
    new THREE.InstancedMesh(geoCorpo(), matCorpo, n),
    new THREE.InstancedMesh(logo, matLogo, n),
    new THREE.InstancedMesh(nomes, matNome, n),
  ];
  const [copa, corpo, , nome] = malhas;
  const cor = new THREE.Color();
  for (let i = 0; i < n; i++) {
    for (const m of malhas) m.setMatrixAt(i, poses[i].matriz);
    copa.setColorAt(i, cor.set(poses[i].cor));
    corpo.setColorAt(i, cor);
    malhas[2].setColorAt(i, cor.set(0xffffff)); // logo sempre preto e branco
    nome.setColorAt(i, cor.set(poses[i].corNome));
  }
  const g = new THREE.Group();
  for (const m of malhas) {
    m.receiveShadow = true;
    m.computeBoundingSphere();
    g.add(m);
  }
  // só copa e aba projetam sombra (bordados não fariam diferença visível)
  copa.castShadow = corpo.castShadow = sombra;
  cena.add(g);
  return g;
}

/** Logo bordado: o símbolo com textura de linha por cima. */
function texturaLogoBordado(): THREE.CanvasTexture {
  const T = 256;
  const { c, ctx } = canvas(T, T);
  desenharSimbolo(ctx, T / 2, T / 2, T * 0.46);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = 'rgba(128,128,128,0.2)';
  for (let x = -T; x < T * 2; x += 3) { ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x + T * 0.5, 0); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** "skateboardingapp" branco (a cor da instância tinge: branco em boné escuro, grafite em claro). */
function texturaNome(): THREE.CanvasTexture {
  const { c, ctx } = canvas(1024, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 76px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('skateboardingapp', 512, 52, 1000);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
