// Arara de roupas no chão, lado esquerdo, logo depois do balcão (indo para o fundo da loja).
// Só camisetas BRANCAS (InstancedMesh, 1 draw call) com pequenos giros diferentes (parece
// "mexida"), cabides de verdade e o SÍMBOLO da marca no peito (o mesmo dos bonés), feito como
// um adesivo que acompanha cada camiseta (mais 1 InstancedMesh).
// A camiseta é modelada como PANO: frente e costas levemente estufadas que se fecham nas bordas
// (sem quina), ombros e gola em curva, mangas separadas e dobras de caimento que aumentam perto
// da barra. Material com "sheen" (o brilho aveludado do algodão).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mundo } from '../ecs/Mundo.ts';
import { MAT } from './materiais.ts';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { texturaSimbolo } from './texturas.ts';
import { registrarColisor } from './util.ts';

// Z: 0,8 m de corredor até o tampo do balcão (antes ficava em −2,4, longe demais)
const X = -3.0, Z = -1.5, COMP = 2.1, ALTURA = 1.55;
/** Símbolo no peito: tamanho (m) e posição na camiseta (y a partir do centro da peça). */
const LOGO = { tam: 0.12, y: 0.13, folga: 0.0015 };
/** Off-white de algodão (branco puro "estoura" sob os spots quentes). Só uma variação mínima. */
const CORES = [0xf3f1ea, 0xf0eee8, 0xf5f3ee];

/** Devolve o grupo da arara (a TV usa o tamanho dele para saber quando a arara a tapa). */
export function criarArara(cena: THREE.Scene, mundo: Mundo): THREE.Group {
  const g = new THREE.Group();
  // 28 lados: com 10 o tubo mostrava as facetas de perto
  const tubo = (comp: number) => new THREE.CylinderGeometry(0.015, 0.015, comp, 28);

  // montantes, barra e pés (metal cromado)
  for (const dz of [-COMP / 2, COMP / 2]) {
    const montante = new THREE.Mesh(tubo(ALTURA), MAT.metalCromado);
    montante.position.set(X, ALTURA / 2, Z + dz);
    const pe = new THREE.Mesh(tubo(0.6), MAT.metalCromado);
    pe.rotation.z = Math.PI / 2;
    pe.position.set(X, 0.03, Z + dz);
    g.add(montante, pe);
  }
  const barra = new THREE.Mesh(tubo(COMP), MAT.metalCromado);
  barra.rotation.x = Math.PI / 2;
  barra.position.set(X, ALTURA, Z);
  g.add(barra);
  g.traverse((o) => { o.castShadow = true; });

  // camisetas penduradas, perpendiculares à barra
  const n = 13;
  // algodão: fosco + sheen (brilho aveludado nas bordas, típico de tecido). Sem mapa de malha:
  // listrinhas de 1 pixel viravam "chuvisco" de perto; o relevo agora vem das dobras do pano.
  const algodao = new THREE.MeshPhysicalMaterial({
    roughness: 0.92, sheen: 1, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xffffff),
  });
  const geoCamiseta = geometriaCamiseta();
  const camisetas = new THREE.InstancedMesh(geoCamiseta, algodao, n);
  // estampa: plano pequeno com o símbolo, colado na frente (+Z) de cada camiseta.
  // alphaTest recorta o círculo sem precisar de transparência (que exigiria ordenar as peças).
  const estampa = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(LOGO.tam, LOGO.tam),
    new THREE.MeshStandardMaterial({
      map: texturaSimbolo(), alphaTest: 0.5, roughness: 0.8,
      // empurra a estampa um tiquinho para a frente na hora de desenhar: sem "briga" com o pano
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
    n,
  );
  const local = new THREE.Matrix4().makeTranslation(0, LOGO.y, frenteDoPeito(geoCamiseta) + LOGO.folga);
  const cabides = new THREE.InstancedMesh(geometriaCabide(), MAT.metalPreto, n);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const um = new THREE.Vector3(1, 1, 1);
  const cor = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const z = Z - COMP / 2 + 0.15 + (i * (COMP - 0.3)) / (n - 1);
    const ruido = Math.sin(i * 78.233) * 0.5;
    e.set(0, ruido * 0.15, ruido * 0.04);
    q.setFromEuler(e);
    pos.set(X + ruido * 0.03, ALTURA - 0.4, z);
    camisetas.setMatrixAt(i, m.compose(pos, q, um));
    estampa.setMatrixAt(i, m.multiply(local)); // mesma pose da camiseta + deslocamento até o peito
    camisetas.setColorAt(i, cor.setHex(CORES[i % CORES.length]));
    pos.set(X, ALTURA - 0.075, z);
    cabides.setMatrixAt(i, m.compose(pos, q, um));
  }
  camisetas.castShadow = camisetas.receiveShadow = true;
  estampa.receiveShadow = true;
  g.add(camisetas, cabides, estampa);
  cena.add(g);
  registrarColisor(mundo, g, 0.05);
  return g;
}

