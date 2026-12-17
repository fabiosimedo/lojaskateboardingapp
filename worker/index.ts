// Worker da Cloudflare: atende /api/* e /img/* (o resto — loja e /admin — são arquivos
// estáticos servidos direto pela Cloudflare; ver "run_worker_first" no wrangler.jsonc).

import { garantirEsquema } from './esquema.ts';
import { garantirAdminInicial, rotear } from './rotas.ts';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      await garantirEsquema(env.DB);
      await garantirAdminInicial(env);
      return await rotear(req, env, url);
    } catch (e) {
      // detalhe só no log do servidor; o navegador recebe uma mensagem genérica
      console.error('[worker]', url.pathname, e);
      return new Response(JSON.stringify({ erro: 'Erro no servidor. Tente de novo.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      });
    }
  },
};
