// Telhado de DUAS ÁGUAS aparente (visto de dentro), com telhas romanas e madeiramento.
// A cumeeira corre da porta ao fundo (eixo Z), no meio da loja (x = 0): quem entra vê o
// telhado subir dos dois lados até o centro.
//
// Camadas, de baixo para cima (medidas na direção perpendicular à água do telhado):
//   tesouras (linha + pernas + pendural + escoras)  →  terças  →  caibros  →  ripas  →  telhas
// Toda a madeira vira UMA malha (mergeGeometries) = 1 draw call; as telhas são 2 superfícies
// (uma por água) com o perfil romano de verdade (canal largo + rolo) e fileiras sobrepostas.

import * as THREE from 'three';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config.ts';
import { texturaMadeira } from './texturas.ts';

const MEIA = CONFIG.loja.largura / 2;          // 5 m: das paredes ao centro
const PROF = CONFIG.loja.profundidade;         // 10 m
/** Topo das pernas da tesoura: na parede (beiral) e na cumeeira. */
const Y_BEIRAL = CONFIG.loja.altura + 0.12;    // 3,32 m
const Y_CUME = CONFIG.loja.cumeeira;           // 5,0 m
const INCL = (Y_CUME - Y_BEIRAL) / MEIA;       // ~34% (telha romana pede ≥ 30%)
const TETA = Math.atan(INCL);
const SEN = Math.sin(TETA), COS = Math.cos(TETA);

/** Distância (perpendicular à água) de cada camada acima do topo das pernas. */
const H = { perna: -0.075, terca: 0.06, caibro: 0.155, ripa: 0.2, telha: 0.215 };
/** Telha romana: largura útil e comprimento útil (o resto fica sob a vizinha). */
const TELHA = { larg: 0.21, comp: 0.38 };
/** Tesouras: 4 ao longo da loja (vão de 2,5 m). Exportado: os trilhos de luz ficam sob elas. */
export const TESOURAS_Z = [-3.75, -1.25, 1.25, 3.75];
/** Base da linha (viga de baixo da tesoura): os trilhos dos spots ficam presos aqui. */
export const Y_BASE_LINHA = Y_BEIRAL - 0.18;

/** Ponto na água do telhado: x (0 = cumeeira, ±5 = parede) e h acima do topo das pernas. */
function naAgua(x: number, h: number, alvo: THREE.Vector3, z = 0): THREE.Vector3 {
  const lado = Math.sign(x) || 1;
  const y = Y_BEIRAL + INCL * (MEIA - Math.abs(x));
  return alvo.set(x + lado * h * SEN, y + h * COS, z);
}

export function criarTelhado(cena: THREE.Scene): void {
  cena.add(criarMadeiramento());
  for (const lado of [-1, 1]) cena.add(criarTelhas(lado));
}

// ---------------------------------------------------------------------------------------
// Madeiramento

function criarMadeiramento(): THREE.Mesh {
  const pecas: THREE.BufferGeometry[] = [];
  const p = new THREE.Vector3();
  const comprimentoZ = PROF + 0.1;
  /** Caixa de madeira: tamanho (comprimento no X local), giro em Z e centro. */
  const peca = (cx: number, alt: number, larg: number, giroZ: number, centro: THREE.Vector3) => {
    const g = new THREE.BoxGeometry(cx, alt, larg);
    g.rotateZ(giroZ);
    g.translate(centro.x, centro.y, centro.z);
    pecas.push(g);
  };
  /** Viga ao longo de Z (terças, ripas, cumeeira), deitada na inclinação da água. */
  const longitudinal = (x: number, h: number, larg: number, alt: number) => {
    const lado = Math.sign(x) || 1;
    const g = new THREE.BoxGeometry(larg, alt, comprimentoZ);
    g.rotateZ(-lado * TETA);
    naAgua(x, h, p);
    g.translate(p.x, p.y, 0);
    pecas.push(g);
  };

  const compAgua = MEIA / COS; // comprimento da perna, da parede à cumeeira

  // ---- tesouras ----
  for (const z of TESOURAS_Z) {
    // linha (viga horizontal de parede a parede, apoiada no topo das paredes)
    peca(CONFIG.loja.largura, 0.18, 0.09, 0, p.set(0, Y_BEIRAL - 0.09, z));
    for (const lado of [-1, 1]) {
      // perna (acompanha a água, por baixo das terças)
      naAgua(lado * MEIA / 2, H.perna, p, z);
      peca(compAgua, 0.15, 0.09, -lado * TETA, p);
      // escora: do pé do pendural até o meio da perna (trava a perna contra a flexão)
      const ax = lado * 0.05, ay = Y_BEIRAL + 0.05;
      const fim = naAgua(lado * MEIA * 0.5, H.perna - 0.075, new THREE.Vector3());
      const dx = fim.x - ax, dy = fim.y - ay;
      peca(Math.hypot(dx, dy), 0.1, 0.08, Math.atan2(dy, dx), p.set((ax + fim.x) / 2, (ay + fim.y) / 2, z));
    }
    // pendural (vertical, do meio da linha até a cumeeira)
    const altP = Y_CUME - Y_BEIRAL;
    peca(0.1, altP, 0.09, 0, p.set(0, Y_BEIRAL + altP / 2, z));
  }

  // ---- cumeeira e terças (ao longo da loja) ----
  peca(0.12, 0.18, comprimentoZ, 0, p.set(0, Y_CUME + 0.03, 0));
  for (const lado of [-1, 1]) {
    for (const x of [1.7, 3.4, 4.9]) longitudinal(lado * x, H.terca, 0.08, 0.12); // 4,9 = frechal
  }

  // ---- caibros (descem a água a cada 50 cm) ----
  for (const lado of [-1, 1]) {
    for (let z = -PROF / 2 + 0.05; z <= PROF / 2; z += 0.5) {
      naAgua(lado * (MEIA + 0.05) / 2, H.caibro, p, z);
      peca(compAgua + 0.06, 0.07, 0.05, -lado * TETA, p);
    }
  }

  // ---- ripas (uma por fileira de telha) ----
  for (const lado of [-1, 1]) {
    for (let d = 0.15; d < compAgua - 0.1; d += TELHA.comp) {
      longitudinal(lado * (MEIA + 0.05 - d * COS), H.ripa, 0.05, 0.02);
    }
  }

  const geo = mergeGeometries(pecas.map((g) => g.toNonIndexed()));
  for (const g of pecas) g.dispose();
  if (!geo) throw new Error('Falha ao montar o madeiramento');
  // madeira de telhado: tom mais escuro e fosco (peroba/cambará envelhecida)
  const mat = new THREE.MeshStandardMaterial({ map: texturaMadeira('#7a5232', 11, 1, 1), roughness: 0.85 });
  const malha = new THREE.Mesh(geo, mat);
  malha.castShadow = false;   // as luzes ficam embaixo: sombra no telhado não apareceria
  malha.receiveShadow = true;
  return malha;
}

