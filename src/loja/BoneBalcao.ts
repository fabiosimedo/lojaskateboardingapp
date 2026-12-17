// Boné da marca (fiel ao bone.webp) exposto num suporte em cima do balcão.
// O boné vem do molde compartilhado (modeloBone.ts); aqui só ficam o suporte e a posição.

import * as THREE from 'three';
import { BALCAO } from './Balcao.ts';
import { MAT } from './materiais.ts';
import { BONE_MEDIDAS, criarBones } from './modeloBone.ts';

const ALTURA_SUPORTE = 0.2;
/** Onde fica no tampo: perto da ponta do balcão que dá para a porta, para ser visto ao entrar. */
const POS = { x: BALCAO.x + 0.04, z: BALCAO.z + BALCAO.comprimento / 2 - 0.4 };
/** Giro: a frente aponta entre a porta (+Z) e o centro da loja (+X) — vista "3/4" da foto. */
const GIRO = -Math.PI * 0.4;
/** Aba levemente para cima no suporte: de pé, olhando o balcão, a aba fica à vista. */
const INCLINACAO = 0.06;

export function criarBoneBalcao(cena: THREE.Scene): void {
  const topoBalcao = BALCAO.altura + 0.05;

  const suporte = criarSuporte();
  suporte.position.set(POS.x, topoBalcao, POS.z);
  suporte.rotation.y = GIRO;
  cena.add(suporte);

  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(POS.x, topoBalcao + ALTURA_SUPORTE, POS.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, GIRO, INCLINACAO, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  criarBones(cena, [{ matriz: m, cor: 0x1c1c1c, corNome: 0xf2f2f2 }]);
}

/** Suporte de boné: base redonda, haste e "cabeça" oval que preenche a copa (preto fosco). */
function criarSuporte(): THREE.Group {
  const g = new THREE.Group();
  const preto = MAT.metalPreto;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.012, 40), preto);
  base.position.y = 0.006;
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, ALTURA_SUPORTE, 16), preto);
  haste.position.y = ALTURA_SUPORTE / 2;
  // cabeça: meia-esfera achatada um pouco menor que a copa (fica escondida dentro dela)
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), preto);
  cabeca.scale.set(BONE_MEDIDAS.tras * 0.9, BONE_MEDIDAS.altura * 0.82, 0.09 * 0.9);
  cabeca.position.y = ALTURA_SUPORTE;
  cabeca.rotation.z = INCLINACAO;
  g.add(base, haste, cabeca);
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return g;
}
