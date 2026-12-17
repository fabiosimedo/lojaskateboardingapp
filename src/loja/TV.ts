// TV "smart" na parede ESQUERDA (trecho do fundo, acima da arara), passando vídeos do YouTube em sorteio.
//
// Por que não é uma textura: o YouTube não deixa ler os pixels do vídeo (outro domínio), então
// o vídeo não pode ser pintado na cena 3D. Em vez disso, o PLAYER OFICIAL (iframe) fica numa
// camada HTML por cima do canvas, posicionado em 3D com o CSS3DRenderer do three.js, alinhado
// com a tela da TV a cada quadro. Consequência: se algo da loja passar NA FRENTE da TV, o vídeo
// aparece por cima desse objeto (por isso a TV fica alta, acima da arara, e a arara está em oclusores).
//
// - Lista em public/catalogo/videos.json (src/data/videos.ts). Sorteia sem repetir o último;
//   vídeo que não pode ser incorporado (erro 101/150) é pulado.
// - Começa MUDO (navegadores só deixam vídeo tocar sozinho sem som). Mirar/tocar na TV liga e
//   desliga o som (Clicavel 'acao').
// - O script do YouTube só é carregado quando o visitante entra na loja (ligar()).
// - Modo youtube-nocookie: sem cookies de rastreamento antes do play.

import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js';
import type { PorFrame } from '../core/Game.ts';
import { carregarVideos } from '../data/videos.ts';
import type { Clicavel, Mundo } from '../ecs/Mundo.ts';
import { CONFIG } from '../config.ts';
import { MAT } from './materiais.ts';
import { desenharSimbolo } from './texturas.ts';

// ---- tipos mínimos da API do player do YouTube (só o que usamos) ----
interface YTPlayer {
  loadVideoById(id: string): void;
  mute(): void;
  unMute(): void;
  playVideo(): void;
}
interface YTEvento { data: number }
interface YTGlobal {
  Player: new (el: HTMLElement, opcoes: {
    host?: string; width?: number; height?: number; videoId?: string;
    playerVars?: Record<string, number | string>;
    events?: { onReady?: () => void; onStateChange?: (e: YTEvento) => void; onError?: (e: YTEvento) => void };
  }) => YTPlayer;
}
declare global {
  interface Window { YT?: YTGlobal; onYouTubeIframeAPIReady?: () => void }
}

/** Tamanho da TV (~63"): largura da TELA em metros; altura sai do 16:9. */
const TELA_L = 1.4, TELA_A = (TELA_L * 9) / 16;
const BORDA = 0.03;
/**
 * Parede esquerda (x = −5), no trecho livre entre a estante (z ≈ −0,5) e o canto do fundo.
 * Alta (borda de baixo ≈ 1,8 m): quem olha do meio da loja enxerga por cima da arara.
 */
const POS = { x: -CONFIG.loja.largura / 2 + 0.035, y: 2.2, z: -2.8 };
/** Virada para dentro da loja (+X). */
const GIRO = Math.PI / 2;
/** Pixels do player: define a qualidade que o YouTube escolhe (540p fica nítido nesse tamanho). */
const PX_L = 960, PX_A = 540;

const _frustum = new THREE.Frustum();
const _matriz = new THREE.Matrix4();
const _raio = new THREE.Ray();
const _alvo = new THREE.Vector3();
const _acerto = new THREE.Vector3();
const _olho = new THREE.Vector3();
/** Pontos da tela testados contra os objetos da frente: centro e 4 cantos (fração da tela). */
const PONTOS_TELA: [number, number][] = [[0, 0], [-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]];

export class TV implements PorFrame {
  private css = new CSS3DRenderer();
  private cenaCss = new THREE.Scene();
  private objetoCss: CSS3DObject;
  private caixaTela = new THREE.Box3();
  /** Grupo do aparelho: tudo em coordenadas LOCAIS (tela olhando para +Z local). */
  private aparelho = new THREE.Group();
  private player: YTPlayer | null = null;
  private ids: string[] = [];
  private atual = -1;
  private ligada = false;
  private comSom = false;
  private clicavel: Clicavel & { tipo: 'acao' };
  /**
   * Caixas de objetos que podem ficar ENTRE o visitante e a TV (ex.: arara). O vídeo é uma
   * camada por cima do jogo e não seria tapado por eles; então, quando algum tapa a tela,
   * o vídeo some e aparece a tela de espera (que é 3D e é tapada do jeito certo).
   */
  readonly oclusores: THREE.Box3[] = [];

  constructor(cena: THREE.Scene, mundo: Mundo, private camera: THREE.Camera) {
    // ---- aparelho (WebGL) ----
    const corpo = new THREE.Mesh(
      new THREE.BoxGeometry(TELA_L + BORDA * 2, TELA_A + BORDA * 2, 0.045), MAT.metalPreto);
    corpo.position.set(0, 0, -0.012);
    corpo.castShadow = true;
    // tela: arte da marca (aparece até o vídeo carregar, ou se não houver internet)
    const tela = new THREE.Mesh(
      new THREE.PlaneGeometry(TELA_L, TELA_A),
      new THREE.MeshBasicMaterial({ map: texturaTelaEspera(), toneMapped: false }),
    );
    tela.position.set(0, 0, 0.0115);
    // ledzinho de "ligada" embaixo da borda
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.004, 12), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    led.position.set(TELA_L / 2 - 0.02, -TELA_A / 2 - BORDA / 2, 0.0115);
    this.aparelho.add(corpo, tela, led);
    this.aparelho.position.set(POS.x, POS.y, POS.z);
    this.aparelho.rotation.y = GIRO;
    cena.add(this.aparelho);
    tela.updateWorldMatrix(true, false);
    this.caixaTela.setFromObject(tela);

