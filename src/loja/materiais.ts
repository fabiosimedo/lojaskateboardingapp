// Materiais compartilhados da loja (reaproveitar = menos memória e menos trocas na GPU).
// Começam com texturas em Canvas e, se as fotos PBR existirem em public/assets/texturas/,
// ganham cor, relevo e brilho fotográficos (ver texturasPBR.ts).

import * as THREE from 'three';
import { TIJOLO, texturaMadeira, texturaParede, texturaTapete, texturasTijolinho } from './texturas.ts';
import { aplicarPBR } from './texturasPBR.ts';

export const MAT = {
  /** Marcenaria clara (estantes, painéis), como na referência. */
  madeira: new THREE.MeshStandardMaterial({ map: texturaMadeira('#b88a57', 1, 1, 1), roughness: 0.62 }),
  /** Tampo do balcão: mais claro e um pouco mais liso (verniz). */
  madeiraTampo: new THREE.MeshStandardMaterial({ map: texturaMadeira('#c99a63', 2, 2, 1), roughness: 0.45 }),
  /** Corpo do balcão: tom mais escuro. */
  madeiraEscura: new THREE.MeshStandardMaterial({ map: texturaMadeira('#8a6238', 3, 1, 1), roughness: 0.65 }),
  piso: criarPiso(),
  parede: new THREE.MeshStandardMaterial({ map: texturaParede(4, 2), roughness: 0.92 }),
  teto: new THREE.MeshStandardMaterial({ color: 0x4a4541, roughness: 0.95 }),
  metalPreto: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4, metalness: 0.6 }),
  // aço escovado: com rugosidade 0,2 o metal virava espelho do reflexo fraco da sala e ficava
  // "manchado" de perto; 0,38 espalha o brilho num risco suave ao longo do tubo
  metalCromado: new THREE.MeshStandardMaterial({ color: 0xd6d6d6, roughness: 0.38, metalness: 0.9 }),
  vidro: new THREE.MeshStandardMaterial({
    color: 0x9fb4c0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false,
  }),
  tapete: new THREE.MeshStandardMaterial({ map: texturaTapete(), roughness: 1 }), // com a marca (texturas.ts)
};

// ---- fotos PBR (opcionais) ----
// Piso: tijolinhos desenhados por código (texturas.ts). Sem foto PBR aqui: a foto de concreto
// (concrete_floor_02) substituiria os tijolos se um dia fosse baixada.
// Madeiras: o mesmo carvalho em três tons (tinta) — parece marcenaria de verdade, uma peça só.
aplicarPBR(MAT.madeira, { nome: 'oak_veneer_01', repetir: [1, 1], tinta: 0xffffff, rugosidade: 0.85, relevo: 0.5 });
aplicarPBR(MAT.madeiraTampo, { nome: 'oak_veneer_01', repetir: [2, 1], tinta: 0xfff2e0, rugosidade: 0.6, relevo: 0.4 });
aplicarPBR(MAT.madeiraEscura, { nome: 'oak_veneer_01', repetir: [2, 1], tinta: 0x9c7c5c, rugosidade: 0.9, relevo: 0.5 });
// Parede: mantém o off-white do Canvas; da foto vem só o relevo do gesso e o fosco irregular.
aplicarPBR(MAT.parede, { nome: 'painted_plaster_wall', repetir: [4, 2], cor: false, rugosidade: 1, relevo: 0.35 });

/** Piso de tijolinhos com rejunte escuro: a arte (1,2 m) se repete pelos 10 m da loja. */
function criarPiso(): THREE.MeshStandardMaterial {
  const rep = 10 / TIJOLO.tamanhoArte;
  const { cor, relevo } = texturasTijolinho(rep, rep);
  // rugosidade alta: barro é fosco; só um brilho leve dos spots, sem espelhar
  return new THREE.MeshStandardMaterial({ map: cor, bumpMap: relevo, bumpScale: 1.5, roughness: 0.82, metalness: 0 });
}
