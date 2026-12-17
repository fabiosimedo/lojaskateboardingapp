// Colisão do jogador (círculo no chão) com as paredes e os móveis (caixas X/Z).
// Empurra para fora pelo caminho mais curto e corta só a velocidade "contra" o obstáculo:
// assim ele desliza encostado no balcão em vez de grudar.

import { CONFIG } from '../config.ts';
import type { Sistema } from '../core/Game.ts';
import type { CaixaXZ, Corpo, Mundo } from '../ecs/Mundo.ts';

export class Colisao implements Sistema {
  constructor(private mundo: Mundo) {}

  update(): void {
    const r = CONFIG.jogador.raio;
    const limX = CONFIG.loja.largura / 2 - r;
    const limZ = CONFIG.loja.profundidade / 2 - r;
    const corpos = this.mundo.corpo.valores;
    const caixas = this.mundo.colisor.valores;
    for (let i = 0; i < corpos.length; i++) {
      const c = corpos[i];
      // 2 passadas: resolve cantos entre dois móveis próximos
      for (let passada = 0; passada < 2; passada++) {
        for (let k = 0; k < caixas.length; k++) empurrar(c, caixas[k], r);
      }
      // paredes
      if (c.x < -limX) { c.x = -limX; if (c.vx < 0) c.vx = 0; }
      if (c.x > limX) { c.x = limX; if (c.vx > 0) c.vx = 0; }
      if (c.z < -limZ) { c.z = -limZ; if (c.vz < 0) c.vz = 0; }
      if (c.z > limZ) { c.z = limZ; if (c.vz > 0) c.vz = 0; }
    }
  }
}

function empurrar(c: Corpo, b: CaixaXZ, r: number): void {
  const px = Math.min(Math.max(c.x, b.minX), b.maxX);
  const pz = Math.min(Math.max(c.z, b.minZ), b.maxZ);
  const dx = c.x - px, dz = c.z - pz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;

  if (d2 > 1e-10) {
    const d = Math.sqrt(d2);
    const nx = dx / d, nz = dz / d;
    c.x += nx * (r - d);
    c.z += nz * (r - d);
    const vn = c.vx * nx + c.vz * nz;
    if (vn < 0) { c.vx -= vn * nx; c.vz -= vn * nz; }
    return;
  }
  // centro dentro da caixa (raro): sai pelo lado mais próximo
  const esq = c.x - b.minX, dir = b.maxX - c.x, tras = c.z - b.minZ, frente = b.maxZ - c.z;
  const menor = Math.min(esq, dir, tras, frente);
  if (menor === esq) c.x = b.minX - r;
  else if (menor === dir) c.x = b.maxX + r;
  else if (menor === tras) c.z = b.minZ - r;
  else c.z = b.maxZ + r;
}