    // mirar/tocar na TV liga/desliga o som
    this.clicavel = { tipo: 'acao', titulo: 'ligar o som da TV', acao: () => this.alternarSom() };
    const e = mundo.criar();
    mundo.objeto3d.set(e, tela);
    mundo.clicavel.set(e, this.clicavel);

    // ---- camada HTML do player, por cima do canvas ----
    const el = this.css.domElement;
    Object.assign(el.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '1' });
    document.body.appendChild(el);
    this.css.setSize(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', () => this.css.setSize(window.innerWidth, window.innerHeight));

    const moldura = document.createElement('div');
    Object.assign(moldura.style, {
      width: `${PX_L}px`, height: `${PX_A}px`, background: '#000', pointerEvents: 'none', visibility: 'hidden',
    });
    const alvo = document.createElement('div');
    moldura.appendChild(alvo);
    this.objetoCss = new CSS3DObject(moldura);
    // mesma pose da tela, 1 mm à frente dela
    this.objetoCss.position.copy(this.aparelho.localToWorld(new THREE.Vector3(0, 0, 0.012)));
    this.objetoCss.rotation.y = GIRO;
    this.objetoCss.scale.setScalar(TELA_L / PX_L); // pixels → metros
    this.cenaCss.add(this.objetoCss);
    this.alvoPlayer = alvo;
  }

  private alvoPlayer: HTMLElement;

  /** Chamar quando o visitante entra na loja: carrega a lista e o player (uma vez só). */
  ligar(): void {
    if (this.ligada) return;
    this.ligada = true;
    void carregarVideos().then((ids) => {
      this.ids = ids;
      if (!ids.length) return; // sem lista: fica a tela da marca
      carregarApiYouTube(() => this.criarPlayer());
    });
  }

  private criarPlayer(): void {
    const YT = window.YT;
    if (!YT) return;
    this.player = new YT.Player(this.alvoPlayer, {
      host: 'https://www.youtube-nocookie.com',
      width: PX_L, height: PX_A,
      videoId: this.sortear(),
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
      events: {
        onReady: () => {
          this.player?.mute();
          this.player?.playVideo();
          (this.objetoCss.element as HTMLElement).style.visibility = 'visible';
        },
        // 0 = terminou → próximo do sorteio
        onStateChange: (ev) => { if (ev.data === 0) this.proximo(); },
        // 2/5/100/101/150 = vídeo inválido, removido ou sem permissão de incorporar → pula
        onError: () => this.proximo(),
      },
    });
  }

  /** Índice sorteado, nunca igual ao vídeo que acabou de passar (se houver mais de um). */
  private sortear(): string {
    let i = Math.floor(Math.random() * this.ids.length);
    if (this.ids.length > 1 && i === this.atual) i = (i + 1) % this.ids.length;
    this.atual = i;
    return this.ids[i];
  }

  private proximo(): void {
    this.player?.loadVideoById(this.sortear());
  }

  private alternarSom(): void {
    if (!this.player) return;
    this.comSom = !this.comSom;
    if (this.comSom) { this.player.unMute(); this.player.playVideo(); } else this.player.mute();
    this.clicavel.titulo = this.comSom ? 'desligar o som da TV' : 'ligar o som da TV';
  }

  /** Algum oclusor está entre o olho e algum ponto da tela? (5 raios × poucas caixas: barato) */
  private tapada(): boolean {
    if (!this.oclusores.length) return false;
    this.camera.getWorldPosition(_olho);
    for (const [fx, fy] of PONTOS_TELA) {
      this.aparelho.localToWorld(_alvo.set(fx * TELA_L, fy * TELA_A, 0.012));
      const dist = _olho.distanceTo(_alvo);
      _raio.origin.copy(_olho);
      _raio.direction.subVectors(_alvo, _olho).normalize();
      for (const caixa of this.oclusores) {
        if (_raio.intersectBox(caixa, _acerto) && _acerto.distanceTo(_olho) < dist) return true;
      }
    }
    return false;
  }

  frame(): void {
    // fora da visão: esconde o player (o CSS 3D desenha mal o que fica atrás/ao lado da câmera)
    _matriz.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_matriz);
    const el = this.objetoCss.element as HTMLElement;
    const pronto = this.player !== null;
    const visivel = pronto && _frustum.intersectsBox(this.caixaTela) && !this.tapada();
    el.style.display = visivel ? '' : 'none';
    if (visivel) this.css.render(this.cenaCss, this.camera);
  }
}

/** Carrega o script oficial do player do YouTube uma vez e chama "pronto" quando estiver ok. */
function carregarApiYouTube(pronto: () => void): void {
  if (window.YT?.Player) { pronto(); return; }
  const anterior = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { anterior?.(); pronto(); };
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.async = true;
  document.head.appendChild(s);
}

/** Tela de espera: fundo grafite com o símbolo e "skateboardingapp TV". */
function texturaTelaEspera(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 360;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, '#1b1d22'); g.addColorStop(1, '#0c0d10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 360);
  desenharSimbolo(ctx, 320, 150, 70);
  ctx.fillStyle = '#f4f1ea';
  ctx.font = '700 34px system-ui, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('skateboardingapp TV', 320, 278);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
