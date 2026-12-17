// Parede da direita: painel de madeira com prateleirinhas e um boné da marca em cada (4 × 4).
// Os bonés vêm do molde do bone.webp (modeloBone.ts) em várias cores — a "linha" da loja.
// Prateleiras = 1 InstancedMesh; bonés = 4 InstancedMesh para os 16.

import * as THREE from 'three';
import type { Mundo } from '../ecs/Mundo.ts';
import { MAT } from './materiais.ts';
import { BONE_MEDIDAS, criarBones, type PoseBone } from './modeloBone.ts';
import { caixa, registrarColisor } from './util.ts';

const PAREDE_X = 5;
const PROF = 0.36;              // fundura da prateleira (cabe o boné inteiro, com a aba)
const ESCALA = 1.1;             // um pouco maior que o real: lê melhor de longe
/** Linha de cores da marca: [tecido, nome bordado]. */
const CORES: [number, number][] = [
  [0x1c1c1c, 0xf2f2f2], // preto (o do bone.webp)
  [0xe4e1da, 0x222222], // off-white
  [0x8a8a8a, 0xf2f2f2], // cinza mescla
  [0x1d2a44, 0xf2f2f2], // azul-marinho
  [0xc8b48f, 0x2a2a2a], // areia
  [0x4d5536, 0xf2f2f2], // verde-oliva
  [0x5a1c25, 0xf2f2f2], // vinho
  [0x333538, 0xf2f2f2], // grafite
];

// Boné apoiado numa superfície plana fica "deitado para trás": encosta na nuca e nas pontas
// da aba. Esse ângulo (≈17°) e a altura vêm das medidas do molde.
const INCLINA = Math.atan2(0.044, BONE_MEDIDAS.tras + 0.04);
const SOBE = BONE_MEDIDAS.tras * Math.sin(INCLINA) * ESCALA;

export function criarPrateleiraBones(cena: THREE.Scene, mundo: Mundo): void {
  const painel = caixa(0.04, 1.9, 3.3, MAT.madeira, PAREDE_X - 0.02, 1.55, 0);
  cena.add(painel);

  const colunas = 4, linhas = 4;
  const total = colunas * linhas;
  const prateleiras = new THREE.InstancedMesh(new THREE.BoxGeometry(PROF, 0.025, 0.56), MAT.madeira, total);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const esc = new THREE.Vector3(ESCALA, ESCALA, ESCALA);
  const poses: PoseBone[] = [];
  let i = 0;
  for (let lin = 0; lin < linhas; lin++) {
    for (let col = 0; col < colunas; col++) {
      const y = 0.8 + lin * 0.45;
      const z = -1.2 + col * 0.8;
      m.makeTranslation(PAREDE_X - PROF / 2, y, z);
      prateleiras.setMatrixAt(i, m);

      // aba virada para o cliente (−X): giro de 180° + um desvio leve diferente em cada boné
      e.set(0, Math.PI + Math.sin(i * 12.9898) * 0.18, INCLINA, 'YXZ');
      q.setFromEuler(e);
      const recuo = BONE_MEDIDAS.tras * Math.cos(INCLINA) * ESCALA + 0.03; // nuca perto da parede
      pos.set(PAREDE_X - recuo, y + 0.0125 + SOBE, z);
      const [cor, corNome] = CORES[(i * 3) % CORES.length];
      poses.push({ matriz: new THREE.Matrix4().compose(pos, q, esc), cor, corNome });
      i++;
    }
  }
  prateleiras.castShadow = prateleiras.receiveShadow = true;
  cena.add(prateleiras);
  criarBones(cena, poses);

  // colisor: painel + prateleiras
  const ent = registrarColisor(mundo, painel);
  const c = mundo.colisor.get(ent)!;
  c.minX = PAREDE_X - PROF - 0.04;
}
