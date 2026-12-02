import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, Router } from '@angular/router';
import { filter, take } from 'rxjs';
import { StorageService } from '../auth/service/storage.service';

export type TemaApp = 'claro' | 'escuro';

const CHAVE_STORAGE = 'npl-tema';
const CLASSE_ESCURO = 'app-dark';

/** Paleta usada pelos gráficos (Chart.js não enxerga CSS variables). */
export interface PaletaGrafico {
  texto: string;
  textoSuave: string;
  grade: string;
  superficie: string;
  borda: string;
  tooltipTitulo: string;
  tooltipCorpo: string;
}

const PALETA_CLARA: PaletaGrafico = {
  texto: '#475569',
  textoSuave: '#94a3b8',
  grade: 'rgba(226,232,240,0.7)',
  superficie: '#ffffff',
  borda: '#e2e8f0',
  tooltipTitulo: '#0f172a',
  tooltipCorpo: '#64748b',
};

const PALETA_ESCURA: PaletaGrafico = {
  texto: '#d4d4d8',
  textoSuave: '#a1a1aa',
  grade: 'rgba(63,63,70,0.6)',
  superficie: '#2a2830',
  borda: '#3f3f46',
  tooltipTitulo: '#fafafa',
  tooltipCorpo: '#a1a1aa',
};

/**
 * Estado global da "cor da aplicação".
 *
 * - `preferencia` é o que o usuário escolheu (persistido no localStorage,
 *   sem expiração: vale até o usuário trocar ou limpar os dados do navegador).
 * - O tema escuro é aplicado nas páginas públicas (landing, entrar e cadastro)
 *   e na área interna (MainLayout/AdminLayout). Demais telas (ex.: termos e
 *   privacidade) continuam claras.
 * - O script inline do index.html já aplica a classe antes do Angular subir,
 *   então o efeito não mexe nela até a primeira navegação terminar.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly router = inject(Router);
  private readonly preferencia = signal<TemaApp>(this.lerPreferencia());
  private readonly areasInternasAtivas = signal(0);
  private readonly paginasPublicasAtivas = signal(0);
  private readonly primeiraNavegacaoConcluida = signal(false);

  /** true quando o tema escuro está efetivamente aplicado. */
  readonly escuro = computed(
    () => (this.areasInternasAtivas() > 0 || this.paginasPublicasAtivas() > 0) && this.preferencia() === 'escuro',
  );

  /** Preferência do usuário, independente de a área interna estar ativa. */
  readonly tema = this.preferencia.asReadonly();

  readonly paletaGrafico = computed<PaletaGrafico>(() =>
    this.escuro() ? PALETA_ESCURA : PALETA_CLARA,
  );

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError),
        take(1),
      )
      .subscribe(() => this.primeiraNavegacaoConcluida.set(true));

    effect(() => {
      if (!this.primeiraNavegacaoConcluida()) return;
      document.documentElement.classList.toggle(CLASSE_ESCURO, this.escuro());
    });

    StorageService.sessaoAlterada$.subscribe(() => {
      this.preferencia.set(this.lerPreferencia());
    });
  }

  alternar(): void {
    this.definir(this.preferencia() === 'escuro' ? 'claro' : 'escuro');
  }

  definir(tema: TemaApp): void {
    this.preferencia.set(tema);
    try {
      localStorage.setItem(this.obterChaveStorage(), tema);
    } catch {
      /* storage indisponível (modo privado, etc.): mantém só em memória */
    }
  }

  /** Chamado pela LandingPage e pela AuthPage (entrar/cadastro) ao abrir. */
  ativarPaginaPublica(): void {
    this.paginasPublicasAtivas.update((n) => n + 1);
  }

  /** Chamado pela LandingPage e pela AuthPage ao fechar. */
  desativarPaginaPublica(): void {
    this.paginasPublicasAtivas.update((n) => Math.max(0, n - 1));
  }

  /** Chamado pelo MainLayout / AdminLayout ao entrar na área interna. */
  ativarAreaInterna(): void {
    this.areasInternasAtivas.update((n) => n + 1);
  }

  /** Chamado pelo MainLayout / AdminLayout ao sair da área interna. */
  desativarAreaInterna(): void {
    this.areasInternasAtivas.update((n) => Math.max(0, n - 1));
  }

  private obterChaveStorage(): string {
    const id = StorageService.getIdentificadorUsuario();
    return id ? `${CHAVE_STORAGE}:${id}` : CHAVE_STORAGE;
  }

  private lerPreferencia(): TemaApp {
    try {
      const id = StorageService.getIdentificadorUsuario();
      if (!id) {
        return localStorage.getItem(CHAVE_STORAGE) === 'escuro' ? 'escuro' : 'claro';
      }
      return localStorage.getItem(`${CHAVE_STORAGE}:${id}`) === 'escuro' ? 'escuro' : 'claro';
    } catch {
      return 'claro';
    }
  }
}
