// Câmera em 1ª pessoa (a cada quadro): mouse/arraste giram a cabeça; posição interpolada
// entre os passos de lógica (movimento liso em telas de 120/144 Hz) + balanço leve do passo.

import type * as THREE from 'three';
import { CONFIG } from '../config.ts';
import type { PorFrame } from '../core/Game.ts';
import type { Input } from '../core/Input.ts';
import type { Toque } from '../core/Toque.ts';
import type { Mundo } from '../ecs/Mundo.ts';

export class OlharFP implements PorFrame {
  private fasePasso = 0;

  constructor(private mundo: Mundo, private camera: THREE.PerspectiveCamera, private input: Input, private toque: Toque) {}

  frame(dt: number, alpha: number): void {
    const c = this.mundo.corpo.valores[0];
    if (!c) return;
    const O = CONFIG.olhar;
    if (!c.bloqueado) {
      // toque: sinal invertível por eixo (CONFIG.olhar.inverterToqueX/Y) — no celular a imagem
      // segue o dedo; no PC o mouse continua como em todo jogo de 1ª pessoa
      const sx = O.inverterToqueX ? -1 : 1, sy = O.inverterToqueY ? -1 : 1;
      c.yaw -= this.input.mouseDX * O.sensMouse + sx * this.toque.olharDX * O.sensToque;
      c.pitch -= this.input.mouseDY * O.sensMouse + sy * this.toque.olharDY * O.sensToque;
      c.pitch = Math.min(Math.max(c.pitch, -O.pitchMax), O.pitchMax);
    }
    this.input.mouseDX = this.input.mouseDY = 0;
    this.toque.olharDX = this.toque.olharDY = 0;

    // balanço do passo: proporcional à velocidade (parado = cabeça firme)
    const J = CONFIG.jogador;
    const ritmo = Math.min(Math.hypot(c.vx, c.vz) / J.velAndar, 1.6);
    this.fasePasso += dt * J.frequenciaPasso * Math.PI * 2 * ritmo;
    const balanco = Math.sin(this.fasePasso) * J.balancoPasso * Math.min(ritmo, 1);

    this.camera.position.set(
      c.antX + (c.x - c.antX) * alpha,
      J.alturaOlhos + balanco,
      c.antZ + (c.z - c.antZ) * alpha,
    );
    this.camera.rotation.set(c.pitch, c.yaw, 0, 'YXZ'); // YXZ: gira o corpo, depois inclina a cabeça
  }
}
