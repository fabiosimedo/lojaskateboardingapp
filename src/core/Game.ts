// Núcleo do jogo: renderer, cena, câmera e o loop com PASSO FIXO.
// - Lógica/física: sistemas.update(dt) sempre com dt = 1/60 (resultado igual em qualquer PC).
// - Visual: porFrame.frame(dt, alpha) a cada quadro desenhado (alpha = interpolação).

import * as THREE from 'three';
import { CONFIG } from '../config.ts';
import type { Input } from './Input.ts';
import { PosProcesso } from './PosProcesso.ts';

/** Algo que roda no passo fixo de lógica (sempre dt = 1/60). */
export interface Sistema { update(dt: number): void }
/** Algo que roda a cada quadro desenhado (alpha = interpolação entre passos). */
export interface PorFrame { frame(dt: number, alpha: number): void }

export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  timer = new THREE.Timer();
  sistemas: Sistema[] = [];   // rodam no passo fixo
  porFrame: PorFrame[] = [];  // rodam a cada quadro
  input: Input | null = null; // definido em main.ts
  pos: PosProcesso;           // acabamento fotográfico (oclusão, bloom, tone mapping)
  acumulador = 0;
  private desdeUltimoDesenho = Infinity;
  pausado = true;

  constructor(container: HTMLElement) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }) /* o MSAA fica no pós-processamento */);
    r.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.pixelRatioMax));
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = CONFIG.render.sombras;
    r.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap foi removido na r18x
    container.appendChild(r.domElement);

    // loja fechada: nada fica a mais de ~15 m, então "far" curto melhora a precisão de profundidade
    this.camera = new THREE.PerspectiveCamera(CONFIG.olhar.fov, window.innerWidth / window.innerHeight, 0.05, 40);
    this.pos = new PosProcesso(r, this.scene, this.camera);
    this.timer.connect(document); // pausa o relógio quando a aba fica oculta

    window.addEventListener('resize', () => this.redimensionar());
  }

  adicionar<T extends Sistema>(sistema: T): T { this.sistemas.push(sistema); return sistema; }
  aCadaFrame<T extends PorFrame>(objeto: T): T { this.porFrame.push(objeto); return objeto; }

  iniciar() {
    this.renderer.setAnimationLoop((t) => this.loop(t));
  }

  loop(tempo: number) {
    this.timer.update(tempo);
    // clamp em 0: logo após voltar para a aba o delta pode sair negativo
    const dt = THREE.MathUtils.clamp(this.timer.getDelta(), 0, CONFIG.loop.deltaMax);
    const passo = CONFIG.loop.passoFixo;

    if (!this.pausado) {
      this.acumulador += dt;
      while (this.acumulador >= passo) {
        for (let i = 0; i < this.sistemas.length; i++) this.sistemas[i].update(passo);
        this.input?.fimDoPasso();
        this.acumulador -= passo;
      }
    }

    const alpha = this.pausado ? 1 : this.acumulador / passo;
    for (let i = 0; i < this.porFrame.length; i++) this.porFrame[i].frame(this.pausado ? 0 : dt, alpha);
    // pausado (tela de início/balão) a cena está parada: desenhar poucas vezes por segundo
    // poupa bateria e temperatura (o GTAO e o bloom são caros)
    this.desdeUltimoDesenho += this.timer.getDelta();
    if (!this.pausado || this.desdeUltimoDesenho >= 1 / CONFIG.render.fpsPausado) {
      this.pos.render();
      this.desdeUltimoDesenho = 0;
    }
  }

  redimensionar() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    // o pixel ratio pode mudar ao arrastar a janela para outro monitor
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.pixelRatioMax));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.pos.setSize(window.innerWidth, window.innerHeight, this.renderer.getPixelRatio());
    this.desdeUltimoDesenho = Infinity;
  }
}
