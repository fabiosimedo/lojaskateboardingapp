// Telão no fundo da loja: CARROSSEL de anúncios em grade (3 × 2) clicáveis.
// Cada célula é uma entidade do ECS com Objeto3D + Clicavel (o sistema Interacao faz o resto).
// A lista vem do servidor (página de admin) e pode ser trocada a qualquer momento (definirAnuncios).
// Com mais anúncios que células aparecem setas ◀ ▶ nas laterais (também clicáveis): a grade
// desliza para o lado e entra a próxima página. Bolinhas embaixo mostram a página atual.
// A troca é SÓ pela seta (decisão do usuário): ninguém perde o anúncio que estava lendo.

import * as THREE from 'three';
import { CONFIG } from '../config.ts';
import type { PorFrame } from '../core/Game.ts';
import type { Anuncio } from '../data/anuncios.ts';
import type { Clicavel, Entidade, Mundo } from '../ecs/Mundo.ts';
import { PX_A, PX_L, desenharCelula } from './desenhoCelula.ts';
import { MAT } from './materiais.ts';
import { caixa } from './util.ts';

const LARG_TELA = 6.1, ALT_TELA = 2.3, VAO = 0.06;
const CENTRO_Y = 1.75;
const PAREDE_Z = -CONFIG.loja.profundidade / 2;
const DESLIZE = 0.3;          // m — quanto a grade anda para o lado ao trocar de página
const RAIO_SETA = 0.2;
const COR_SETA = new THREE.Color(0xffffff);
const COR_SETA_MIRADA = new THREE.Color(0xffe600);

/** Suaviza o começo e o fim de um movimento de 0 a 1. */
const suave = (t: number) => t * t * (3 - 2 * t);

interface Celula {
  entidade: Entidade;
  malha: THREE.Mesh;
  ctx: CanvasRenderingContext2D;
  textura: THREE.CanvasTexture;
  anuncio: Anuncio | undefined;
}

export class Telao implements PorFrame {
  private celulas: Celula[] = [];
  private materiais: THREE.MeshBasicMaterial[] = [];
  private realce: THREE.Mesh;
  private realceAlvo: THREE.Object3D | null = null;
  private setas: THREE.Mesh[] = [];
  private bordasSetas: THREE.Mesh[] = [];
  private acoesSetas: Clicavel[] = [];
  private pontos: THREE.Mesh | null = null;
  private bolinhas: { ctx: CanvasRenderingContext2D; textura: THREE.CanvasTexture } | null = null;
  private baseX: number[] = [];     // posição X de repouso de cada célula
  private pagina = 0;
  /** Animação de troca: progresso 0→1 (−1 = parada) e sentido (+1 = próxima, −1 = anterior). */
  private anim = -1;
  private sentido = 1;
  private trocou = false;
  private imagens = new Map<string, HTMLImageElement | null>(); // null = carregando/falhou

  constructor(cena: THREE.Scene, private mundo: Mundo, private anuncios: Anuncio[]) {
    const { colunas, linhas } = CONFIG.telao;
    // moldura preta + fundo da tela
    cena.add(caixa(LARG_TELA + 0.2, ALT_TELA + 0.2, 0.1, MAT.metalPreto, 0, CENTRO_Y, PAREDE_Z + 0.05));

    const cw = (LARG_TELA - VAO * (colunas - 1)) / colunas;
    const ch = (ALT_TELA - VAO * (linhas - 1)) / linhas;

    // moldura amarela que aparece atrás da célula mirada
    this.realce = new THREE.Mesh(
      new THREE.PlaneGeometry(cw + 0.05, ch + 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffe600, toneMapped: false }),
    );
    this.realce.visible = false;
    cena.add(this.realce);

    const geo = new THREE.PlaneGeometry(cw, ch);
    for (let lin = 0; lin < linhas; lin++) {
      for (let col = 0; col < colunas; col++) {
        const c = document.createElement('canvas');
        c.width = PX_L; c.height = PX_A;
        const ctx = c.getContext('2d')!;
        const textura = new THREE.CanvasTexture(c);
        textura.colorSpace = THREE.SRGBColorSpace;
        textura.anisotropy = 8;
        // MeshBasic = tela "acesa", não depende das luzes. (Dentro do pós-processamento o tone
        // mapping vale para a imagem toda; o Neutral foi escolhido por quase não mexer nas cores.)
        // transparent: para o fade da troca de página.
        const mat = new THREE.MeshBasicMaterial({ map: textura, transparent: true });
        this.materiais.push(mat);
        const malha = new THREE.Mesh(geo, mat);
        malha.position.set(
          -LARG_TELA / 2 + cw / 2 + col * (cw + VAO),
          CENTRO_Y + ALT_TELA / 2 - ch / 2 - lin * (ch + VAO),
          PAREDE_Z + 0.11,
        );
        cena.add(malha);
        this.baseX.push(malha.position.x);
        const entidade = mundo.criar();
        malha.userData.entidade = entidade;
        mundo.objeto3d.set(entidade, malha);
        this.celulas.push({ entidade, malha, ctx, textura, anuncio: undefined });
      }
    }

