// Atalhos para montar o cenário (usados só na construção, fora do loop).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Entidade, Mundo } from '../ecs/Mundo.ts';

/** Cria uma caixa já posicionada (x, y, z = centro). */
export function caixa(
  largura: number, altura: number, profundidade: number,
  material: THREE.Material, x: number, y: number, z: number, sombra = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(largura, altura, profundidade), material);
  m.position.set(x, y, z);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

/**
 * Igual a caixa(), mas com as quinas arredondadas (raio em metros). Na marcenaria real nenhuma
 * borda é uma aresta perfeita: a luz "pega" na quina arredondada e a peça deixa de parecer de papel.
 */
export function caixaArredondada(
  largura: number, altura: number, profundidade: number,
  material: THREE.Material, x: number, y: number, z: number, raio = 0.01, sombra = true,
): THREE.Mesh {
  const r = Math.min(raio, largura / 2, altura / 2, profundidade / 2) * 0.999;
  const m = new THREE.Mesh(new RoundedBoxGeometry(largura, altura, profundidade, 2, r), material);
  m.position.set(x, y, z);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

const _caixa = new THREE.Box3();

/** Registra no ECS um colisor do tamanho do objeto (visto de cima). */
export function registrarColisor(mundo: Mundo, obj: THREE.Object3D, folga = 0): Entidade {
  obj.updateWorldMatrix(true, true);
  _caixa.setFromObject(obj);
  const e = mundo.criar();
  mundo.objeto3d.set(e, obj);
  mundo.colisor.set(e, {
    minX: _caixa.min.x - folga, maxX: _caixa.max.x + folga,
    minZ: _caixa.min.z - folga, maxZ: _caixa.max.z + folga,
  });
  return e;
}

/** Contorno de um shape de skate (retângulo com pontas redondas), comprimento no eixo Y. */
export function formaShape(comprimento: number, largura: number): THREE.Shape {
  const r = largura / 2;
  const meio = comprimento / 2 - r;
  const s = new THREE.Shape();
  s.moveTo(-r, -meio);
  s.lineTo(-r, meio);
  s.absarc(0, meio, r, Math.PI, 0, true);
  s.lineTo(r, -meio);
  s.absarc(0, -meio, r, 0, Math.PI, true);
  return s;
}