// ---------------------------------------------------------------------------------------
// Telhas

/**
 * Perfil da telha romana visto por baixo (metros, para FORA do telhado):
 * canal largo e quase plano + rolo (meia-cana) que, de dentro, aparece como um vão fundo.
 * Ao longo da água, cada fileira "sobe" um pouco até a borda da de cima (sobreposição).
 */
function perfilTelha(z: number, d: number): number {
  const fase = THREE.MathUtils.euclideanModulo(z / TELHA.larg, 1);
  const rolo = fase < 0.62
    ? 0.006 * Math.sin((Math.PI * fase) / 0.62)
    : 0.04 * Math.pow(Math.sin((Math.PI * (fase - 0.62)) / 0.38), 0.8);
  const fileira = THREE.MathUtils.euclideanModulo(d / TELHA.comp, 1);
  return rolo + 0.018 * fileira;
}

function criarTelhas(lado: number): THREE.Mesh {
  const zIni = -PROF / 2 - 0.05, zComp = PROF + 0.1;
  const xIni = MEIA + 0.05;                 // passa um pouco da parede (sem fresta no beiral)
  const compAgua = xIni / COS;
  const nTelhas = Math.round(zComp / TELHA.larg);
  const p = new THREE.Vector3();
  // de dentro, a face tem de olhar para baixo: no lado esquerdo o espelho do X inverte os
  // triângulos, então "a" é percorrido ao contrário
  const geo = new ParametricGeometry((a, b, alvo) => {
    const aa = lado > 0 ? a : 1 - a;
    const z = zIni + aa * zComp;
    const d = b * compAgua;
    const x = lado * Math.max(0, xIni - d * COS);
    naAgua(x || lado * 1e-4, H.telha + perfilTelha(z, d), p, z);
    alvo.copy(p);
  }, nTelhas * 8, Math.round(compAgua / TELHA.comp) * 6);

  const tex = texturaTelhas();
  // 8 telhas × 4 fileiras por repetição, alinhadas com o perfil da geometria
  tex.repeat.set(nTelhas / 8, compAgua / TELHA.comp / 4);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const malha = new THREE.Mesh(geo, mat);
  malha.receiveShadow = true;
  return malha;
}

/** Barro por baixo da telha: cada telha um tom (queima desigual), com manchas de fuligem. */
function texturaTelhas(): THREE.CanvasTexture {
  const W = 512, A = 512, col = 8, fil = 4;
  const c = document.createElement('canvas');
  c.width = W; c.height = A;
  const ctx = c.getContext('2d')!;
  let s = 97;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < col; i++) {
    for (let j = 0; j < fil; j++) {
      const h = 14 + rnd() * 10, sat = 40 + rnd() * 18, lum = 36 + rnd() * 12;
      ctx.fillStyle = `hsl(${h}, ${sat}%, ${lum}%)`;
      ctx.fillRect((i * W) / col, (j * A) / fil, W / col + 1, A / fil + 1);
      // borda de baixo da fileira mais escura (sombra da sobreposição)
      const g = ctx.createLinearGradient(0, (j * A) / fil, 0, ((j + 1) * A) / fil);
      g.addColorStop(0, 'rgba(0,0,0,0.25)'); g.addColorStop(0.25, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect((i * W) / col, (j * A) / fil, W / col + 1, A / fil + 1);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = rnd() < 0.6 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.04 + rnd() * 0.08})`;
    ctx.fillRect(rnd() * W, rnd() * A, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
