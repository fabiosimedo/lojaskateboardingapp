// A caixa da loja: piso de concreto, paredes off-white, teto escuro e a frente de vidro
// com a porta (entrada E saída) olhando para uma rua à noite.
// Eixos: X = esquerda(−)/direita(+), Z = fundo(−)/porta(+). A porta fica em z = +5.

import * as THREE from 'three';
import { CONFIG } from '../config.ts';
import { MAT } from './materiais.ts';
import { texturaRua } from './texturas.ts';
import { caixa } from './util.ts';

export function criarSala(cena: THREE.Scene): void {
  const { largura: L, profundidade: P, altura: A } = CONFIG.loja;
  const frenteZ = P / 2;

  // piso
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(L, P), MAT.piso);
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  cena.add(piso);

  // teto
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(L, P), MAT.teto);
  teto.rotation.x = Math.PI / 2;
  teto.position.y = A;
  cena.add(teto);

  // paredes: fundo, esquerda, direita (planos virados para dentro)
  const paredes: [number, number, number, number][] = [
    [0, -P / 2, 0, L],             // fundo (telão)
    [-L / 2, 0, Math.PI / 2, P],   // esquerda (shapes, arara)
    [L / 2, 0, -Math.PI / 2, P],   // direita (bonés)
  ];
  for (const [x, z, giro, comp] of paredes) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(comp, A), MAT.parede);
    p.position.set(x, A / 2, z);
    p.rotation.y = giro;
    p.receiveShadow = true;
    cena.add(p);
  }

  // rodapé escuro: separa parede e piso, como em loja de verdade
  cena.add(caixa(L, 0.08, 0.02, MAT.metalPreto, 0, 0.04, -P / 2 + 0.01, false));
  cena.add(caixa(0.02, 0.08, P, MAT.metalPreto, -L / 2 + 0.01, 0.04, 0, false));
  cena.add(caixa(0.02, 0.08, P, MAT.metalPreto, L / 2 - 0.01, 0.04, 0, false));

  // ---- frente: vitrine de vidro + porta ----
  const vaoX = 4.2;      // vidro vai de -4.2 a +4.2
  const vaoAltura = 2.6;
  cena.add(caixa(L / 2 - vaoX, A, 0.12, MAT.parede, -(L / 2 + vaoX) / 2, A / 2, frenteZ + 0.06));
  cena.add(caixa(L / 2 - vaoX, A, 0.12, MAT.parede, (L / 2 + vaoX) / 2, A / 2, frenteZ + 0.06));
  cena.add(caixa(vaoX * 2, A - vaoAltura, 0.12, MAT.parede, 0, (A + vaoAltura) / 2, frenteZ + 0.06));

  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(vaoX * 2, vaoAltura), MAT.vidro);
  vidro.position.set(0, vaoAltura / 2, frenteZ + 0.02);
  vidro.rotation.y = Math.PI;
  vidro.renderOrder = 1; // transparente desenha depois da rua
  cena.add(vidro);

  // caixilhos pretos (montantes) e a moldura da porta (centro, -0.7 a 0.7)
  for (const x of [-vaoX, -2.5, -0.7, 0.7, 2.5, vaoX]) {
    cena.add(caixa(0.06, vaoAltura, 0.08, MAT.metalPreto, x, vaoAltura / 2, frenteZ + 0.02, false));
  }
  cena.add(caixa(vaoX * 2, 0.06, 0.08, MAT.metalPreto, 0, vaoAltura, frenteZ + 0.02, false));
  cena.add(caixa(vaoX * 2, 0.08, 0.08, MAT.metalPreto, 0, 0.04, frenteZ + 0.02, false));
  cena.add(caixa(1.4, 0.05, 0.06, MAT.metalPreto, 0, 2.3, frenteZ + 0.02, false)); // travessa da porta

  // puxadores da porta dupla
  for (const x of [-0.12, 0.12]) {
    cena.add(caixa(0.025, 0.6, 0.025, MAT.metalCromado, x, 1.1, frenteZ - 0.04, false));
  }

  // placa SAÍDA acima da porta (indica onde sair)
  const placa = criarPlacaSaida();
  placa.position.set(0, 2.85, frenteZ - 0.02);
  placa.rotation.y = Math.PI;
  cena.add(placa);

  // tapete de entrada
  const tapete = caixa(1.6, 0.012, 0.9, MAT.tapete, 0, 0.006, frenteZ - 0.6, false);
  cena.add(tapete);

  // ---- lado de fora: calçada + rua noturna (imagem desfocada, não recebe luz) ----
  const calcada = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.9 }));
  calcada.rotation.x = -Math.PI / 2;
  calcada.position.set(0, -0.01, frenteZ + 1.5);
  cena.add(calcada);

  const rua = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 6.5),
    new THREE.MeshBasicMaterial({ map: texturaRua(), color: 0x9a9a9a }),
  );
  rua.position.set(0, 2.2, frenteZ + 3);
  rua.rotation.y = Math.PI;
  cena.add(rua);
}

function criarPlacaSaida(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d3b1e';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#5dff8a';
  ctx.font = '800 54px system-ui, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SAÍDA', 128, 50);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  // MeshBasic: a placa "acende" sozinha, sem depender das luzes
  return new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: t }));
}
