// Configuração do Vite (servidor de desenvolvimento + build final).
// Rodar:  cd <projeto> && bash ../_ferramentas/rodar.sh dev
//
// Dois destinos de publicação:
//  - padrão (sem variável): loja + /admin + Worker da Cloudflare (D1/R2)
//  - ALVO=pages: só a loja, site estático para o GitHub Pages (produtos em public/catalogo/)
//      ALVO=pages bash ../_ferramentas/rodar.sh build    → dist/
//      ALVO=pages bash ../_ferramentas/rodar.sh preview  → testa o dist/
import { cloudflare } from '@cloudflare/vite-plugin';
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { lerCatalogo } from './src/data/catalogo.ts';
import { lerVideos } from './src/data/videos.ts';

const PAGES = process.env.ALVO === 'pages';

/**
 * Confere public/catalogo/produtos.json no build do Pages: JSON quebrado, link fora do
 * Mercado Livre ou foto que não existe → o build PARA e nada é publicado.
 */
function conferirCatalogo(): Plugin {
  return {
    name: 'conferir-catalogo',
    apply: 'build',
    buildStart() {
      const arquivo = 'public/catalogo/produtos.json';
      let dados: unknown;
      try {
        dados = JSON.parse(readFileSync(arquivo, 'utf8'));
      } catch (e) {
        throw new Error(`${arquivo} não é um JSON válido (vírgula ou aspas faltando?): ${(e as Error).message}`);
      }
      const { anuncios, erros } = lerCatalogo(dados);
      for (const a of anuncios) {
        if (a.imagem && !existsSync('public/' + a.imagem)) erros.push(`Foto não encontrada: public/${a.imagem}`);
      }
      // vídeos da TV (opcional: sem o arquivo, a TV mostra só a marca)
      const arqVideos = 'public/catalogo/videos.json';
      let nVideos = 0;
      if (existsSync(arqVideos)) {
        try {
          const v = lerVideos(JSON.parse(readFileSync(arqVideos, 'utf8')));
          erros.push(...v.erros);
          nVideos = v.ids.length;
        } catch (e) {
          erros.push(`${arqVideos} não é um JSON válido: ${(e as Error).message}`);
        }
      }
      if (erros.length) throw new Error(`Catálogo com problemas:\n  - ${erros.join('\n  - ')}`);
      console.log(`✅ Catálogo OK: ${anuncios.length} produto(s), ${nVideos} vídeo(s) na TV.`);
    },
  };
}

export default defineConfig({
  // caminhos relativos no Pages: funciona em usuario.github.io/<qualquer-repositorio>/
  base: PAGES ? './' : '/',
  // padrão: roda o Worker (worker/index.ts) junto com o Vite, com D1 e R2 simulados em .wrangler/
  plugins: PAGES ? [conferirCatalogo()] : [cloudflare()],
  server: {
    host: '127.0.0.1',   // só esta máquina (ninguém da rede acessa)
    port: 5173,
  },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500, // three.js sozinho já passa de 500 kB; o aviso padrão seria só ruído
    // Pages: só a loja (o admin precisa do servidor e fica guardado para depois)
    ...(PAGES ? { rolldownOptions: { input: { main: 'index.html' } } } : {}),
  },
  environments: PAGES ? {} : {
    // as páginas só valem para o navegador ("client"); o Worker tem a própria entrada (wrangler.jsonc)
    client: {
      build: {
        // duas páginas: a loja (index.html) e o admin (admin.html, sem three.js)
        rolldownOptions: { input: { main: 'index.html', admin: 'admin.html' } },
      },
    },
  },
});
