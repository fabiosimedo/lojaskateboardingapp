// Texturas fotográficas PBR (Poly Haven, CC0) por cima dos materiais da loja.
// Cada material nasce com a textura desenhada em Canvas (aparece na hora). Quando a foto
// termina de carregar, ela substitui a do Canvas. Se o arquivo não existir, fica o Canvas
// (plano B): a loja nunca fica preta nem quebra.
//
// Arquivos esperados em  public/assets/texturas/  (1K JPG, nomes originais do Poly Haven):
//   concrete_floor_02_diff_1k.jpg     concrete_floor_02_nor_gl_1k.jpg     concrete_floor_02_rough_1k.jpg
//   oak_veneer_01_diff_1k.jpg         oak_veneer_01_nor_gl_1k.jpg         oak_veneer_01_rough_1k.jpg
//   painted_plaster_wall_nor_gl_1k.jpg  painted_plaster_wall_rough_1k.jpg

import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const PASTA = import.meta.env.BASE_URL + 'assets/texturas/';
/** Uma carga por arquivo; cada material recebe um clone (o clone reaproveita a mesma imagem). */
const cargas = new Map<string, Promise<THREE.Texture | null>>();

function carregar(arquivo: string): Promise<THREE.Texture | null> {
  let p = cargas.get(arquivo);
  if (!p) {
    p = new Promise((ok) => {
      loader.load(PASTA + arquivo, ok, undefined, () => {
        console.info('[loja] textura opcional ausente, usando a desenhada por código:', arquivo);
        ok(null);
      });
    });
    cargas.set(arquivo, p);
  }
  return p;
}

export interface OpcoesPBR {
  /** Prefixo do Poly Haven, ex.: 'oak_veneer_01'. */
  nome: string;
  /** Quantas vezes a foto se repete em X e Y nas UVs da malha. */
  repetir: [number, number];
  /** Usar a foto de cor? (false = mantém a cor do Canvas e só ganha relevo/brilho) */
  cor?: boolean;
  /** Tinta multiplicada na foto de cor (escurecer o concreto, tom do balcão...). */
  tinta?: THREE.ColorRepresentation;
  /** Força do relevo (normal map). */
  relevo?: number;
  /** Multiplica a rugosidade da foto (<1 = mais brilhante/encerado). */
  rugosidade?: number;
}

function preparar(t: THREE.Texture, repetir: [number, number], ehCor: boolean): THREE.Texture {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(repetir[0], repetir[1]);
  c.anisotropy = 8;
  // só a foto de cor é sRGB; normal e rugosidade são dados (lineares)
  c.colorSpace = ehCor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  c.needsUpdate = true;
  return c;
}

/**
 * Troca as texturas do material pelas fotos assim que TODAS carregarem (sem travar o início).
 * Aplicar tudo de uma vez = o shader recompila uma vez só (evita engasgos no começo).
 */
export function aplicarPBR(mat: THREE.MeshStandardMaterial, o: OpcoesPBR): void {
  const usarCor = o.cor ?? true;
  void Promise.all([
    usarCor ? carregar(`${o.nome}_diff_1k.jpg`) : Promise.resolve(null),
    carregar(`${o.nome}_nor_gl_1k.jpg`),
    carregar(`${o.nome}_rough_1k.jpg`),
  ]).then(([cor, normal, rug]) => {
    if (cor) {
      mat.map?.dispose(); // libera o Canvas
      mat.map = preparar(cor, o.repetir, true);
      if (o.tinta !== undefined) mat.color.set(o.tinta);
    }
    if (normal) {
      mat.normalMap = preparar(normal, o.repetir, false);
      mat.normalScale.setScalar(o.relevo ?? 1);
    }
    if (rug) {
      mat.roughnessMap = preparar(rug, o.repetir, false);
      mat.roughness = o.rugosidade ?? 1; // roughness multiplica o mapa
    }
    if (cor || normal || rug) mat.needsUpdate = true; // mapa novo muda o shader
  });
}
