// Par de tênis preto genérico (sem marca) em cima do nicho baixo, ao lado da estante.
// Modelado por código: o PERFIL lateral do tênis é desenhado como uma forma 2D e "esticado"
// na largura (ExtrudeGeometry); depois o pé é afinado no calcanhar, no bico e no peito do pé
// para deixar de parecer um bloco. Solado + cadarço off-white (mesmo material, uma malha só)
// e a "boca" do tênis escura no calcanhar — os dois detalhes que fazem o olho ler "tênis".
// 3 InstancedMesh (cabedal, solado+cadarço, boca) com 2 pés cada = 3 draw calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NICHO } from './ExpositorTabua.ts';

const COMP = 0.28;   // m — tênis tamanho ~41
const LARG = 0.095;

/** Curva do peito do pé (onde fica o cadarço) — a MESMA usada no perfil do cabedal. */
const PEITO = new THREE.QuadraticBezierCurve(
  new THREE.Vector2(0.108, 0.106), new THREE.Vector2(0.15, 0.088), new THREE.Vector2(0.205, 0.062),
);

export function criarTenis(cena: THREE.Scene): void {
  const cabedal = new THREE.InstancedMesh(
    geometriaCabedal(),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.78 }),
    2,
  );
  const solado = new THREE.InstancedMesh(
    geometriaSolado(),
    new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.6 }),
    2,
  );
  const boca = new THREE.InstancedMesh(
    geometriaBoca(),
    new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 1 }),
    2,
  );

  // bico apontando para dentro da loja (+X), um pé levemente girado: "arrumado à mão"
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const um = new THREE.Vector3(1, 1, 1);
  const zBase = NICHO.z - NICHO.comprimento / 2 + 0.3; // ponta do nicho perto da estante
  const pes = [
    { dz: 0, dx: 0, giro: 0.08 },
    { dz: 0.13, dx: 0.015, giro: -0.05 },
  ];
  pes.forEach((p, i) => {
    pos.set(NICHO.x + p.dx, NICHO.altura, zBase + p.dz);
    q.setFromEuler(e.set(0, p.giro, 0));
    m.compose(pos, q, um);
    cabedal.setMatrixAt(i, m);
    solado.setMatrixAt(i, m);
    boca.setMatrixAt(i, m);
  });
  for (const malha of [cabedal, solado, boca]) {
    malha.castShadow = malha.receiveShadow = true;
    malha.computeBoundingSphere();
    cena.add(malha);
  }
}

/**
 * Afina o tênis visto de cima: calcanhar e bico mais estreitos que a parte da frente do pé,
 * e (no cabedal) mais estreito em cima que embaixo. x vai de −COMP/2 (calcanhar) a +COMP/2 (bico).
 */
function afinar(g: THREE.BufferGeometry, topo: boolean): void {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) + COMP / 2) / COMP; // 0 = calcanhar, 1 = bico
    // mais largo a ~65% do comprimento (onde ficam os dedos), afinando para as pontas
    let f = 0.72 + 0.3 * Math.sin(Math.min(1, t / 0.65) * Math.PI / 2);
    if (t > 0.65) f -= ((t - 0.65) / 0.35) ** 2 * 0.3;
    if (topo) f *= 1 - 0.38 * THREE.MathUtils.clamp(p.getY(i) / 0.1, 0, 1);
    p.setZ(i, p.getZ(i) * f);
  }
  g.computeVertexNormals();
}

/** Perfil lateral do cabedal (calcanhar à esquerda, bico à direita), com a gola rebaixada. */
function geometriaCabedal(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.006, 0.022);
  s.lineTo(0.0, 0.068);                                   // contraforte do calcanhar
  s.quadraticCurveTo(0.002, 0.098, 0.022, 0.1);           // topo de trás da gola
  s.quadraticCurveTo(0.055, 0.08, 0.088, 0.088);          // gola rebaixada (tornozelo)
  s.lineTo(0.108, 0.106);                                  // lingueta
  s.quadraticCurveTo(PEITO.v1.x, PEITO.v1.y, PEITO.v2.x, PEITO.v2.y); // descida do cadarço
  s.quadraticCurveTo(0.268, 0.05, 0.274, 0.03);           // biqueira arredondada
  s.lineTo(0.268, 0.022);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: LARG - 0.016, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006,
    bevelSegments: 3, curveSegments: 10,
  });
  g.translate(-COMP / 2, 0, -(LARG - 0.016) / 2);
  afinar(g, true);
  return g;
}

/** Solado: faixa baixa com bico levemente levantado, um pouco mais largo que o cabedal. */
function geometriaSolado(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0.004, 0);
  s.lineTo(0.262, 0);
  s.quadraticCurveTo(0.284, 0.002, 0.282, 0.026);         // bico sobe um pouco
  s.lineTo(-0.004, 0.026);
  s.quadraticCurveTo(-0.008, 0.004, 0.004, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: LARG - 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003,
    bevelSegments: 2, curveSegments: 8,
  });
  g.translate(-COMP / 2, 0.003, -(LARG - 0.006) / 2);
  afinar(g, false);

  // cadarço: 5 laços atravessados no peito do pé, acompanhando a inclinação da curva
  const lacos: THREE.BufferGeometry[] = [];
  const ponto = new THREE.Vector2(), tangente = new THREE.Vector2();
  for (let k = 0; k < 5; k++) {
    const t = 0.12 + k * 0.19;
    PEITO.getPoint(t, ponto);
    PEITO.getTangent(t, tangente);
    const laco = new THREE.BoxGeometry(0.007, 0.004, 0.034 - k * 0.002);
    laco.rotateZ(Math.atan2(tangente.y, tangente.x));
    // + bevel (0,8 cm) + meia espessura: o laço fica por cima do tecido, não enterrado
    laco.translate(ponto.x - COMP / 2, ponto.y + 0.0085, 0);
    lacos.push(laco);
  }
  const tudo = mergeGeometries([g.toNonIndexed(), ...lacos.map((l) => l.toNonIndexed())]);
  if (!tudo) throw new Error('Falha ao montar o solado do tênis');
  for (const l of lacos) l.dispose();
  g.dispose();
  return tudo;
}

/** "Boca" do tênis: oval escuro e raso no topo do calcanhar (onde o pé entra). */
function geometriaBoca(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, 1, 1, 20);
  g.scale(0.04, 0.006, 0.021);
  g.rotateZ(-0.12); // acompanha a gola, que desce para a frente
  g.translate(0.052 - COMP / 2, 0.091, 0);
  return g;
}
