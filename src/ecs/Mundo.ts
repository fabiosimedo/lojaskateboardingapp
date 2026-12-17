// ECS leve (Entidade-Componente-Sistema) feito para este jogo.
// - Entidade: só um número (id).
// - Componente: dados puros guardados num Armazem por tipo (colisor, clicável, gatilho...).
// - Sistema: código que percorre os armazéns (fica em src/systems/).
// Por que ECS: cada coisa nova da loja (atendente, porta automática, música) vira
// "mais um componente + mais um sistema", sem mexer no que já funciona.

import type * as THREE from 'three';

export type Entidade = number;

/** Lista densa de componentes: percorrer por índice não aloca memória no loop. */
export class Armazem<T> {
  readonly entidades: Entidade[] = [];
  readonly valores: T[] = [];
  private indice = new Map<Entidade, number>();

  set(e: Entidade, valor: T): T {
    const i = this.indice.get(e);
    if (i !== undefined) this.valores[i] = valor;
    else {
      this.indice.set(e, this.valores.length);
      this.entidades.push(e);
      this.valores.push(valor);
    }
    return valor;
  }

  get(e: Entidade): T | undefined {
    const i = this.indice.get(e);
    return i === undefined ? undefined : this.valores[i];
  }

  has(e: Entidade): boolean { return this.indice.has(e); }

  delete(e: Entidade): void {
    const i = this.indice.get(e);
    if (i === undefined) return;
    // troca com o último e remove (O(1), mantém a lista densa)
    const ultimo = this.valores.length - 1;
    if (i !== ultimo) {
      this.valores[i] = this.valores[ultimo];
      this.entidades[i] = this.entidades[ultimo];
      this.indice.set(this.entidades[i], i);
    }
    this.valores.pop();
    this.entidades.pop();
    this.indice.delete(e);
  }

  get tamanho(): number { return this.valores.length; }
}

// ---------- Componentes ----------

/** Caixa no plano do chão (X/Z): basta para colisão numa loja sem pulo. */
export interface CaixaXZ { minX: number; maxX: number; minZ: number; maxZ: number }

/**
 * Algo que reage ao clique/toque:
 *  - 'link': abre um link externo (anúncio do telão)
 *  - 'acao': roda uma função dentro da loja (setas do carrossel)
 */
export type Clicavel =
  | { tipo: 'link'; titulo: string; descricao?: string; url: string }
  | { tipo: 'acao'; titulo: string; acao: () => void };

/** Zona invisível no chão que dispara algo quando o jogador entra (ex.: porta de saída). */
export interface Gatilho {
  id: 'saida';
  caixa: CaixaXZ;
  armado: boolean;   // false = já perguntou; espera o jogador se afastar
}

/** Corpo do jogador em 1ª pessoa. */
export interface Corpo {
  x: number; z: number;         // posição atual (passo fixo)
  antX: number; antZ: number;   // posição do passo anterior (para interpolar o desenho)
  vx: number; vz: number;
  yaw: number; pitch: number;   // para onde olha (rad)
  bloqueado: boolean;           // true enquanto o balão de saída está aberto
}

// ---------- Mundo ----------

export class Mundo {
  private proximoId = 1;
  readonly objeto3d = new Armazem<THREE.Object3D>();
  readonly colisor = new Armazem<CaixaXZ>();
  readonly clicavel = new Armazem<Clicavel>();
  readonly gatilho = new Armazem<Gatilho>();
  readonly corpo = new Armazem<Corpo>();

  criar(): Entidade { return this.proximoId++; }

  remover(e: Entidade): void {
    this.objeto3d.delete(e);
    this.colisor.delete(e);
    this.clicavel.delete(e);
    this.gatilho.delete(e);
    this.corpo.delete(e);
  }
}
