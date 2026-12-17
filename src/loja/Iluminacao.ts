// Iluminação no estilo da foto de referência: ambiente escuro, spots pretos em trilhos
// presos por baixo das tesouras do telhado, jogando "fachos" quentes nas paredes e nos produtos.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from '../config.ts';
import { MAT } from './materiais.ts';
import { TESOURAS_Z, Y_BASE_LINHA } from './Telhado.ts';
import { caixa } from './util.ts';

interface Spot {
  pos: [number, number, number];
  alvo: [number, number, number];
  angulo: number;        // rad
  penumbra?: number;     // 0 = borda dura, 1 = bem suave (padrão 0.6)
  forca?: number;        // multiplica CONFIG.luz.intensidadeSpot
  sombra?: boolean;      // só os mais importantes (sombra custa caro)
}

/** Trilhos colados embaixo das linhas das tesouras; cabeças dos spots logo abaixo deles. */
const Y_TRILHO = Y_BASE_LINHA - 0.015;
const Y = Y_TRILHO - 0.11; // altura das cabeças dos spots

const SPOTS: Spot[] = [
  // tábua-letreiro: spots bem perto da parede → o facho "escorre" alongado, como na foto,
  // e a sombra dos suportes em "L" aparece embaixo da tábua
  { pos: [-4.4, Y, 1.15], alvo: [-4.98, 1.45, 1.15], angulo: 0.5, penumbra: 0.8, sombra: true },
  { pos: [-4.4, Y, 2.05], alvo: [-4.98, 1.45, 2.05], angulo: 0.5, penumbra: 0.8 },
  // estante de nichos
  { pos: [-4.0, Y, -0.15], alvo: [-4.9, 1.2, -0.15], angulo: 0.5, forca: 0.7, penumbra: 0.8 },
  // balcão
  { pos: [-2.4, Y, 1.6], alvo: [-3.0, 0.9, 1.6], angulo: 0.55, sombra: true },
  // bonés
  { pos: [4.2, Y, -0.6], alvo: [4.95, 1.5, -0.6], angulo: 0.55 },
  { pos: [4.2, Y, 0.6], alvo: [4.95, 1.5, 0.6], angulo: 0.55 },
  // arara
  { pos: [-2.4, Y, -2.4], alvo: [-3.0, 0.8, -2.4], angulo: 0.6 },
  // centro (luz de circulação, fraca e aberta)
  { pos: [0, Y, TESOURAS_Z[2]], alvo: [0, 0, TESOURAS_Z[2]], angulo: 0.9, forca: 0.6 },
];

export function criarIluminacao(cena: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  // reflexos suaves (verniz, metal, vidro) sem baixar nenhum HDR
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sala = new RoomEnvironment();
  cena.environment = pmrem.fromScene(sala, 0.04).texture;
  cena.environmentIntensity = CONFIG.luz.ambienteReflexos;
  sala.dispose();
  pmrem.dispose();

  cena.add(new THREE.HemisphereLight(0xfff1e0, 0x6a5e52, CONFIG.luz.hemisferio) /* chão quente rebate no teto */);

  // trilhos: correm ao longo da loja presos por baixo das linhas das tesouras (madeiramento);
  // o transversal fica colado embaixo de uma das linhas
  const comp = CONFIG.loja.profundidade - 1;
  for (const x of [-4.4, -2.4, 4.2]) cena.add(caixa(0.04, 0.03, comp, MAT.metalPreto, x, Y_TRILHO, 0, false));
  cena.add(caixa(6.6, 0.03, 0.04, MAT.metalPreto, 0.9, Y_TRILHO, TESOURAS_Z[2], false));
  cena.add(caixa(0.6, 0.03, 0.04, MAT.metalPreto, -4.2, Y_TRILHO, -0.15, false)); // ligação até o spot da estante

  // cabeça do spot: cilindro preto + "lâmpada" acesa na ponta
  const corpoGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.18, 16);
  corpoGeo.rotateX(Math.PI / 2); // eixo do cilindro em +Z (lookAt aponta +Z para o alvo)
  const lampadaGeo = new THREE.CircleGeometry(0.045, 16);
  lampadaGeo.translate(0, 0, 0.091);
  // cor acima de 1 (HDR): a lente "estoura" o branco e só ela ganha o halo do bloom
  const lampadaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d8).multiplyScalar(CONFIG.luz.brilhoLente) });
  const hasteGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8);

  let sombras = 0;
  for (const s of SPOTS) {
    const luz = new THREE.SpotLight(CONFIG.luz.corSpot, CONFIG.luz.intensidadeSpot * (s.forca ?? 1), 0, s.angulo, s.penumbra ?? 0.6, 2);
    luz.position.set(...s.pos);
    luz.target.position.set(...s.alvo);
    if (s.sombra && CONFIG.render.sombras && sombras < CONFIG.render.sombrasMax) {
      luz.castShadow = true;
      luz.shadow.mapSize.set(1024, 1024);
      luz.shadow.camera.near = 0.3;
      luz.shadow.camera.far = 6;
      luz.shadow.bias = -0.0005;
      luz.shadow.normalBias = 0.02;
      sombras++;
    }
    cena.add(luz, luz.target);

    const cabeca = new THREE.Group();
    cabeca.position.set(...s.pos);
    cabeca.add(new THREE.Mesh(corpoGeo, MAT.metalPreto), new THREE.Mesh(lampadaGeo, lampadaMat));
    cabeca.lookAt(...s.alvo);
    const haste = new THREE.Mesh(hasteGeo, MAT.metalPreto);
    haste.position.set(s.pos[0], s.pos[1] + 0.07, s.pos[2]);
    cena.add(cabeca, haste);
  }
}
