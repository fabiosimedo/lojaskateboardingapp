# skate-shop-fp

> Memória do projeto. O agente lê este arquivo no início de cada sessão e o atualiza ao
> final de cada mudança. Você também pode editar à vontade.

## Visão
Loja de skate **em primeira pessoa**, quadrada e simples, que serve de vitrine 3D da marca
skateboardingapp. O visitante já entra posicionado na porta. Um **telão no fundo** mostra
produtos com **links de afiliado do Mercado Livre** (clicar → abre o produto), em carrossel de
páginas com setas ◀ ▶. Ao voltar para a
porta, um **balão pergunta se quer sair**; "Sim" leva para https://skateboardingapp.com.
Primeira versão sem atendente. Hospedagem: **GitHub Pages** (só a loja; admin + Cloudflare
guardados para depois).

- **Câmera:** primeira pessoa
- **Plataforma:** computador **e** celular
- **Estilo visual:** fiel à foto `../loja_exemplo.webp`: luz quente de spots pretos em trilho,
  parede off-white, madeira clara, piso de **tijolinhos com rejunte escuro**, vitrine com rua à noite

## Área de admin (/admin)
- Login com email + senha. A **primeira conta** nasce sozinha dos segredos `ADMIN_EMAIL` e
  `ADMIN_SENHA` quando o banco não tem nenhum admin (local: `.dev.vars`; nuvem:
  `wrangler secret put`). Depois disso vale a senha do banco: trocar o segredo não muda a conta.
- Vários admins: botão **Admins → + Adicionar admin** (email + senha inicial). Qualquer admin
  adiciona ou remove outros; ninguém remove a própria conta (sempre sobra 1). Remover derruba
  as sessões da pessoa na hora.
- O admin adiciona, edita e remove anúncios do telão: imagem, título, descrição, preço e link.
  Mais recentes primeiro. A prévia usa o mesmo desenho do telão (`src/loja/desenhoCelula.ts`).
- Servidor: Cloudflare Worker (`worker/`) + **D1** (banco: admin, sessões, anúncios, tentativas)
  + **R2** (imagens, servidas em `/img/...` no mesmo domínio por causa do CORS do WebGL).
- Balcão e prateleiras são **só ilustrativos**: a loja de verdade é o telão.

## Layout (10 × 10 m, pé-direito 3,2 m; porta em z = +5, telão em z = −5)
- **Esquerda:** balcão de madeira perto da entrada com o **boné da marca** (3D) num suporte;
  atrás dele, na parede, **uma tábua-letreiro "skateboardingapp"** em 2 suportes em "L" (como na
  foto), nicho baixo de madeira com um **par de tênis preto** (`Tenis.ts`) e estante alta com
  **roupas dobradas** em pilhas (`RoupasDobradas.ts`: calças embaixo, camisetas em cima); logo
  depois do balcão, arara só com **camisetas brancas** com o símbolo da marca no peito
- **Direita:** painel de madeira com 16 prateleirinhas, cada uma com um **boné da marca**
  (mesmo molde do bone.webp) em 8 cores: preto, off-white, cinza, marinho, areia, oliva, vinho, grafite
- **Fundo:** telão 3 × 2 com anúncios em **carrossel**: setas ◀ ▶ nas laterais (só aparecem com
  mais de 6 anúncios), troca **só pela seta** com animação de deslizar + bolinhas de página
- **Frente:** vitrine de vidro + porta (entrada e saída), placa SAÍDA
- **Teto:** telhado aparente de duas águas (`Telhado.ts`): telhas romanas, ripas, caibros, terças,
  cumeeira a 5 m (`config.loja.cumeeira`) e 4 tesouras de madeira; os trilhos de luz ficam
  pendurados nas linhas (vigas de baixo) das tesouras; oitões fecham frente e fundo

## Controles
| Ação | PC | Celular |
|---|---|---|
| Andar | WASD / setas | joystick fixo no canto inferior esquerdo (sempre visível) |
| Andar mais rápido | Shift | — |
| Olhar | mouse | arrastar fora do joystick (a imagem segue o dedo) |
| Abrir anúncio | mirar + clique | tocar no anúncio |
| Trocar página do telão | mirar na seta ◀ ▶ + clique | tocar na seta |
| Pausar | Esc | — |
| Balão de saída | Sim/Não ou Enter/Esc | Sim/Não |

