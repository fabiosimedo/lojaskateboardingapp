// Roupas dobradas em pilhas na estante alta atrás do balcão (como numa loja de verdade):
//   • 2 prateleiras de baixo: CALÇAS (jeans, preta, cáqui, cargo verde-oliva)
//   • prateleiras de cima: CAMISETAS em tons de algodão (branco, mostarda, pêssego, caramelo)
// Cada peça é uma caixinha arredondada: a quina redonda de cada camada pega a luz e forma as
// "linhas" da pilha. Leve bagunça (deslocamento e giro) para não parecer bloco de concreto.
// Tudo em 2 InstancedMesh (calças + camisetas) = 2 draw calls para ~120 peças.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ESTANTE } from './ExpositorTabua.ts';

/** Cores das camisetas (sem branco puro: estoura sob os spots quentes). */
const CORES_CAMISETA = [0xf1efe9, 0xd9a03c, 0xe6b597, 0xa8714f, 0xe9dcc4];
const CORES_CALCA = [0x3d5270, 0x232323, 0xb39a6c, 0x5e6142];

/** Medidas de uma peça dobrada (x = fundo da estante, y = espessura, z = largura). */
const CAMISETA = { fundo: 0.27, alt: 0.022, larg: 0.29, porPilha: 9 };
const CALCA = { fundo: 0.25, alt: 0.032, larg: 0.29, porPilha: 6 };
const PRATELEIRAS_DE_CALCA = 2;

/** Aleatório com semente: a "bagunça" sai igual em toda visita (nada pisca ao recarregar). */
function aleatorio(semente: number): () => number {
  let s = semente;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function criarRoupasDobradas(cena: THREE.Scene): void {
  const vaos = ESTANTE.prateleiras - 1;         // espaços entre prateleiras
  const pilhasPorVao = 2;
  const meiaLarg = (ESTANTE.largura - ESTANTE.espessura * 2) / 2;
  const zPilha = [-meiaLarg / 2, meiaLarg / 2];   // 2 pilhas lado a lado em cada vão

  const nCalcas = PRATELEIRAS_DE_CALCA * pilhasPorVao * CALCA.porPilha;
  const nCamisetas = (vaos - PRATELEIRAS_DE_CALCA) * pilhasPorVao * CAMISETA.porPilha;

  const tecido = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const jeans = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const camisetas = new THREE.InstancedMesh(
    new RoundedBoxGeometry(CAMISETA.fundo, CAMISETA.alt, CAMISETA.larg, 2, 0.009), tecido, nCamisetas);
  const calcas = new THREE.InstancedMesh(
    new RoundedBoxGeometry(CALCA.fundo, CALCA.alt, CALCA.larg, 2, 0.012), jeans, nCalcas);

  const rnd = aleatorio(20261217);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const escala = new THREE.Vector3(1, 1, 1);
  const cor = new THREE.Color();
  let iCam = 0, iCal = 0;

  for (let vao = 0; vao < vaos; vao++) {
    const ehCalca = vao < PRATELEIRAS_DE_CALCA;
    const peca = ehCalca ? CALCA : CAMISETA;
    const base = ESTANTE.yPrateleira(vao) + ESTANTE.espessura / 2;
    for (let p = 0; p < pilhasPorVao; p++) {
      // cada pilha tem UMA cor (como na foto); as cores vão "andando" de prateleira em prateleira
      const paleta = ehCalca ? CORES_CALCA : CORES_CAMISETA;
      const corPilha = paleta[(vao * pilhasPorVao + p) % paleta.length];
      // pilhas com alturas um pouco diferentes (umas mais vendidas que outras)
      const qtd = peca.porPilha - Math.floor(rnd() * 3);
      for (let k = 0; k < qtd; k++) {
        // peça encostada no fundo, com folga de 2 cm para a frente da prateleira
        pos.set(
          ESTANTE.x - ESTANTE.profundidade / 2 + 0.02 + peca.fundo / 2 + (rnd() - 0.5) * 0.016,
          base + peca.alt / 2 + k * peca.alt * 0.97, // 0,97: o tecido de cima amassa o de baixo
          ESTANTE.z + zPilha[p] + (rnd() - 0.5) * 0.014,
        );
        e.set(0, (rnd() - 0.5) * 0.06, 0);
        q.setFromEuler(e);
        // variação mínima de tom: cada peça é de um lote ligeiramente diferente
        cor.setHex(corPilha).multiplyScalar(0.96 + rnd() * 0.06);
        m.compose(pos, q, escala);
        if (ehCalca) { calcas.setMatrixAt(iCal, m); calcas.setColorAt(iCal++, cor); }
        else { camisetas.setMatrixAt(iCam, m); camisetas.setColorAt(iCam++, cor); }
      }
    }
  }
  // as pilhas têm alturas diferentes: desenha só as peças usadas
  camisetas.count = iCam;
  calcas.count = iCal;
  for (const malha of [camisetas, calcas]) {
    malha.receiveShadow = true;
    malha.castShadow = false; // dentro do nicho a sombra quase não aparece; poupa o mapa de sombras
    malha.computeBoundingSphere();
    cena.add(malha);
  }
}
