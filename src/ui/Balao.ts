// Balão de texto "Quer sair da loja?" com Sim / Não (também Enter / Esc).

export class Balao {
  private aoSim: (() => void) | null = null;
  private aoNao: (() => void) | null = null;

  constructor(private el: HTMLElement) {
    el.querySelector<HTMLButtonElement>('[data-sim]')!.addEventListener('click', () => this.aoSim?.());
    el.querySelector<HTMLButtonElement>('[data-nao]')!.addEventListener('click', () => this.aoNao?.());
    addEventListener('keydown', (e) => {
      if (!this.aberto) return;
      if (e.code === 'Enter' || e.code === 'NumpadEnter') this.aoSim?.();
      else if (e.code === 'Escape') this.aoNao?.();
    });
  }

  get aberto(): boolean { return !this.el.hidden; }

  mostrar(aoSim: () => void, aoNao: () => void): void {
    this.aoSim = aoSim;
    this.aoNao = aoNao;
    this.el.hidden = false;
    this.el.querySelector<HTMLButtonElement>('[data-sim]')!.focus();
  }

  esconder(): void {
    this.el.hidden = true;
    this.aoSim = this.aoNao = null;
  }
}