## Mecânicas implementadas
- Andar em 1ª pessoa com aceleração/desaceleração suaves e leve balanço da cabeça
- Colisão círculo × caixas (balcão, arara, painéis) + paredes, deslizando nos obstáculos
- Mira com realce amarelo e etiqueta no anúncio; link aberto só se for https do Mercado Livre
- Zona da porta com histerese: depois do "Não", só pergunta de novo após se afastar 0,8 m

## Parâmetros de sensação aprovados
<!-- Valores de src/config.ts que o usuário aprovou depois de testar. -->

## Decisões
- three.js 0.187.0, WebGLRenderer, **Vite + TypeScript** (modo estrito). Rodar: `bash ../_ferramentas/rodar.sh dev`.
- **ECS leve feito por nós** (`src/ecs/Mundo.ts`), sem pacote: entidades = ids, componentes em
  armazéns densos (colisor, clicável, gatilho, corpo), sistemas em `src/systems/`.
- Cenário 100% por código (formas + texturas em Canvas): zero download, carrega na hora.
  Repetidos (shapes, bonés, camisetas, prateleiras) em InstancedMesh.
- Sombras só em 2 spots no PC (1 no celular); pixel ratio máx 1,5 no celular.
- Fotos dos anúncios ficam em `public/assets/anuncios/` (mesmo domínio: sem problema de CORS).
- Anúncios vêm de `public/catalogo/produtos.json` (`src/data/catalogo.ts`) ou, com
  `CONFIG.fonteAnuncios = 'servidor'`, de `GET /api/anuncios` (/admin). `src/data/anuncios.ts` tem
  só exemplos, usados se nada carregar. Domínios permitidos em `src/core/links.ts`
  (mesma regra no servidor e no admin: `src/data/validacaoAnuncio.ts`).
- Segurança do admin sem biblioteca: PBKDF2-SHA256 100 mil iterações, sessão em cookie HttpOnly
  SameSite=Strict (hash do token no banco), checagem de Origin, 5 erros/15 min por email e IP,
  imagem conferida pelos bytes (JPG/PNG/WebP, ≤ 2 MB), tabelas criadas sozinhas (`worker/esquema.ts`).
- Tipos do D1/R2 escritos à mão em `worker/cloudflare.d.ts` (sem @cloudflare/workers-types).
- Atalho de desenvolvimento `http://localhost:5173/#foto=x,z,graus` (esconde a tela inicial e
  posiciona a câmera; não vai para o build). Com `,proxima` no fim, o telão já vai para a página 2.
- **Realismo sem pacote novo** (tudo do próprio three): pós-processamento em
  `src/core/PosProcesso.ts` → MSAA + **GTAO** (sombra de canto; só PC) + **bloom** leve (lentes dos
  spots) + tone mapping **Neutral** (mantém fiéis as cores das fotos do telão). Ajustes em
  `CONFIG.render` (oclusao, bloom*, toneMapping).
- **Texturas PBR fotográficas opcionais** (Poly Haven, CC0) em `public/assets/texturas/`; se faltar
  arquivo, fica a textura desenhada por código (`src/loja/texturasPBR.ts`).
- Quinas arredondadas (`caixaArredondada` em `util.ts`) na marcenaria.
- `Clicavel` é `link` (abre Mercado Livre) ou `acao` (função na loja, ex.: setas do carrossel).
- Carrossel troca **só pela seta** (decisão do usuário, 2026-12-16).
- **Bonés por código** com um molde só (`src/loja/modeloBone.ts`, ParametricGeometry): perfil
  real de trucker, aba pré-curvada com pespontos, tela vazada, snapback, botão, logo e nome.
  Balcão e prateleiras usam o mesmo molde (InstancedMesh, cor por instância). Decisão do
  usuário (2026-12-16): refazer por código e não baixar modelo pronto.
- Cuidado: normal (0,0,0) em malha vira NaN e o bloom deixa a TELA PRETA (só em algumas
  resoluções). Geometrias com pontos que se juntam passam por `consertarNormais`.

- **TV do YouTube**: o vídeo não pode ser textura (o YouTube não libera os pixels), por isso é
  uma camada HTML (CSS3D) por cima do jogo. Regra: nada pode ficar entre o visitante e a TV sem
  ser registrado em `tv.oclusores`, senão o vídeo aparece "por cima" do objeto.

