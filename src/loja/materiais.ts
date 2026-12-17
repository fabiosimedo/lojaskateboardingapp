// Materiais compartilhados da loja (reaproveitar = menos memória e menos trocas na GPU).
// Começam com texturas em Canvas e, se as fotos PBR existirem em public/assets/texturas/,
// ganham cor, relevo e brilho fotográficos (ver texturasPBR.ts).

import * as THREE from 'three';
import { texturaConcreto, texturaMadeira, texturaParede } from './texturas.ts';
import { aplicarPBR } from './texturasPBR.ts';

export const MAT = {
  /** Marcenaria clara (estantes, painéis), como na referência. */
  madeira: new THREE.MeshStandardMaterial({ map: texturaMadeira('#b88a57', 1, 1, 1), roughness: 0.62 }),
  /** Tampo do balcão: mais claro e um pouco mais liso (verniz). */
  madeiraTampo: new THREE.MeshStandardMaterial({ map: texturaMadeira('#c99a63', 2, 2, 1), roughness: 0.45 }),
  /** Corpo do balcão: tom mais escuro. */
  madeiraEscura: new THREE.MeshStandardMaterial({ map: texturaMadeira('#8a6238', 3, 1, 1), roughness: 0.65 }),
  piso: new THREE.MeshStandardMaterial({ map: texturaConcreto(4, 4), roughness: 0.55, metalness: 0 }),
  parede: new THREE.MeshStandardMaterial({ map: texturaParede(4, 2), roughness: 0.92 }),
  teto: new THREE.MeshStandardMaterial({ color: 0x4a4541, roughness: 0.95 }),
  metalPreto: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4, metalness: 0.6 }),
  metalCromado: new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.2, metalness: 1 }),
  vidro: new THREE.MeshStandardMaterial({
    color: 0x9fb4c0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false,
  }),
  tapete: new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 1 }),
};

// ---- fotos PBR (opcionais) ----
// Piso: concreto escurecido pela tinta e com rugosidade < 1 → os spots refletem "manchados"
// no chão, como no concreto queimado/encerado da foto de referência.
aplicarPBR(MAT.piso, { nome: 'concrete_floor_02', repetir: [5, 5], tinta: 0x7a7672, rugosidade: 0.75, relevo: 0.6 });
// Madeiras: o mesmo carvalho em três tons (tinta) — parece marcenaria de verdade, uma peça só.
aplicarPBR(MAT.madeira, { nome: 'oak_veneer_01', repetir: [1, 1], tinta: 0xffffff, rugosidade: 0.85, relevo: 0.5 });
aplicarPBR(MAT.madeiraTampo, { nome: 'oak_veneer_01', repetir: [2, 1], tinta: 0xfff2e0, rugosidade: 0.6, relevo: 0.4 });
aplicarPBR(MAT.madeiraEscura, { nome: 'oak_veneer_01', repetir: [2, 1], tinta: 0x9c7c5c, rugosidade: 0.9, relevo: 0.5 });
// Parede: mantém o off-white do Canvas; da foto vem só o relevo do gesso e o fosco irregular.
aplicarPBR(MAT.parede, { nome: 'painted_plaster_wall', repetir: [4, 2], cor: false, rugosidade: 1, relevo: 0.35 });
