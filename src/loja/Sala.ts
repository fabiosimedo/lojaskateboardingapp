// A caixa da loja: piso de tijolinhos, paredes off-white (com oitões até o telhado: Telhado.ts) e a frente de vidro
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

  // (sem forro: o teto é o telhado aparente — Telhado.ts)
  // paredes laterais sobem até passar a linha do telhado no beiral (sem fresta para fora)
  const altLateral = A + 0.7;
  const paredes: [number, number, number, number, number][] = [
    [0, -P / 2, 0, L, A],                       // fundo (telão) — o oitão completa em cima
    [-L / 2, 0, Math.PI / 2, P, altLateral],    // esquerda (shapes, arara)
    [L / 2, 0, -Math.PI / 2, P, altLateral],    // direita (bonés)
  ];
  for (const [x, z, giro, comp, alt] of paredes) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(comp, alt), MAT.parede);
    p.position.set(x, alt / 2, z);
    p.rotation.y = giro;
    p.receiveShadow = true;
    cena.add(p);
  }
  // oitões: a parede em "casinha" na frente e no fundo, fechando até o telhado.
  // Pentágono um pouco maior que o telhado: a sobra fica do lado de fora (não aparece).
  const oitao = new THREE.Shape();
  oitao.moveTo(-L / 2 - 0.05, A - 0.1);
  oitao.lineTo(L / 2 + 0.05, A - 0.1);
  oitao.lineTo(L / 2 + 0.05, A + 0.7);
  oitao.lineTo(0, CONFIG.loja.cumeeira + 0.6);
  oitao.lineTo(-L / 2 - 0.05, A + 0.7);
  oitao.closePath();
  const geoOitao = new THREE.ShapeGeometry(oitao);
  for (const [z, giro] of [[-P / 2 + 0.005, 0], [P / 2 - 0.005, Math.PI]] as const) {
    const o = new THREE.Mesh(geoOitao, MAT.parede);
    o.position.z = z;
    o.rotation.y = giro; // fundo olha para +Z, frente para −Z (os dois para dentro)
    o.receiveShadow = true;
    cena.add(o);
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
  // arte (marca) só na face de cima; as bordas finas ficam lisas (senão a arte aparece espremida)
  const borda = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 1 });
  tapete.material = [borda, borda, MAT.tapete, borda, borda, borda]; // ordem da Box: ±x, ±y, ±z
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
