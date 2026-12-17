// Configuração do Vite (servidor de desenvolvimento + build final).
// Rodar:  cd <projeto> && bash ../_ferramentas/rodar.sh dev
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  // roda o Worker (worker/index.ts) junto com o Vite, com D1 e R2 simulados em .wrangler/
  plugins: [cloudflare()],
  server: {
    host: '127.0.0.1',   // só esta máquina (ninguém da rede acessa)
    port: 5173,
  },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500, // three.js sozinho já passa de 500 kB; o aviso padrão seria só ruído
  },
  environments: {
    // as páginas só valem para o navegador ("client"); o Worker tem a própria entrada (wrangler.jsonc)
    client: {
      build: {
        // duas páginas: a loja (index.html) e o admin (admin.html, sem three.js)
        rolldownOptions: { input: { main: 'index.html', admin: 'admin.html' } },
      },
    },
  },
});
