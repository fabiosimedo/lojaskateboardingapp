// Parede esquerda, atrás do balcão — fiel à foto de referência (loja_exemplo.webp):
//   • UMA tábua-letreiro horizontal "skateboardingapp", envernizada, em 2 suportes pretos em "L"
//   • nicho baixo de madeira embaixo dela
//   • estante alta de nichos (vazia) ao lado
// Os dois spots logo acima (Iluminacao.ts) fazem os dois "fachos" quentes na parede.

import * as THREE from 'three';
import type { Mundo } from '../ecs/Mundo.ts';
import { MAT } from './materiais.ts';
import { texturaTabua } from './texturas.ts';
import { caixa, caixaArredondada, formaShape, registrarColisor } from './util.ts';

const PAREDE_X = -5;
/** Centro da tábua no eixo Z (o mesmo do balcão, que fica na frente dela). */
export const TABUA = { z: 1.6, y: 1.5, comprimento: 1.5, largura: 0.4 };

export function criarExpositorTabua(cena: THREE.Scene, mundo: Mundo): void {
  criarTabua(cena);
  criarNichoBaixo(cena, mundo);
  criarEstante(cena, mundo);
}

function criarTabua(cena: THREE.Scene): void {
  const { comprimento: C, largura: W, y, z } = TABUA;
  const esp = 0.025; // mais grossa que um shape real: na foto ela parece uma placa encorpada
  const geo = new THREE.ExtrudeGeometry(formaShape(C, W), {
    depth: esp, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24,
  });
  geo.rotateZ(Math.PI / 2); // comprimento passa para o eixo X (tábua deitada)
  // UV a partir da posição: a arte cobre a tábua inteira sem esticar (ExtrudeGeometry dá UV em metros)
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + C / 2) / C, (pos.getY(i) + W / 2) / W);
  }
  geo.rotateY(Math.PI / 2); // a face da arte (+Z) passa a olhar para dentro da loja (+X)

  // grupo 0 = faces (arte), grupo 1 = borda (lâminas de maple aparecendo, como num shape)
  const laca = new THREE.MeshPhysicalMaterial({
    map: texturaTabua(), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12,
  });
  const borda = new THREE.MeshStandardMaterial({ color: 0xd8c3a0, roughness: 0.5 });
  const tabua = new THREE.Mesh(geo, [laca, borda]);
  tabua.position.set(PAREDE_X + 0.075, y, z);
  tabua.castShadow = true;
  tabua.receiveShadow = true;
  cena.add(tabua);

  // 2 suportes em "L": placa presa na parede + braço que segura a tábua por baixo
  for (const dz of [-0.4, 0.4]) {
    const zz = z + dz;
    cena.add(caixaArredondada(0.02, 0.16, 0.06, MAT.metalPreto, PAREDE_X + 0.01, y - W / 2 - 0.05, zz, 0.006));
    cena.add(caixaArredondada(0.12, 0.03, 0.06, MAT.metalPreto, PAREDE_X + 0.07, y - W / 2 - 0.015, zz, 0.006));
    cena.add(caixaArredondada(0.02, 0.05, 0.06, MAT.metalPreto, PAREDE_X + 0.12, y - W / 2 + 0.01, zz, 0.006)); // batente
  }
}

/** Nicho baixo de madeira (aberto para a loja) por toda a largura da tábua. */
function criarNichoBaixo(cena: THREE.Scene, mundo: Mundo): void {
  const z = TABUA.z, comp = 2.6, prof = 0.36, alt = 0.42, t = 0.025;
  const x = PAREDE_X + prof / 2;
  const g = new THREE.Group();
  g.add(caixaArredondada(prof, t, comp, MAT.madeira, x, alt - t / 2, z, 0.006));       // tampo
  g.add(caixaArredondada(prof, t, comp, MAT.madeira, x, t / 2 + 0.04, z, 0.006));      // fundo
  g.add(caixa(prof, 0.04, comp - 0.04, MAT.metalPreto, x - 0.02, 0.02, z, false));     // rodapé recuado
  for (const dz of [-comp / 2, -comp / 6, comp / 6, comp / 2]) {
    g.add(caixaArredondada(prof, alt - 0.04, t, MAT.madeira, x, 0.04 + (alt - 0.04) / 2, z + dz - Math.sign(dz || 1) * t / 2, 0.006));
  }
  g.add(caixa(0.01, alt - 0.06, comp, MAT.madeiraEscura, PAREDE_X + 0.005, 0.04 + (alt - 0.04) / 2, z, false)); // fundo escuro do nicho
  cena.add(g);
  registrarColisor(mundo, g, 0.05);
}

/** Estante alta de nichos (como a da foto), encostada na parede, do lado do fundo da loja. */
function criarEstante(cena: THREE.Scene, mundo: Mundo): void {
  const larg = 0.75, prof = 0.36, alt = 2.7, t = 0.03;
  const z = TABUA.z - 2.6 / 2 - 0.08 - larg / 2; // logo depois do nicho baixo
  const x = PAREDE_X + prof / 2;
  const g = new THREE.Group();
  // laterais e fundo
  for (const dz of [-larg / 2 + t / 2, larg / 2 - t / 2]) {
    g.add(caixaArredondada(prof, alt, t, MAT.madeira, x, alt / 2, z + dz, 0.008));
  }
  g.add(caixa(0.012, alt - 0.02, larg - t * 2, MAT.madeiraEscura, PAREDE_X + 0.006, alt / 2, z, false));
  // prateleiras a cada ~30 cm (topo e base inclusos)
  const n = 9;
  for (let i = 0; i < n; i++) {
    const y = 0.06 + (i * (alt - 0.06 - t / 2)) / (n - 1);
    g.add(caixaArredondada(prof - 0.01, t, larg - t * 2, MAT.madeira, x + 0.005, y, z, 0.006));
  }
  g.add(caixa(prof - 0.04, 0.06, larg - t * 2, MAT.metalPreto, x - 0.02, 0.03, z, false));
  cena.add(g);
  registrarColisor(mundo, g, 0.05);
}
