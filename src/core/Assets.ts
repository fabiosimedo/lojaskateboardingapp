// Carregamento de modelos/texturas/sons com cache e progresso.
// Exemplo:
//   const gltf = await Assets.modelo('assets/modelos/personagem.glb');
//   cena.add(gltf.scene);

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

const gerenciador = new THREE.LoadingManager();
const gltfLoader = new GLTFLoader(gerenciador);
const texLoader = new THREE.TextureLoader(gerenciador);
const audioLoader = new THREE.AudioLoader(gerenciador);
const cache = new Map<string, Promise<unknown>>();

function carregarUmaVez<T>(chave: string, fn: () => Promise<T>): Promise<T> {
  if (!cache.has(chave)) cache.set(chave, fn());
  return cache.get(chave) as Promise<T>;
}

export const Assets = {
  gerenciador, // gerenciador.onProgress = (url, feitos, total) => ...

  modelo(url: string): Promise<GLTF> {
    return carregarUmaVez(url, async () => {
      const gltf = await gltfLoader.loadAsync(url);
      gltf.scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; }
      });
      return gltf;
    });
  },

  textura(url: string, { cor = true, repetir = null as [number, number] | null } = {}): Promise<THREE.Texture> {
    return carregarUmaVez(url, async () => {
      const t = await texLoader.loadAsync(url);
      if (cor) t.colorSpace = THREE.SRGBColorSpace;
      if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repetir[0], repetir[1]); }
      return t;
    });
  },

  som(url: string): Promise<AudioBuffer> {
    return carregarUmaVez(url, () => audioLoader.loadAsync(url));
  },
};
