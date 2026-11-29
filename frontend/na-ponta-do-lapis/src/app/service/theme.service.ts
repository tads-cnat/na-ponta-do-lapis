import { Injectable, computed, effect, signal } from '@angular/core';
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
 * - `preferencia` é o que o usuário escolheu (persistido no localStorage).
 * - O tema escuro só é aplicado enquanto a área interna (MainLayout) está
 *   ativa; landing, login e cadastro continuam claros.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly preferencia = signal<TemaApp>(this.lerPreferencia());
  private readonly areasInternasAtivas = signal(0);

  /** true quando o tema escuro está efetivamente aplicado. */
  readonly escuro = computed(() => this.areasInternasAtivas() > 0 && this.preferencia() === 'escuro');

  /** Preferência do usuário, independente de a área interna estar ativa. */
  readonly tema = this.preferencia.asReadonly();

  readonly paletaGrafico = computed<PaletaGrafico>(() =>
    this.escuro() ? PALETA_ESCURA : PALETA_CLARA,
  );

  constructor() {
    effect(() => {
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
