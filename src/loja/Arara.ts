// Arara de roupas no chão, lado esquerdo, logo depois do balcão (indo para o fundo da loja).
// Só camisetas BRANCAS (InstancedMesh, 1 draw call) com pequenos giros diferentes (parece
// "mexida"), relevo de malha, cabides de verdade e o SÍMBOLO da marca no peito (o mesmo dos
// bonés), feito como um adesivo que acompanha cada camiseta (mais 1 InstancedMesh).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mundo } from '../ecs/Mundo.ts';
import { MAT } from './materiais.ts';
import { texturaMalha, texturaSimbolo } from './texturas.ts';
import { registrarColisor } from './util.ts';

// Z: 0,8 m de corredor até o tampo do balcão (antes ficava em −2,4, longe demais)
const X = -3.0, Z = -1.5, COMP = 2.1, ALTURA = 1.55;
/** Símbolo no peito: tamanho (m) e posição na camiseta (y a partir do centro da peça). */
const LOGO = { tam: 0.12, y: 0.13, folga: 0.0015 };
/** Off-white de algodão (branco puro "estoura" sob os spots quentes). Só uma variação mínima. */
const CORES = [0xf3f1ea, 0xf0eee8, 0xf5f3ee];

export function criarArara(cena: THREE.Scene, mundo: Mundo): void {
  const g = new THREE.Group();
  const tubo = (comp: number) => new THREE.CylinderGeometry(0.015, 0.015, comp, 10);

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
  const algodao = new THREE.MeshStandardMaterial({ roughness: 0.95, normalMap: texturaMalha() });
  algodao.normalScale.setScalar(0.35);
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

/** Silhueta de camiseta extrudada (fininha, com borda arredondada). */
function geometriaCamiseta(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.2, -0.36);
  s.lineTo(0.2, -0.36);
  s.lineTo(0.2, 0.1);
  s.lineTo(0.27, 0.05);
  s.lineTo(0.33, 0.2);
  s.lineTo(0.17, 0.33);
  s.lineTo(0.07, 0.33);
  s.quadraticCurveTo(0, 0.27, -0.07, 0.33);
  s.lineTo(-0.17, 0.33);
  s.lineTo(-0.33, 0.2);
  s.lineTo(-0.27, 0.05);
  s.lineTo(-0.2, 0.1);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -0.002);
  // (UV da ExtrudeGeometry em metros → a textura de malha fica proporcional em todas)
  // tecido caído não é plano: barriga levemente curvada e barra um pouco para trás
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setZ(i, p.getZ(i) + 0.12 * x * x - 0.02 * Math.max(0, -y) + 0.003 * Math.sin(y * 40 + x * 7));
  }
  g.computeVertexNormals();
  return g;
}

/** Cabide: gancho em cima + dois braços inclinados (ombros). */
function geometriaCabide(): THREE.BufferGeometry {
  const gancho = new THREE.TorusGeometry(0.025, 0.004, 6, 12, Math.PI * 1.3);
  gancho.rotateZ(-Math.PI * 0.15);
  gancho.translate(0, 0.075, 0);
  const pescoco = new THREE.CylinderGeometry(0.004, 0.004, 0.04, 6);
  pescoco.translate(0, 0.035, 0);
  const bracos: THREE.BufferGeometry[] = [];
  for (const lado of [-1, 1]) {
    const b = new THREE.CylinderGeometry(0.005, 0.005, 0.22, 6);
    b.rotateZ(lado * (Math.PI / 2 - 0.42));
    b.translate(lado * 0.1, -0.03 + 0.045, 0);
    bracos.push(b);
  }
  const g = mergeGeometries([gancho, pescoco, ...bracos]);
  if (!g) throw new Error('Falha ao montar o cabide');
  for (const parte of [gancho, pescoco, ...bracos]) parte.dispose();
  return g;
}