/**
 * Até onde o pano vai para a frente (+Z) na área da estampa. A frente da camiseta é feita de
 * poucos triângulos grandes (a ExtrudeGeometry só tem pontos no contorno), então a curvatura
 * calculada nos pontos não vale no meio do peito. Em vez de chutar, "atira" raios de teste
 * de frente para trás em 9 pontos da estampa e pega o mais saliente. Roda uma vez, na montagem.
 */
function frenteDoPeito(geo: THREE.BufferGeometry): number {
  const malha = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const raio = new THREE.Raycaster();
  const origem = new THREE.Vector3();
  const paraTras = new THREE.Vector3(0, 0, -1);
  const meio = LOGO.tam / 2;
  let maxZ = 0;
  for (const dx of [-meio, 0, meio]) {
    for (const dy of [-meio, 0, meio]) {
      raio.set(origem.set(dx, LOGO.y + dy, 1), paraTras);
      const acerto = raio.intersectObject(malha)[0];
      if (acerto) maxZ = Math.max(maxZ, acerto.point.z);
    }
  }
  (malha.material as THREE.Material).dispose();
  return maxZ;
}

// ---- molde da camiseta (metros; centro da peça na origem, frente = +Z) ----
const BARRA_Y = -0.36;    // barra (embaixo)
const MEIA_LARG = 0.235;  // meia-largura do corpo (camiseta M ≈ 47 cm)
const ESTUFA = 0.012;     // quanto frente/costas se afastam do meio (pano não é folha)

/** Linha de cima do corpo: gola em "U" no meio, ombros caindo para os lados. */
function topoCorpo(x: number): number {
  const ax = Math.abs(x);
  if (ax < 0.075) return 0.33 - 0.06 * Math.cos((ax / 0.075) * Math.PI / 2);
  return 0.33 - 0.04 * Math.pow((ax - 0.075) / 0.16, 1.3);
}

/**
 * Deslocamento do pano inteiro (igual na frente e nas costas, então nada se cruza): leve curva
 * do cabide nos ombros + dobras verticais de caimento, mais fundas perto da barra.
 */
function caimento(x: number, y: number): number {
  const baixo = THREE.MathUtils.clamp((0.3 - y) / 0.66, 0, 1); // 0 nos ombros, 1 na barra
  return 0.05 * x * x
    + 0.007 * Math.pow(baixo, 1.6) * Math.sin(x * 28 + 1.3)
    + 0.0025 * baixo * Math.sin(x * 61 + y * 9);
}

