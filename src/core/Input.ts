// Entrada do jogador: teclado (por ação, não por tecla) + mouse com Pointer Lock.
// Separar "ação" de "tecla" permite remapear controles e somar gamepad/toque depois.

import type { Acao } from '../config.ts';

export class Input {
  teclas = new Set<string>();         // teclas seguradas agora
  pressionadas = new Set<string>();   // teclas que desceram desde o último passo de lógica
  mouseDX = 0;
  mouseDY = 0;
  travado = false;                    // mouse capturado (Pointer Lock)

  constructor(public elemento: HTMLElement, public acoes: Record<Acao, string[]>) {
    addEventListener('keydown', (e) => {
      if (!e.repeat) this.pressionadas.add(e.code);
      this.teclas.add(e.code);
      // impede a página de rolar com espaço/setas
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.teclas.delete(e.code));
    addEventListener('blur', () => this.teclas.clear());

    document.addEventListener('pointerlockchange', () => {
      this.travado = document.pointerLockElement === elemento;
      this.mouseDX = this.mouseDY = 0;
    });
    addEventListener('mousemove', (e) => {
      if (!this.travado) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
  }

  capturarMouse() {
    // Alguns navegadores retornam Promise; ignoramos falhas (ex.: clique rápido demais)
    try { this.elemento.requestPointerLock()?.catch?.(() => {}); } catch { /* sem pointer lock */ }
  }

  /** A ação está sendo segurada? */
  segurando(acao: Acao): boolean {
    const lista = this.acoes[acao];
    for (let i = 0; i < lista.length; i++) if (this.teclas.has(lista[i])) return true;
    return false;
  }

  /** A ação foi apertada agora (vale 1 vez por toque)? */
  pressionou(acao: Acao): boolean {
    const lista = this.acoes[acao];
    for (let i = 0; i < lista.length; i++) if (this.pressionadas.has(lista[i])) return true;
    return false;
  }

  /** Eixo de -1 a 1 a partir de duas ações (ex.: esquerda/direita). */
  eixo(negativa: Acao, positiva: Acao): number {
    return (this.segurando(positiva) ? 1 : 0) - (this.segurando(negativa) ? 1 : 0);
  }

  /** Chamado pelo Game após cada passo de lógica. */
  fimDoPasso() {
    this.pressionadas.clear();
  }
}