    // a tela ilumina de leve o fundo da loja (luz fria, sem sombra)
    const brilhoTela = new THREE.PointLight(0xbcd2ff, 1.6, 5, 2);
    brilhoTela.position.set(0, CENTRO_Y, PAREDE_Z + 0.8);
    cena.add(brilhoTela);

    this.criarControles(cena);
    this.definirAnuncios(anuncios);
  }

  /**
   * Troca a lista inteira (ex.: quando a lista do servidor chega). Volta para a 1ª página e
   * mostra/esconde as setas conforme a quantidade de páginas.
   */
  definirAnuncios(lista: Anuncio[]): void {
    this.anuncios = lista;
    this.anim = -1;
    for (let i = 0; i < this.celulas.length; i++) {
      this.celulas[i].malha.position.x = this.baseX[i];
      this.materiais[i].opacity = 1;
    }
    const comSetas = this.totalPaginas > 1;
    for (let i = 0; i < this.setas.length; i++) {
      const seta = this.setas[i];
      seta.visible = this.bordasSetas[i].visible = comSetas;
      const e = seta.userData.entidade as Entidade;
      if (comSetas) this.mundo.clicavel.set(e, this.acoesSetas[i]);
      else this.mundo.clicavel.delete(e);
    }
    if (this.pontos) this.pontos.visible = comSetas;
    this.mostrarPagina(0);
  }

  /** Setas ◀ ▶ nas laterais + bolinhas de página embaixo do telão (escondidas com 1 página). */
  private criarControles(cena: THREE.Scene): void {
    const geo = new THREE.CircleGeometry(RAIO_SETA, 40);
    const aro = new THREE.RingGeometry(RAIO_SETA, RAIO_SETA + 0.025, 40);
    for (const lado of [-1, 1] as const) {
      // MeshBasic: a seta "acende" como parte do telão; a cor muda para amarelo quando mirada
      const mat = new THREE.MeshBasicMaterial({ map: texturaSeta(lado), color: COR_SETA });
      const seta = new THREE.Mesh(geo, mat);
      const x = lado * (LARG_TELA / 2 + 0.42);
      seta.position.set(x, CENTRO_Y, PAREDE_Z + 0.06);
      const borda = new THREE.Mesh(aro, MAT.metalPreto);
      borda.position.set(x, CENTRO_Y, PAREDE_Z + 0.058);
      cena.add(seta, borda);
      const e = this.mundo.criar();
      seta.userData.entidade = e;
      this.mundo.objeto3d.set(e, seta);
      // o Clicavel só é ligado (em definirAnuncios) se houver mais de uma página
      this.acoesSetas.push({
        tipo: 'acao',
        titulo: lado > 0 ? 'ver mais anúncios ›' : '‹ voltar aos anúncios anteriores',
        acao: () => this.trocarPagina(lado),
      });
      this.setas.push(seta);
      this.bordasSetas.push(borda);
    }

    const c = document.createElement('canvas');
    c.width = 256; c.height = 32;
    const ctx = c.getContext('2d')!;
    const textura = new THREE.CanvasTexture(c);
    textura.colorSpace = THREE.SRGBColorSpace;
    const pontos = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.2),
      new THREE.MeshBasicMaterial({ map: textura, transparent: true }),
    );
    pontos.position.set(0, CENTRO_Y - ALT_TELA / 2 - 0.22, PAREDE_Z + 0.02);
    cena.add(pontos);
    this.pontos = pontos;
    this.bolinhas = { ctx, textura };
  }

  /** A grade está no meio de uma troca de página? (links não abrem até terminar) */
  get animando(): boolean { return this.anim >= 0; }

  /** Começa a deslizar para a página seguinte (+1) ou anterior (−1); circular. */
  trocarPagina(sentido: 1 | -1): void {
    if (this.anim >= 0 || this.totalPaginas < 2) return; // já está trocando
    this.sentido = sentido;
    this.anim = 0;
    this.trocou = false;
  }

  get totalPaginas(): number {
    return Math.max(1, Math.ceil(this.anuncios.length / this.celulas.length));
  }

  /** Destaca a célula ou a seta mirada (ou nenhuma, com null). */
  realcar(obj: THREE.Object3D | null): void {
    for (const seta of this.setas) {
      (seta.material as THREE.MeshBasicMaterial).color.copy(seta === obj ? COR_SETA_MIRADA : COR_SETA);
    }
    const ehSeta = obj !== null && this.setas.includes(obj as THREE.Mesh);
    this.realceAlvo = ehSeta ? null : obj;
    this.realce.visible = this.realceAlvo !== null;
    this.posicionarRealce();
  }

  private posicionarRealce(): void {
    if (!this.realceAlvo) return;
    this.realce.position.copy(this.realceAlvo.position);
    this.realce.position.z -= 0.005;
  }

  frame(dt: number): void {
    if (this.anim < 0) return;
    this.anim = Math.min(1, this.anim + dt / CONFIG.telao.animSegundos);
    // 1ª metade: a grade atual sai para o lado oposto da seta; 2ª metade: a nova entra
    const sai = this.anim < 0.5;
    const t = sai ? suave(this.anim * 2) : suave((this.anim - 0.5) * 2);
    if (!sai && !this.trocou) {
      const n = this.totalPaginas;
      this.mostrarPagina((this.pagina + this.sentido + n) % n);
      this.trocou = true;
    }
    const desloc = sai ? -this.sentido * DESLIZE * t : this.sentido * DESLIZE * (1 - t);
    const opacidade = sai ? 1 - t : t;
    for (let i = 0; i < this.celulas.length; i++) {
      this.celulas[i].malha.position.x = this.baseX[i] + desloc;
      this.materiais[i].opacity = opacidade;
    }
    this.realce.visible = this.realceAlvo !== null && opacidade > 0.6;
    this.posicionarRealce();
    if (this.anim >= 1) this.anim = -1;
  }

  private mostrarPagina(p: number): void {
    this.pagina = p;
    for (let i = 0; i < this.celulas.length; i++) {
      const cel = this.celulas[i];
      cel.anuncio = this.anuncios[p * this.celulas.length + i];
      // atualiza o componente Clicavel (sem anúncio → célula não clicável)
      if (cel.anuncio) {
        const { titulo, descricao, link } = cel.anuncio;
        this.mundo.clicavel.set(cel.entidade, { tipo: 'link', titulo, descricao, url: link });
      }
      else this.mundo.clicavel.delete(cel.entidade);
      this.desenhar(cel);
    }
    this.desenharBolinhas();
  }

  private desenharBolinhas(): void {
    if (!this.bolinhas) return;
    const { ctx, textura } = this.bolinhas;
    const n = this.totalPaginas, W = 256, H = 32, passo = 28;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * passo;
      ctx.fillStyle = i === this.pagina ? '#ffe600' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(x, H / 2, i === this.pagina ? 9 : 7, 0, Math.PI * 2); ctx.fill();
    }
    textura.needsUpdate = true; // só ao trocar de página, nunca a cada quadro
  }

  private imagemDe(a: Anuncio): HTMLImageElement | null {
    if (!a.imagem) return null;
    if (this.imagens.has(a.imagem)) return this.imagens.get(a.imagem) ?? null;
    this.imagens.set(a.imagem, null);
    const img = new Image();
    img.onload = () => {
      this.imagens.set(a.imagem!, img);
      for (const cel of this.celulas) if (cel.anuncio === a) this.desenhar(cel);
    };
    img.onerror = () => console.warn('[loja] imagem do anúncio não encontrada:', a.imagem);
    // '/img/...' vem do servidor (R2); sem barra = arquivo em public/. Sempre o MESMO domínio:
    // imagem de outro domínio "contaminaria" o canvas e não viraria textura (CORS)
    img.src = a.imagem.startsWith('/') ? a.imagem : import.meta.env.BASE_URL + a.imagem;
    return null;
  }

  private desenhar(cel: Celula): void {
    desenharCelula(cel.ctx, cel.anuncio, cel.anuncio ? this.imagemDe(cel.anuncio) : null);
    cel.textura.needsUpdate = true;
  }
}

/** Botão redondo escuro com a seta ‹ ou › branca (a cor do material tinge a seta ao mirar). */
function texturaSeta(lado: -1 | 1): THREE.CanvasTexture {
  const T = 256;
  const c = document.createElement('canvas');
  c.width = c.height = T;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, T, T);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(T / 2 - lado * 28, T / 2 - 62);
  ctx.lineTo(T / 2 + lado * 34, T / 2);
  ctx.lineTo(T / 2 - lado * 28, T / 2 + 62);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
