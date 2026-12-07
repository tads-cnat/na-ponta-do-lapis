import { Injectable, effect, signal } from '@angular/core';

const CHAVE_STORAGE = 'npl-privacidade-valores';
const CLASSE_PRIVACIDADE = 'npl-privacidade-ativa';

@Injectable({ providedIn: 'root' })
export class PrivacidadeValoresService {
  readonly ocultarValores = signal<boolean>(this.lerPreferencia());

  constructor() {
    effect(() => {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle(CLASSE_PRIVACIDADE, this.ocultarValores());
      }
    });
  }

  alternar(): void {
    this.definir(!this.ocultarValores());
  }

  definir(ocultar: boolean): void {
    this.ocultarValores.set(ocultar);
    try {
      localStorage.setItem(CHAVE_STORAGE, ocultar ? '1' : '0');
    } catch {
      /* storage indisponível */
    }
  }

  private lerPreferencia(): boolean {
    try {
      return localStorage.getItem(CHAVE_STORAGE) === '1';
    } catch {
      return false;
    }
  }
}

