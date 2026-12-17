// Controles de celular com Pointer Events:
// - joystick FIXO no canto inferior esquerdo (sempre visível no celular) → andar.
//   O dedo não precisa acertar a bolinha: qualquer toque perto do círculo já vale.
// - resto da tela: arrastar → olhar; toque rápido (sem arrastar) → "clicar" naquele ponto

export class Toque {
  eixoX = 0;            // -1 (esquerda) a 1 (direita)
  eixoY = 0;            // -1 (trás) a 1 (frente)
  olharDX = 0;          // pixels acumulados desde o último quadro
  olharDY = 0;
  ativo = false;        // só responde enquanto estiver jogando
  aoTocar: ((x: number, y: number) => void) | null = null;

  private joyId = -1;
  private baseX = 0;
  private baseY = 0;
  private olharId = -1;
  private ultX = 0;
  private ultY = 0;
  private inicioX = 0;
  private inicioY = 0;
  private inicioT = 0;

  constructor(
    private el: HTMLElement,
    private base: HTMLElement,
    private bola: HTMLElement,
    private raio = 55,
    private alcance = 2.2, // toque até 2,2 × raio do centro do joystick ainda pega o controle
  ) {
    el.addEventListener('pointerdown', (e) => this.descer(e));
    el.addEventListener('pointermove', (e) => this.mover(e));
    el.addEventListener('pointerup', (e) => this.subir(e, true));
    el.addEventListener('pointercancel', (e) => this.subir(e, false));
  }

  soltarTudo(): void {
    this.joyId = this.olharId = -1;
    this.eixoX = this.eixoY = this.olharDX = this.olharDY = 0;
    this.bola.style.transform = 'translate(-50%, -50%)';
  }

  private descer(e: PointerEvent): void {
    if (e.pointerType === 'mouse' || !this.ativo) return;
    // centro do joystick lido na hora (acompanha giro da tela e áreas seguras do aparelho)
    const r = this.base.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (this.joyId < 0 && Math.hypot(e.clientX - cx, e.clientY - cy) <= this.raio * this.alcance) {
      this.joyId = e.pointerId;
      this.baseX = cx;
      this.baseY = cy;
      this.mover(e); // tocou fora do centro → já anda naquela direção
    } else if (this.olharId < 0) {
      this.olharId = e.pointerId;
      this.ultX = this.inicioX = e.clientX;
      this.ultY = this.inicioY = e.clientY;
      this.inicioT = performance.now();
    } else return;
    this.el.setPointerCapture(e.pointerId);
  }

  private mover(e: PointerEvent): void {
    if (e.pointerId === this.joyId) {
      let dx = e.clientX - this.baseX;
      let dy = e.clientY - this.baseY;
      const d = Math.hypot(dx, dy);
      if (d > this.raio) { dx *= this.raio / d; dy *= this.raio / d; }
      // zona morta pequena: o dedo parado não faz o jogador "escorregar"
      const zona = 0.12;
      const nx = dx / this.raio, ny = -dy / this.raio;
      this.eixoX = Math.abs(nx) < zona ? 0 : nx;
      this.eixoY = Math.abs(ny) < zona ? 0 : ny;
      this.bola.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (e.pointerId === this.olharId) {
      this.olharDX += e.clientX - this.ultX;
      this.olharDY += e.clientY - this.ultY;
      this.ultX = e.clientX;
      this.ultY = e.clientY;
    }
  }

  private subir(e: PointerEvent, valeToque: boolean): void {
    if (e.pointerId === this.joyId) {
      this.joyId = -1;
      this.eixoX = this.eixoY = 0;
      this.bola.style.transform = 'translate(-50%, -50%)'; // bolinha volta ao centro
    } else if (e.pointerId === this.olharId) {
      this.olharId = -1;
      const parado = Math.hypot(e.clientX - this.inicioX, e.clientY - this.inicioY) < 12;
      const rapido = performance.now() - this.inicioT < 350;
      if (valeToque && parado && rapido) this.aoTocar?.(e.clientX, e.clientY);
    }
  }
}