/** Corpo: u de 0 a 1 (lado a lado), v de 0 (barra) a 1 (ombro/gola). lado = +1 frente, −1 costas. */
function pontoCorpo(u: number, v: number, lado: number, alvo: THREE.Vector3): THREE.Vector3 {
  const r = u * 2 - 1;
  const x = r * MEIA_LARG;
  const base = BARRA_Y + 0.005 * Math.sin(x * 25); // barra levemente ondulada
  const y = base + v * (topoCorpo(x) - base);
  // "almofada": máximo no meio, zero nas bordas (frente e costas se encontram sem quina)
  const estufa = ESTUFA * Math.sqrt(Math.max(0, 1 - r * r)) * Math.sqrt(Math.sin(Math.PI * v));
  return alvo.set(x, y, caimento(x, y) + lado * estufa);
}

/** Manga direita (x > 0): s de 0 (costura, escondida dentro do corpo) a 1 (punho); t de baixo a cima. */
function pontoManga(s: number, t: number, lado: number, alvo: THREE.Vector3): THREE.Vector3 {
  // costura (axila → ombro) e punho (baixo → cima): a manga desce ~30° para fora
  const cx = 0.18 + (0.205 - 0.18) * t, cy = 0.1 + (0.29 - 0.1) * t;
  const px = 0.345 + (0.375 - 0.345) * t, py = 0.02 + (0.17 - 0.02) * t;
  const x = cx + (px - cx) * s, y = cy + (py - cy) * s;
  // estufa zero na costura (some dentro do corpo) e no punho (fecha a manga)
  const estufa = 0.009 * Math.sqrt(Math.sin(Math.PI * t)) * Math.sqrt(Math.sin(Math.PI * s));
  return alvo.set(x, y, caimento(x, y) + lado * estufa);
}

/**
 * Um painel de pano. Nas costas o parâmetro "a" é percorrido ao contrário: espelhar o Z inverte
 * a ordem dos triângulos, e inverter "a" desfaz isso — as duas faces ficam viradas para fora.
 */
function painel(
  fn: (a: number, b: number, lado: number, alvo: THREE.Vector3) => THREE.Vector3,
  lado: number, segA: number, segB: number, espelharX = false,
): THREE.BufferGeometry {
  const inverte = (lado < 0) !== espelharX; // espelhar X também inverte a ordem
  return new ParametricGeometry((a, b, alvo) => {
    fn(inverte ? 1 - a : a, b, lado, alvo);
    if (espelharX) alvo.x = -alvo.x;
  }, segA, segB);
}

/** Camiseta inteira: corpo (frente + costas) e duas mangas (frente + costas cada). */
function geometriaCamiseta(): THREE.BufferGeometry {
  const partes = [
    painel(pontoCorpo, 1, 28, 36), painel(pontoCorpo, -1, 28, 36),
    painel(pontoManga, 1, 10, 10), painel(pontoManga, -1, 10, 10),
    painel(pontoManga, 1, 10, 10, true), painel(pontoManga, -1, 10, 10, true),
  ];
  const g = mergeGeometries(partes);
  for (const p of partes) p.dispose();
  if (!g) throw new Error('Falha ao montar a camiseta');
  return g;
}

/** Cabide: gancho em cima + dois braços inclinados (ombros). */
function geometriaCabide(): THREE.BufferGeometry {
  const gancho = new THREE.TorusGeometry(0.025, 0.004, 10, 28, Math.PI * 1.3);
  gancho.rotateZ(-Math.PI * 0.15);
  gancho.translate(0, 0.075, 0);
  const pescoco = new THREE.CylinderGeometry(0.004, 0.004, 0.04, 12);
  pescoco.translate(0, 0.035, 0);
  const bracos: THREE.BufferGeometry[] = [];
  for (const lado of [-1, 1]) {
    const b = new THREE.CylinderGeometry(0.005, 0.005, 0.22, 12);
    b.rotateZ(lado * (Math.PI / 2 - 0.42));
    b.translate(lado * 0.1, -0.03 + 0.045, 0);
    bracos.push(b);
  }
  const g = mergeGeometries([gancho, pescoco, ...bracos]);
  if (!g) throw new Error('Falha ao montar o cabide');
  for (const parte of [gancho, pescoco, ...bracos]) parte.dispose();
  return g;
}
