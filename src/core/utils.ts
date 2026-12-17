// Funções matemáticas pequenas usadas em todo o jogo (sem alocar memória).

/** Aproxima `atual` de `alvo` andando no máximo `passo`, sem passar do alvo. */
export function moverPara(atual: number, alvo: number, passo: number): number {
  return atual < alvo ? Math.min(atual + passo, alvo) : Math.max(atual - passo, alvo);
}

/** Suavização exponencial independente de FPS (igual a THREE.MathUtils.damp). */
export function damp(atual: number, alvo: number, lambda: number, dt: number): number {
  return atual + (alvo - atual) * (1 - Math.exp(-lambda * dt));
}

/** Como damp, mas para ângulos: sempre gira pelo caminho mais curto. */
export function dampAngulo(atual: number, alvo: number, lambda: number, dt: number): number {
  let diff = (alvo - atual) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return atual + diff * (1 - Math.exp(-lambda * dt));
}
