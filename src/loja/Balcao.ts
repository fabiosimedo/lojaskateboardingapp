// Balcão de madeira à esquerda da entrada (paralelo à parede, com o expositor de shapes atrás).

import * as THREE from 'three';
import type { Mundo } from '../ecs/Mundo.ts';
import { MAT } from './materiais.ts';
import { texturaPlacaBalcao } from './texturas.ts';
import { caixa, caixaArredondada, registrarColisor } from './util.ts';

export const BALCAO = { x: -3.0, z: 1.6, comprimento: 2.4, largura: 0.6, altura: 0.95 };

export function criarBalcao(cena: THREE.Scene, mundo: Mundo): void {
  const { x, z, comprimento, largura, altura } = BALCAO;
  const g = new THREE.Group();
  g.add(caixaArredondada(largura, altura - 0.08, comprimento, MAT.madeiraEscura, x, 0.08 + (altura - 0.08) / 2, z, 0.012));
  // tampo um pouco maior e mais claro (como o banco de madeira da referência)
  g.add(caixaArredondada(largura + 0.12, 0.05, comprimento + 0.1, MAT.madeiraTampo, x, altura + 0.025, z, 0.015));
  // rodapé recuado escuro: dá sensação de peça "flutuando"
  g.add(caixa(largura - 0.06, 0.08, comprimento - 0.06, MAT.metalPreto, x, 0.04, z, false));
  // maquininha de cartão (o boné em destaque fica no outro lado do tampo: BoneBalcao.ts)
  g.add(caixaArredondada(0.2, 0.08, 0.26, MAT.metalPreto, x - 0.05, altura + 0.09, z - 0.75, 0.015));
  // placa preta "LOJA skateboardingapp" na frente do balcão (lado virado para o salão, +X).
  // Plano a 4 mm da madeira: perto o bastante para parecer colado, longe o bastante para não piscar.
  const placa = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.4),
    new THREE.MeshStandardMaterial({ map: texturaPlacaBalcao(), roughness: 0.75 }),
  );
  placa.rotation.y = Math.PI / 2; // olha para +X (centro da loja)
  placa.position.set(x + largura / 2 + 0.004, 0.55, z);
  placa.receiveShadow = true;
  g.add(placa);
  cena.add(g);
  registrarColisor(mundo, g);
}
