// Mirar e clicar em coisas (anúncios do telão).
// PC: raio sai do centro da tela (mira) a cada quadro → realça + etiqueta; clique abre.
// Celular: toque rápido num ponto → raio daquele ponto → abre.

import * as THREE from 'three';
import { CONFIG } from '../config.ts';
import type { PorFrame } from '../core/Game.ts';
import type { Toque } from '../core/Toque.ts';
import type { Clicavel, Entidade, Mundo } from '../ecs/Mundo.ts';

const CENTRO = new THREE.Vector2(0, 0);
const _ndc = new THREE.Vector2();

export class Interacao implements PorFrame {
  /** Mira ligada (PC com mouse capturado). */
  mirando = false;
  /** Liga/desliga cliques (falso com o balão de saída aberto, por exemplo). */
  ativo = false;

  private raycaster = new THREE.Raycaster();
  private alvos: THREE.Object3D[] = [];
  private acertos: THREE.Intersection[] = [];
  private mirado: Entidade | null = null;
  /** Item mirado: a célula do telão é a mesma entidade, mas o anúncio muda ao trocar de página. */
  private miradoItem: Clicavel | null = null;
  /** Enquanto for falso, links não abrem (ex.: grade do telão no meio da troca de página). */
  linksAtivos: () => boolean = () => true;

  constructor(
    private mundo: Mundo,
    private camera: THREE.Camera,
    elemento: HTMLElement,
    toque: Toque,
    private aoMirar: (obj: THREE.Object3D | null, item: Clicavel | null) => void,
    private aoAbrir: (item: Clicavel) => void,
  ) {
    this.raycaster.far = CONFIG.interacao.alcance;
    elemento.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.mirando && this.ativo && this.mirado !== null) this.abrir(this.mirado);
    });
    toque.aoTocar = (x, y) => {
      if (!this.ativo) return;
      _ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
      const e = this.lancar(_ndc);
      if (e !== null) this.abrir(e);
    };
  }

  frame(): void {
    const e = this.mirando && this.ativo ? this.lancar(CENTRO) : null;
    const item = e === null ? null : this.mundo.clicavel.get(e) ?? null;
    if (e === this.mirado && item === this.miradoItem) return;
    this.mirado = e;
    this.miradoItem = item;
    this.aoMirar(e === null ? null : this.mundo.objeto3d.get(e) ?? null, item);
  }

  /** Raio a partir de um ponto da tela (-1..1) → entidade clicável atingida. */
  private lancar(ndc: THREE.Vector2): Entidade | null {
    const clic = this.mundo.clicavel;
    // lista de alvos = objetos 3D das entidades clicáveis (refeita só se mudar o tamanho)
    if (this.alvos.length !== clic.tamanho) {
      this.alvos.length = 0;
      for (const e of clic.entidades) {
        const o = this.mundo.objeto3d.get(e);
        if (o) this.alvos.push(o);
      }
    }
    this.raycaster.setFromCamera(ndc, this.camera);
    this.acertos.length = 0;
    this.raycaster.intersectObjects(this.alvos, false, this.acertos);
    if (this.acertos.length === 0) return null;
    const e = this.acertos[0].object.userData.entidade as Entidade | undefined;
    return e !== undefined && clic.has(e) ? e : null;
  }

  private abrir(e: Entidade): void {
    const item = this.mundo.clicavel.get(e);
    if (!item || (item.tipo === 'link' && !this.linksAtivos())) return;
    this.aoAbrir(item);
  }
}