## Dependências
| Pacote | Versão | Motivo | Data |
|---|---|---|---|
| three | 0.187.0 | motor 3D | 2026-12-15 |
| vite (dev) | 8.3.8 | servidor de desenvolvimento + build final | 2026-12-15 |
| typescript (dev) | 7.0.2 | checagem de tipos | 2026-12-15 |
| @types/three (dev) | 0.187.0 | tipos do three.js | 2026-12-15 |
| @cloudflare/vite-plugin (dev) | 1.72.1 (traz wrangler 4.171.0) | Worker + D1 + R2 simulados no `rodar.sh dev`; wrangler para publicar | 2026-12-16 |

## Publicação (GitHub Pages) — ATUAL
- Só a **loja** vai para o site (estático, sem servidor). Endereço:
  `https://fabiosimedo.github.io/lojaskateboardingapp/` (repositório `lojaskateboardingapp`).
- `.github/workflows/pages.yml`: a cada `git push` na `main` o GitHub instala pelo lockfile (sem
  scripts), checa tipos, **confere o catálogo** e publica. Ações fixadas por hash de commit.
- Build do Pages aqui no PC: `ALVO=pages bash ../_ferramentas/rodar.sh build` (e `... preview`).
  `base: './'` → funciona em qualquer nome de repositório.
- Configuração única no GitHub: Settings → Pages → Source: **GitHub Actions**.

## Como atualizar os produtos do telão
1. Abra `public/catalogo/produtos.json`. Cada produto é um bloco:
   `{ "titulo": "...", "preco": "R$ 99,90", "descricao": "", "imagem": "foto.webp", "link": "https://..." }`
   (vírgula entre blocos, nenhuma depois do último; a ordem do arquivo é a ordem no telão;
   6 por página, as setas aparecem a partir do 7º).
2. Coloque a foto em `public/catalogo/imagens/` e escreva só o nome dela em `"imagem"`
   (`.jpg`, `.png` ou `.webp`; quadrada ~512 px fica ótima). `"imagem": ""` = sem foto.
   Sem `./` nem pasta na frente: `"lixa.webp"`, não `"./lixa.webp"`.
   Título: o telão mostra ~2 linhas (~25 caracteres); o resto vira "...".
3. Link: só `https://` do Mercado Livre (`mercadolivre.com.br`, `meli.la`...). Título até 80,
   descrição até 300, preço até 20 caracteres.
4. `git add . && git commit -m "Atualiza produtos" && git push` → em ~2 min está no ar.
   Se algo estiver errado, a aba **Actions** do GitHub fica vermelha com a mensagem
   (ex.: "Foto não encontrada") e o site antigo continua no ar.

## Como trocar os vídeos da TV
- Lista em `public/catalogo/videos.json`: `{ "videos": [ "https://youtu.be/ID", ... ] }`
  (aceita youtu.be, youtube.com/watch?v=, /embed/ e /shorts/; o `?si=...` pode ficar ou sair).
- O jogo sorteia um ao entrar e outro ao terminar (sem repetir o último). Vídeo com
  incorporação desativada pelo dono é pulado sozinho. O build recusa link que não seja do YouTube.
- Começa mudo (regra dos navegadores); mirar/tocar na TV liga e desliga o som.

## Admin + Cloudflare (guardado para depois)
- `admin.html`, `src/admin/`, `worker/` e `wrangler.jsonc` continuam no repositório e funcionam
  no `rodar.sh dev` (sem `ALVO`). O build do Pages não inclui nada disso.
- Para voltar a usar: publicar na Cloudflare (passos em `NOTAS-PRIVADAS.md`, fora do git) e
  trocar `fonteAnuncios` para `'servidor'` em `src/config.ts`.
- Segredos (`.dev.vars`, `.wrangler/`) e o token da Cloudflare nunca vão para o git.

## Créditos de assets
- Texturas em Canvas geradas por código. Logo/símbolo redesenhado a partir das fotos de
  referência do usuário (`loja_exemplo.webp`, `bone.webp`). Boné modelado por código.
- Poly Haven (CC0 — domínio público): `concrete_floor_02`, `oak_veneer_01`, `painted_plaster_wall`
  (1K JPG) — quando baixadas para `public/assets/texturas/`.

## Histórico
- 2026-12-15 — projeto criado a partir de `_modelos/jogo-base`.
- 2026-12-15 — loja completa v1: sala, balcão, expositor de shapes + placa, bonés, arara, telão
  com 6 anúncios de exemplo, iluminação estilo referência, controles PC + celular, balão de
  saída → skateboardingapp.com, `wrangler.jsonc`. Build OK (157 kB gzip).

