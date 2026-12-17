// ============================================================================
// PAINEL DE AJUSTE DA LOJA
// Todos os números que mudam a "sensação" ficam aqui. Para testar ao vivo, abra o
// console do navegador (F12) e digite, por exemplo:  loja.CONFIG.jogador.velAndar = 2.5
// ============================================================================

/** Aparelho de toque (celular/tablet)? Decide controles e qualidade gráfica. */
export const CELULAR = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export const CONFIG = {
  loja: {
    largura: 10,            // m (eixo X) — loja quadrada
    profundidade: 10,       // m (eixo Z)
    altura: 3.2,            // pé-direito nas paredes (onde apoiam as tesouras do telhado)
    cumeeira: 5.0,          // altura do ponto mais alto do telhado (meio da loja)
  },
  jogador: {
    velAndar: 1.8,          // m/s — passeio de loja, sem pressa
    velCorrer: 3.2,         // m/s segurando Shift
    aceleracao: 10,         // ↑ arranca mais rápido
    desaceleracao: 14,      // ↑ para mais rápido (sem "patinar")
    raio: 0.3,              // tamanho do corpo para colisão
    alturaOlhos: 1.6,
    posicaoInicial: [0, 3.7] as [number, number], // (x, z): logo depois da porta
    yawInicial: (32 * Math.PI) / 180, // já entra olhando 32° à esquerda: balcão em destaque + parte do telão (0 = de frente para o telão)
    balancoPasso: 0.02,     // m — leve sobe-e-desce da cabeça ao andar (0 desliga)
    frequenciaPasso: 1.9,   // passos por segundo na velocidade de andar
  },
  olhar: {
    fov: 70,
    sensMouse: 0.0022,
    sensToque: 0.0045,
    // celular: a imagem acompanha o dedo (arrastar para cima → a cena sobe = olhar para baixo),
    // como arrastar uma foto. true = inverte aquele eixo em relação ao mouse do PC.
    inverterToqueY: true,
    inverterToqueX: false,  // true = arrastar para a direita gira para a esquerda (estilo Street View)
    pitchMax: 1.35,         // rad (~77°) para cima/baixo
  },
  interacao: {
    alcance: 9,             // m — dá para clicar no telão de longe
  },
  saida: {
    url: 'https://skateboardingapp.com',
    profundidadeZona: 0.6,  // m a partir da parede da porta até onde o balão aparece
    larguraZona: 1.6,       // m (largura da porta + folga)
    rearmar: 0.8,           // m — depois do "Não", precisa se afastar isso para perguntar de novo
  },
  telao: {
    colunas: 3,
    linhas: 2,
    animSegundos: 0.45,     // duração do "deslizar" ao trocar de página pela seta
  },
  luz: {
    corSpot: 0xffcf9a,      // branco quente (~2700 K) como na foto de referência
    intensidadeSpot: 28,    // candelas
    hemisferio: 0.35,       // luz ambiente geral (baixa = clima de loja à noite)
    ambienteReflexos: 0.18, // força dos reflexos do RoomEnvironment
    brilhoLente: 6,         // >1 = a lente do spot passa do branco e acende o bloom
  },
  controles: {              // códigos de tecla (event.code) — funciona em teclado ABNT2
    frente: ['KeyW', 'ArrowUp'],
    tras: ['KeyS', 'ArrowDown'],
    esquerda: ['KeyA', 'ArrowLeft'],
    direita: ['KeyD', 'ArrowRight'],
    correr: ['ShiftLeft', 'ShiftRight'],
  } as Record<'frente' | 'tras' | 'esquerda' | 'direita' | 'correr', string[]>,
  loop: {
    passoFixo: 1 / 60,
    deltaMax: 0.1,
  },
  render: {
    pixelRatioMax: CELULAR ? 1.5 : 2,
    sombras: true,
    sombrasMax: CELULAR ? 1 : 2, // quantos spots projetam sombra
    exposicao: 1.0,
    /** 'neutro' mantém fiéis as cores das fotos do telão; 'agx' = mais "cinema"; 'aces' = antigo. */
    toneMapping: 'neutro' as 'neutro' | 'agx' | 'aces',
    oclusao: !CELULAR,      // GTAO: sombrinha nos cantos (o efeito que mais dá "cara de foto"; caro no celular)
    oclusaoRaio: 0.35,      // m — tamanho da sombra de canto
    oclusaoForca: 1.0,      // 0..1
    oclusaoAmostras: 8,     // ↑ = AO mais limpo, porém mais pesado
    msaa: CELULAR ? 0 : 4,  // antisserrilhado; 0 no celular (memória de vídeo)
    fpsPausado: 4,          // na tela de início/balão a imagem quase não muda: desenha pouco
    bloom: true,            // brilho em volta do que é muito claro (lentes dos spots, telão)
    bloomForca: 0.35,
    bloomRaio: 0.4,
    bloomLimiar: 2.0,       // só o que passa MUITO do branco (lentes) brilha; tecido iluminado não
    brilhoBanners: 0.35,    // 0 = só a luz da loja; ↑ banners das paredes mais claros
  },
  // De onde vêm os produtos do telão:
  //  'catalogo' → arquivo public/catalogo/produtos.json (GitHub Pages, sem servidor)
  //  'servidor' → página /admin + Worker da Cloudflare (quando o backend voltar)
  fonteAnuncios: 'catalogo' as 'catalogo' | 'servidor',
};

/** Nome de uma ação do jogador (frente, correr...) — o TypeScript avisa se escrever errado. */
export type Acao = keyof typeof CONFIG.controles;
