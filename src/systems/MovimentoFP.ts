// Andar em 1ª pessoa (passo fixo): teclado + joystick → velocidade suavizada.
// Sem pulo: é um passeio pela loja. Aceleração/desaceleração curtas dão "peso" de gente andando.

import { CONFIG } from '../config.ts';
import type { Sistema } from '../core/Game.ts';
import type { Input } from '../core/Input.ts';
import type { Toque } from '../core/Toque.ts';
import { damp } from '../core/utils.ts';
import type { Mundo } from '../ecs/Mundo.ts';

export class MovimentoFP implements Sistema {
  constructor(private mundo: Mundo, private input: Input, private toque: Toque) {}

  update(dt: number): void {
    const C = CONFIG.jogador;
    const corpos = this.mundo.corpo.valores;
    for (let i = 0; i < corpos.length; i++) {
      const c = corpos[i];
      c.antX = c.x;
      c.antZ = c.z;

      let frente = 0, lado = 0;
      if (!c.bloqueado) {
        frente = this.input.eixo('tras', 'frente') + this.toque.eixoY;
        lado = this.input.eixo('esquerda', 'direita') + this.toque.eixoX;
        const m = Math.hypot(frente, lado);
        if (m > 1) { frente /= m; lado /= m; } // diagonal não anda mais rápido
      }
      const vel = this.input.segurando('correr') ? C.velCorrer : C.velAndar;

      // direções a partir do yaw: frente = (-sen, -cos), direita = (cos, -sen)
      const sen = Math.sin(c.yaw), cos = Math.cos(c.yaw);
      const alvoX = (-sen * frente + cos * lado) * vel;
      const alvoZ = (-cos * frente - sen * lado) * vel;
      const lambda = frente !== 0 || lado !== 0 ? C.aceleracao : C.desaceleracao;
      c.vx = damp(c.vx, alvoX, lambda, dt);
      c.vz = damp(c.vz, alvoZ, lambda, dt);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
    }
  }
}