- 2026-12-16 — Realismo: pós-processamento (MSAA, GTAO, bloom, tone mapping Neutral), suporte a
  texturas PBR fotográficas com plano B, quinas arredondadas, lentes dos spots brilhando, spots da
  parede mais perto (facho alongado). Expositor de 10 shapes trocado por **uma tábua-letreiro**
  + nicho baixo + estante de nichos (fiel à foto). **Boné 3D** da marca no balcão. Arara **só com
  camisetas brancas** (relevo de malha, cabides). Telão virou **carrossel** com setas + 6 anúncios
  de exemplo na página 2. Build OK (175 kB gzip).
- 2026-12-16 — Revisão de performance aplicada: tamanho correto dos passes do composer, MSAA
  desligado no celular, sombras calculadas uma vez (loja estática), 4 quadros/s quando pausado,
  GTAO com 8 amostras, texturas PBR aplicadas de uma vez, etiqueta do telão atualiza ao trocar de
  página e links não abrem no meio da troca. Pendente (opcional): juntar as peças da estante e do
  nicho numa malha só (menos draw calls).

- 2026-12-16 — Conta inicial pelos segredos ADMIN_EMAIL/ADMIN_SENHA (saiu o "primeiro acesso"
  com código) e tela **Admins** com "+ Adicionar admin" e remover. Teste 19/19 OK (401 sem login,
  403 de outro site, email repetido, não remove a si mesmo, removido perde a sessão na hora).
- 2026-12-16 — Admin funcionando local: plugin Cloudflare 1.72.1 + `wrangler.jsonc`. Teste da
  API 27/27 OK (primeiro acesso, código errado, cadastro fechado, 401 sem login, 403 com origem
  estranha, link http/de outro site e .exe disfarçado recusados, criar 7/editar/remover,
  imagem antiga some do R2, troca de senha, bloqueio após 5 senhas erradas). Telão lê os
  anúncios do servidor. Build com as duas páginas + Worker OK. Dados de teste apagados.
- 2026-12-16 — Área de admin: Worker com API (login, anúncios), página /admin, telão lendo do
  servidor (`definirAnuncios`), descrição nos anúncios. Plugin v2.0.1 instalado, mas não roda
  neste Node; `wrangler.jsonc` recriado (credenciais fora do projeto; ver NOTAS-PRIVADAS.md).
- 2026-12-16 — Bonés refeitos: molde novo fiel ao bone.webp no balcão (suporte novo, 3/4 para
  a entrada) e nas 16 prateleiras (bonés da marca em 8 cores, apoiados na nuca e na aba;
  prateleiras mais fundas). Limiar do bloom 1 → 2 (tecido iluminado não brilha mais).

- 2026-12-17 — **GitHub Pages**: catálogo em arquivo (`public/catalogo/produtos.json` + fotos em
  `public/catalogo/imagens/`), mesmas regras do admin; build `ALVO=pages` (só a loja, caminhos
  relativos, catálogo conferido — erro para o build); workflow `.github/workflows/pages.yml`;
  admin/Worker guardados; `.gitignore` reforçado e notas da Cloudflare em `NOTAS-PRIVADAS.md`.
  Testado servindo em subpasta: telão leu o JSON e a foto.
- 2026-12-17 — Celular: joystick **fixo e sempre visível** no canto inferior esquerdo (respeita a
  área segura do aparelho; meio apagado fora do jogo). Pega o toque até 2,2× o raio do centro;
  toques longe dele, mesmo na esquerda, viram "olhar".
- 2026-12-17 — **Placa preta "LOJA skateboardingapp"** com o símbolo na frente do balcão
  (`texturaPlacaBalcao` em `texturas.ts`). Tela de entrada nova: "Bem vindo(a)", "à nossa loja
  virtual", pílula "skateboardingapp", chamada para entrar e instruções de controle no rodapé.
- 2026-12-17 — Favicon da marca (`public/icons/`: .ico 16/32, png 32 e 192, apple-touch 180)
  ligado no `index.html`; `produtos.json` formatado com uma chave por linha.
- 2026-12-17 — Estante atrás do balcão com pilhas de roupa dobrada (2 vãos de calças: jeans,
  preta, cáqui, oliva; 6 de camisetas: branco, mostarda, pêssego, caramelo, areia), par de tênis
  preto genérico (perfil extrudado, solado e cadarço off-white, boca escura) no nicho baixo, arara
  0,9 m mais perto do balcão (Z −2,4 → −1,5) e símbolo dos bonés no peito das camisetas.
  +5 draw calls (tudo em InstancedMesh). Medidas da estante/nicho exportadas (`ESTANTE`, `NICHO`).
