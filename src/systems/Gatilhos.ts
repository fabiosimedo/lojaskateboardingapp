// Zonas invisíveis no chão (passo fixo). Hoje: a zona da porta, que pergunta se quer sair.
// Histerese: depois de disparar, só "rearma" quando o jogador se afasta CONFIG.saida.rearmar
// metros — senão o balão reapareceria a cada passo parado na porta.

import { CONFIG } from '../config.ts';
import type { Sistema } from '../core/Game.ts';
import type { CaixaXZ, Gatilho, Mundo } from '../ecs/Mundo.ts';

export class Gatilhos implements Sistema {
  constructor(private mundo: Mundo, private aoEntrar: (id: Gatilho['id']) => void) {}

  update(): void {
    const c = this.mundo.corpo.valores[0];
    if (!c || c.bloqueado) return;
    const lista = this.mundo.gatilho.valores;
    for (let i = 0; i < lista.length; i++) {
      const g = lista[i];
      const d = distanciaFora(g.caixa, c.x, c.z);
      if (d === 0 && g.armado) {
        g.armado = false;
        this.aoEntrar(g.id);
      } else if (!g.armado && d >= CONFIG.saida.rearmar) {
        g.armado = true;
      }
    }
  }
}

/** 0 se o ponto está dentro da caixa; senão, a distância até ela. */
function distanciaFora(b: CaixaXZ, x: number, z: number): number {
  const dx = Math.max(b.minX - x, 0, x - b.maxX);
  const dz = Math.max(b.minZ - z, 0, z - b.maxZ);
  return Math.hypot(dx, dz);
}
