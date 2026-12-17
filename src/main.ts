// Ponto de entrada: monta a loja (cenário + entidades do ECS) e liga os sistemas.

import * as THREE from 'three';
import { CELULAR, CONFIG } from './config.ts';
import { Game } from './core/Game.ts';
import { Input } from './core/Input.ts';
import { abrirLinkExterno } from './core/links.ts';
import { Toque } from './core/Toque.ts';
import { ANUNCIOS, carregarAnuncios } from './data/anuncios.ts';
import { carregarCatalogo } from './data/catalogo.ts';
import { Mundo } from './ecs/Mundo.ts';
import { criarArara } from './loja/Arara.ts';
import { criarBanners } from './loja/Banners.ts';
import { criarBalcao } from './loja/Balcao.ts';
import { criarBoneBalcao } from './loja/BoneBalcao.ts';
import { criarExpositorTabua } from './loja/ExpositorTabua.ts';
import { criarIluminacao } from './loja/Iluminacao.ts';
import { criarPrateleiraBones } from './loja/PrateleiraBones.ts';
import { criarRoupasDobradas } from './loja/RoupasDobradas.ts';
import { criarSala } from './loja/Sala.ts';
import { criarTelhado } from './loja/Telhado.ts';
import { Telao } from './loja/Telao.ts';
import { TV } from './loja/TV.ts';
import { criarTenis } from './loja/Tenis.ts';
import { Colisao } from './systems/Colisao.ts';
import { Gatilhos } from './systems/Gatilhos.ts';
import { Interacao } from './systems/Interacao.ts';
import { MovimentoFP } from './systems/MovimentoFP.ts';
import { OlharFP } from './systems/OlharFP.ts';
import { Balao } from './ui/Balao.ts';

const $ = (id: string) => document.getElementById(id)!;
document.body.classList.add(CELULAR ? 'celular' : 'pc');

// ---- núcleo ----
const game = new Game(document.body);
const canvas = game.renderer.domElement;
const input = (game.input = new Input(canvas, CONFIG.controles));
const toque = new Toque(canvas, $('joy-base'), $('joy-bola'));
const mundo = new Mundo();

// ---- cenário ----
criarSala(game.scene);
criarTelhado(game.scene);
criarBalcao(game.scene, mundo);
criarBoneBalcao(game.scene);
criarExpositorTabua(game.scene, mundo);
criarRoupasDobradas(game.scene);
criarTenis(game.scene);
criarPrateleiraBones(game.scene, mundo);
const arara = criarArara(game.scene, mundo);
criarBanners(game.scene, game.renderer);
const telao = new Telao(game.scene, mundo, ANUNCIOS);
// produtos de verdade: do arquivo do catálogo (Pages) ou do /admin (servidor), conforme o config.
// Se não carregar, ficam os exemplos de anuncios.ts.
const carregar = CONFIG.fonteAnuncios === 'servidor' ? carregarAnuncios : carregarCatalogo;
void carregar().then((lista) => { if (lista) telao.definirAnuncios(lista); });
criarIluminacao(game.scene, game.renderer);
// TV com vídeos do YouTube (player só carrega quando o visitante entra: ver definirModo)
const tv = new TV(game.scene, mundo, game.camera);
tv.oclusores.push(new THREE.Box3().setFromObject(arara)); // a arara pode tapar a TV
// a loja é estática e o jogador não tem corpo: sombras calculadas uma vez só (economiza 2
// redesenhos da cena por quadro). Se algo passar a se mexer, ligar autoUpdate de novo.
game.renderer.shadowMap.autoUpdate = false;
game.renderer.shadowMap.needsUpdate = true;

// ---- jogador ----
const [x0, z0] = CONFIG.jogador.posicaoInicial;
const jogador = mundo.criar();
const corpo = mundo.corpo.set(jogador, {
  x: x0, z: z0, antX: x0, antZ: z0, vx: 0, vz: 0,
  yaw: CONFIG.jogador.yawInicial, pitch: 0, bloqueado: false,
});

// ---- porta de saída (zona no chão logo na frente da porta) ----
const S = CONFIG.saida;
const frenteZ = CONFIG.loja.profundidade / 2;
mundo.gatilho.set(mundo.criar(), {
  id: 'saida',
  caixa: { minX: -S.larguraZona / 2, maxX: S.larguraZona / 2, minZ: frenteZ - S.profundidadeZona, maxZ: frenteZ },
  armado: true,
});

