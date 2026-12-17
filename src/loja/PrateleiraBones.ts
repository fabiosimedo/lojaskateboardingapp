// Parede da direita: painel de madeira com prateleirinhas e um boné da marca em cada (4 × 4).
// Os bonés vêm do molde do bone.webp (modeloBone.ts) em várias cores — a "linha" da loja.
// Cada boné fica DE PÉ num suporte baixo (como o do balcão), girado 3/4 para a entrada (logo e
// nome bordado à vista de quem chega) e inclinado conforme a fileira: os de cima "olham" para
// baixo e os de baixo para cima, sempre na direção do olho do visitante (1,6 m).
// Prateleiras = 1 InstancedMesh; suportes = 2; bonés = 4 InstancedMesh para os 16.

import * as THREE from 'three';
import type { Mundo } from '../ecs/Mundo.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

const SUPORTE_ALT = 0.06;       // m — pezinho baixo: o boné "flutua" um pouco acima da prateleira
/** Giro 3/4: a frente aponta entre o corredor (−X) e a entrada (+Z). */
const GIRO_34 = Math.PI + 0.4;
/** Inclinação (rad) por fileira, de baixo para cima: + = aba para cima, − = aba para baixo. */
const INCLINA_FILEIRA = [0.14, 0.05, -0.06, -0.16];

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
  const um = new THREE.Vector3(1, 1, 1);
  const [geoPe, geoCabeca] = geometriasSuporte();
  const pes = new THREE.InstancedMesh(geoPe, MAT.metalPreto, total);
  const cabecas = new THREE.InstancedMesh(geoCabeca, MAT.metalPreto, total);
  let i = 0;
  for (let lin = 0; lin < linhas; lin++) {
    for (let col = 0; col < colunas; col++) {
      const y = 0.8 + lin * 0.45;
      const z = -1.2 + col * 0.8;
      m.makeTranslation(PAREDE_X - PROF / 2, y, z);
      prateleiras.setMatrixAt(i, m);

      // aba virada para o cliente, em 3/4, com um desvio leve diferente em cada boné
      e.set(0, GIRO_34 + Math.sin(i * 12.9898) * 0.08, INCLINA_FILEIRA[lin], 'YXZ');
      q.setFromEuler(e);
      // centro da copa a 17 cm da parede: a nuca não encosta e a aba não passa da prateleira
      pos.set(PAREDE_X - 0.17, y + 0.0125 + SUPORTE_ALT, z);
      const [cor, corNome] = CORES[(i * 3) % CORES.length];
      const matriz = new THREE.Matrix4().compose(pos, q, esc);
      poses.push({ matriz, cor, corNome });
      // pé do suporte: só gira em Y (fica reto na prateleira); a cabeça acompanha o boné
      pes.setMatrixAt(i, m.compose(pos.set(PAREDE_X - 0.17, y + 0.0125, z), q.setFromEuler(e.set(0, 0, 0)), um));
      cabecas.setMatrixAt(i, matriz);
      i++;
    }
  }
  prateleiras.castShadow = prateleiras.receiveShadow = true;
  cena.add(prateleiras);
  for (const suporte of [pes, cabecas]) {
    suporte.castShadow = suporte.receiveShadow = true;
    suporte.computeBoundingSphere();
    cena.add(suporte);
  }
  criarBones(cena, poses);

  // colisor: painel + prateleiras
  const ent = registrarColisor(mundo, painel);
  const c = mundo.colisor.get(ent)!;
  c.minX = PAREDE_X - PROF - 0.04;
}

/**
 * Suporte baixo de boné (preto fosco), em 2 partes: pé (base + haste, sempre reto) e cabeça
 * (meia-esfera achatada que preenche a copa e gira junto com o boné). Medidas no tamanho do
 * boné já escalado (ESCALA).
 */
function geometriasSuporte(): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const base = new THREE.CylinderGeometry(0.05, 0.055, 0.01, 32);
  base.translate(0, 0.005, 0);
  const haste = new THREE.CylinderGeometry(0.008, 0.008, SUPORTE_ALT, 12);
  haste.translate(0, SUPORTE_ALT / 2, 0);
  const pe = mergeGeometries([base, haste]);
  base.dispose(); haste.dispose();
  if (!pe) throw new Error('Falha ao montar o suporte do boné');
  const cabeca = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  // dentro da copa (unidades do boné SEM escala: a matriz da cabeça é a mesma do boné)
  cabeca.scale(BONE_MEDIDAS.tras * 0.9, BONE_MEDIDAS.altura * 0.82, 0.081);
  return [pe, cabeca];
}
