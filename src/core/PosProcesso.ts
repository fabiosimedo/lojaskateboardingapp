// Pós-processamento: o "acabamento fotográfico" depois de desenhar a cena.
//   RenderPass  → desenha a loja numa imagem HDR (com antisserrilhado MSAA)
//   GTAOPass    → oclusão de ambiente: sombra suave onde as coisas se encontram (canto parede/piso,
//                 embaixo do balcão, entre as prateleiras). É o que mais tira a "cara de jogo".
//   UnrealBloom → um halo leve só no que passa do branco (lentes dos spots), como numa câmera
//   OutputPass  → tone mapping + conversão para sRGB (a tela)
// Tudo vem dentro do three.js (three/addons): nenhum pacote extra.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CONFIG } from '../config.ts';

const TONE: Record<typeof CONFIG.render.toneMapping, THREE.ToneMapping> = {
  neutro: THREE.NeutralToneMapping,
  agx: THREE.AgXToneMapping,
  aces: THREE.ACESFilmicToneMapping,
};

export class PosProcesso {
  readonly composer: EffectComposer;

  constructor(renderer: THREE.WebGLRenderer, cena: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const R = CONFIG.render;
    // o OutputPass lê o tone mapping do renderer (dentro do composer ele não é aplicado antes)
    renderer.toneMapping = TONE[R.toneMapping];
    renderer.toneMappingExposure = R.exposicao;

    const tamanho = renderer.getDrawingBufferSize(new THREE.Vector2());
    // HalfFloat = guarda luz acima de 1 (precisa para o bloom); samples = MSAA (bordas lisas)
    const alvo = new THREE.WebGLRenderTarget(tamanho.x, tamanho.y, { type: THREE.HalfFloatType, samples: R.msaa });
    this.composer = new EffectComposer(renderer, alvo);
    this.composer.addPass(new RenderPass(cena, camera));

    if (R.oclusao) {
      const ao = new GTAOPass(cena, camera, tamanho.x, tamanho.y);
      ao.updateGtaoMaterial({ radius: R.oclusaoRaio, distanceExponent: 1, thickness: 1, scale: 1, samples: R.oclusaoAmostras });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: R.oclusaoAmostras });
      ao.blendIntensity = R.oclusaoForca;
      this.composer.addPass(ao);
    }

    if (R.bloom) {
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(tamanho.x, tamanho.y), R.bloomForca, R.bloomRaio, R.bloomLimiar));
    }

    this.composer.addPass(new OutputPass());
    // o composer criado com um alvo pronto acha que o tamanho já em pixels é o tamanho CSS e
    // multiplica pelo pixel ratio de novo; setSize com o tamanho CSS acerta todos os passes
    const css = renderer.getSize(new THREE.Vector2());
    this.composer.setSize(css.x, css.y);
  }

  setSize(largura: number, altura: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(largura, altura);
  }

  render(): void {
    this.composer.render();
  }
}