// ---- estados da tela: início (pausado) · jogando · balão de saída ----
type Modo = 'inicio' | 'jogando' | 'balao';
let modo: Modo = 'inicio';
const telaInicio = $('inicio');
const etiqueta = $('etiqueta');
const mira = $('mira');
const balao = new Balao($('balao'));

function definirModo(m: Modo): void {
  modo = m;
  game.pausado = m !== 'jogando';
  corpo.bloqueado = m === 'balao';
  interacao.ativo = m === 'jogando';
  toque.ativo = m === 'jogando';
  if (m !== 'jogando') toque.soltarTudo();
  telaInicio.classList.toggle('oculto', m !== 'inicio');
  document.body.classList.toggle('jogando', m === 'jogando');
  if (m === 'jogando') tv.ligar();
}

const travado = () => document.pointerLockElement === canvas;

telaInicio.addEventListener('click', () => {
  if (CELULAR) definirModo('jogando');
  else input.capturarMouse(); // vira 'jogando' no pointerlockchange
});
document.addEventListener('pointerlockchange', () => {
  interacao.mirando = travado();
  if (travado()) definirModo('jogando');
  else if (modo === 'jogando') definirModo('inicio'); // Esc = pausa (no balão, ignorar)
});

function pedirSaida(): void {
  definirModo('balao');
  if (travado()) document.exitPointerLock();
  balao.mostrar(
    () => { window.location.href = S.url; },
    () => {
      balao.esconder();
      if (CELULAR) definirModo('jogando');
      else { definirModo('inicio'); input.capturarMouse(); } // se o navegador recusar, a tela de início pede um clique
    },
  );
}

// ---- sistemas ----
const interacao = new Interacao(
  mundo, game.camera, canvas, toque,
  (obj, item) => {
    telao.realcar(obj);
    mira.classList.toggle('ativa', item !== null);
    etiqueta.hidden = item === null;
    const verbo = CELULAR ? 'Toque' : 'Clique';
    if (item?.tipo === 'link') {
      const desc = item.descricao ? `<br><small>${escaparHtml(item.descricao)}</small>` : '';
      etiqueta.innerHTML = `<b>${verbo}</b> para ver no Mercado Livre<br>${escaparHtml(item.titulo)}${desc}`;
    }
    else if (item?.tipo === 'acao') etiqueta.innerHTML = `<b>${verbo}</b> para ${escaparHtml(item.titulo)}`;
  },
  (item) => {
    if (item.tipo === 'acao') { item.acao(); return; } // seta do carrossel: continua jogando
    if (travado()) document.exitPointerLock(); // a aba nova abre; ao voltar, um clique retoma
    abrirLinkExterno(item.url);
  },
);

interacao.linksAtivos = () => !telao.animando;
game.adicionar(new MovimentoFP(mundo, input, toque));
game.adicionar(new Colisao(mundo));
game.adicionar(new Gatilhos(mundo, (id) => { if (id === 'saida') pedirSaida(); }));
game.aCadaFrame(new OlharFP(mundo, game.camera, input, toque));
game.aCadaFrame(interacao);
game.aCadaFrame(telao);
game.aCadaFrame(tv);

definirModo('inicio');
game.iniciar();

// Só em desenvolvimento: http://localhost:5173/#foto=x,z,giroGraus[,inclinacaoGraus][,proxima] esconde a tela de início
// e posiciona a câmera (útil para tirar fotos da loja sem jogar). Não vai para o build.
if (import.meta.env.DEV && location.hash.startsWith('#foto')) {
  const [fx, fz, fg, fp] = location.hash.slice(6).split(',').map(Number);
  corpo.x = corpo.antX = fx || 0;
  corpo.z = corpo.antZ = Number.isFinite(fz) ? fz : z0;
  corpo.yaw = ((fg || 0) * Math.PI) / 180;
  corpo.pitch = ((fp || 0) * Math.PI) / 180; // 4º número opcional: inclinar a cabeça (−30 = olhar para baixo)
  telaInicio.classList.add('oculto');
  tv.ligar();
  // ...#foto=x,z,graus,proxima → já desliza o telão para a página seguinte (testar o carrossel)
  if (location.hash.endsWith(',proxima')) { game.pausado = false; telao.trocarPagina(1); }
}

function escaparHtml(t: string): string {
  return t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

// Acesso pelo console do navegador (F12) para testar ajustes ao vivo:
//   loja.CONFIG.jogador.velAndar = 2.5
(window as unknown as { loja: unknown }).loja = { game, mundo, corpo, telao, CONFIG };
