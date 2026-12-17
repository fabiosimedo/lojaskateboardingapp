// Banners da marca nas paredes laterais (quadros com moldura preta fina, como impressão em PVC):
//   • parede DIREITA, perto da entrada (antes do painel de bonés): "Evolução em andamento"
//   • parede DIREITA, depois do painel de bonés (indo para o fundo): símbolo da marca (vertical)
//   • parede ESQUERDA, perto da entrada (antes do nicho e da tábua): "Desafio de primeira"
// Imagens em public/assets/banners/. Para trocar a arte: substituir o arquivo (mesmo nome) ou
// mudar a lista BANNERS abaixo. Se a imagem não carregar, o quadro fica preto (sem quebrar a loja).

import * as THREE from 'three';
import { CONFIG } from '../config.ts';
import { MAT } from './materiais.ts';
import { caixa } from './util.ts';

const PASTA = import.meta.env.BASE_URL + 'assets/banners/';

interface Banner {
  arquivo: string;
  parede: 'esquerda' | 'direita';
  z: number;        // centro do quadro ao longo da parede (fundo −5 … porta +5)
  y: number;        // altura do centro
  largura: number;  // m; a altura sai da proporção da imagem
  proporcao: number; // largura ÷ altura da imagem
}

const BANNERS: Banner[] = [
  // painel de bonés vai de z −1,65 a +1,65 na parede direita (PrateleiraBones.ts)
  { arquivo: 'evolucao.jpg', parede: 'direita', z: 3.3, y: 1.6, largura: 2.0, proporcao: 1200 / 630 },
  { arquivo: 'simbolo.png', parede: 'direita', z: -3.3, y: 1.55, largura: 1.2, proporcao: 1024 / 1536 },
  // nicho baixo termina em z ≈ 2,9 na parede esquerda (ExpositorTabua.ts); a vitrine fica em z = 5
  { arquivo: 'desafio.jpg', parede: 'esquerda', z: 3.95, y: 1.55, largura: 1.6, proporcao: 1200 / 630 },
];

const MOLDURA = 0.025;   // m de borda preta em volta da arte
const ESPESSURA = 0.02;  // quadro "descolado" 2 cm da parede: ganha sombrinha e parece objeto

export function criarBanners(cena: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  const carregador = new THREE.TextureLoader();
  const anisotropia = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  for (const b of BANNERS) {
    const altura = b.largura / b.proporcao;
    const lado = b.parede === 'direita' ? 1 : -1;
    const xParede = lado * 5;
    const x = xParede - lado * ESPESSURA / 2;

    // moldura/fundo: caixa preta fina encostada na parede
    cena.add(caixa(ESPESSURA, altura + MOLDURA * 2, b.largura + MOLDURA * 2, MAT.metalPreto, x, b.y, b.z));

    // arte: plano na frente da moldura, virado para dentro da loja
    const material = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.55 });
    carregador.load(PASTA + b.arquivo, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; // é foto/arte → sRGB (senão fica lavada)
      t.anisotropy = anisotropia;          // nítida mesmo vista de lado, andando pela loja
      material.map = t;
      material.color.set(0xffffff);
      // brilho próprio leve (como lona iluminada): sem spot apontado, a arte ficava apagada.
      // Fica bem abaixo do limiar do bloom, então não "estoura" nem brilha em volta.
      material.emissiveMap = t;
      material.emissive.set(0xffffff);
      material.emissiveIntensity = CONFIG.render.brilhoBanners;
      material.needsUpdate = true;
    }, undefined, () => console.warn('[loja] banner não encontrado:', b.arquivo));
    const arte = new THREE.Mesh(new THREE.PlaneGeometry(b.largura, altura), material);
    arte.rotation.y = -lado * Math.PI / 2; // direita olha para −X, esquerda para +X
    arte.position.set(xParede - lado * (ESPESSURA + 0.001), b.y, b.z);
    arte.receiveShadow = true;
    cena.add(arte);
  }
}