- 2026-12-17 — Estampa das camisetas corrigida: metade preta do símbolo ficava enterrada no pano.
  Agora a posição é medida com raios de teste na montagem (`frenteDoPeito` em `Arara.ts`) +
  polygonOffset. Cuidado: a frente de uma ExtrudeGeometry são triângulos grandes, e deformar os
  pontos não curva o meio da peça.
- 2026-12-17 — **Banners da marca** (`Banners.ts`, imagens em `public/assets/banners/`): parede
  direita antes do painel de bonés ("Evolução em andamento", 2,0 m) e depois dele (símbolo,
  vertical 1,2 m); parede esquerda perto da entrada ("Desafio de primeira", 1,6 m). Moldura preta
  2 cm da parede + brilho próprio leve (`CONFIG.render.brilhoBanners`).
- 2026-12-17 — **Aba dos bonés corrigida**: a queda das laterais era fixa (4 cm) mesmo onde a aba
  tem ~1 cm, e virava uma "orelha" dobrada; agora é proporcional ao comprimento da aba (~10° no
  meio, ~25° nas laterais). **Prateleira de bonés**: cada boné de pé num suporte baixo preto,
  girado 3/4 para a entrada, inclinado por fileira na direção do olho (+0,14 … −0,16 rad);
  antes ficavam deitados para trás e nas fileiras altas só se via o avesso da aba. +2 draw calls.
- 2026-12-17 — Início olhando 32° à esquerda (`CONFIG.jogador.yawInicial`): balcão primeiro e
  parte do telão à direita.
- 2026-12-17 — **Piso de tijolinhos** 20 × 10 cm em amarração, rejunte escuro (~8 mm) e relevo
  (bumpMap), tudo por Canvas (`texturasTijolinho`); a foto PBR de concreto saiu do piso.
  **Celular**: olhar na vertical invertido — a imagem segue o dedo (`CONFIG.olhar.inverterToqueY`;
  `inverterToqueX` disponível, desligado).
- 2026-12-17 — **Camisetas da arara refeitas como pano** (ParametricGeometry): frente e costas
  estufadas que se fecham nas bordas, gola em U, ombros caídos, mangas separadas, dobras de
  caimento mais fundas na barra; material com sheen (algodão) e sem o normal map de malha (dava
  "chuvisco" de perto). Tubos da arara com 28 lados e cabides com mais segmentos; `metalCromado`
  virou aço escovado (rugosidade 0,2 → 0,38) — também nos puxadores da porta.
- 2026-12-17 — **TV com vídeos do YouTube** (`TV.ts`, `data/videos.ts`) na parede do fundo, à
  esquerda do telão (x −4,3; 1,0 × 0,56 m). Player oficial (youtube-nocookie) numa camada
  CSS3DRenderer por cima do canvas, alinhado à tela 3D; script do YouTube só carrega ao entrar na
  loja. Sorteio sem repetir, pula vídeos com erro, mudo + clique liga o som. Vídeo some quando
  sai da visão ou quando a arara fica na frente (raios contra a caixa da arara) — no lugar fica a
  tela de espera "skateboardingapp TV". 6 vídeos iniciais. Telas (início, balão, mira, joystick)
  com z-index 2, acima do vídeo.
- 2026-12-17 — TV mudou para a **parede esquerda** (trecho do fundo, z −2,8, acima da arara:
  borda de baixo ~1,8 m) e cresceu para ~63" (1,4 × 0,79 m). Aparelho virou um grupo com pose
  própria (`POS` + `GIRO` em `TV.ts`): para mudar de parede basta trocar esses dois.
- 2026-12-17 — **Tapete da entrada** com a marca (`texturaTapete`): fibra escura, faixa de borda,
  símbolo dos bonés e "skateboardingapp" em branco; arte só na face de cima, legível para quem
  anda em direção à porta.
- 2026-12-17 — **Telhado aparente**: forro reto removido; telhado de duas águas com telhas
  romanas (geometria ondulada + textura), ripas, caibros, terças, cumeeira e 4 tesouras (linha,
  pernas, escoras, pendural), tudo em 1 malha de madeira. Paredes laterais mais altas e oitões
  (triângulos) na frente e no fundo. Trilhos e spots descem para as tesouras.

## Próximas ideias
- Trocar os anúncios de exemplo pelos produtos/links reais
- Publicar na Cloudflare (quando o admin voltar)
- Som ambiente (música baixa + passos)
