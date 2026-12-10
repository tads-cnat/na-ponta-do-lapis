import { Component, DestroyRef, ElementRef, HostListener, Input, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';
import { TemaApp, ThemeService } from '../../../service/theme.service';

type TamanhoTexto = 'padrao' | 'grande' | 'muito-grande';
type EspacamentoParagrafos = 'padrao' | 'medio' | 'amplo';
type Saturacao = 'padrao' | 'baixa' | 'alta' | 'monocromatica';
type PerfilDaltonismo = 'nenhum' | 'protanopia' | 'deuteranopia' | 'tritanopia';

interface PreferenciasAcessibilidade {
  tamanhoTexto: TamanhoTexto;
  espacamentoParagrafos: EspacamentoParagrafos;
  fonteSerifada: boolean;
  altoContraste: boolean;
  saturacao: Saturacao;
  perfilDaltonismo: PerfilDaltonismo;
}

const CHAVE_PREFERENCIAS = 'npl-acessibilidade';
const PREFERENCIAS_PADRAO: PreferenciasAcessibilidade = {
  tamanhoTexto: 'padrao',
  espacamentoParagrafos: 'padrao',
  fonteSerifada: false,
  altoContraste: false,
  saturacao: 'padrao',
  perfilDaltonismo: 'nenhum',
};

function ehOpcao<T extends string>(valor: unknown, opcoes: readonly T[]): valor is T {
  return typeof valor === 'string' && opcoes.includes(valor as T);
}

function lerPreferencias(): PreferenciasAcessibilidade {
  try {
    const salvo: unknown = JSON.parse(localStorage.getItem(CHAVE_PREFERENCIAS) ?? 'null');
    if (!salvo || typeof salvo !== 'object') return { ...PREFERENCIAS_PADRAO };

    const dados = salvo as Record<string, unknown>;
    return {
      tamanhoTexto: ehOpcao(dados['tamanhoTexto'], ['padrao', 'grande', 'muito-grande'])
        ? dados['tamanhoTexto']
        : PREFERENCIAS_PADRAO.tamanhoTexto,
      espacamentoParagrafos: ehOpcao(dados['espacamentoParagrafos'], ['padrao', 'medio', 'amplo'])
        ? dados['espacamentoParagrafos']
        : PREFERENCIAS_PADRAO.espacamentoParagrafos,
      fonteSerifada: dados['fonteSerifada'] === true,
      altoContraste: dados['altoContraste'] === true,
      saturacao: ehOpcao(dados['saturacao'], ['padrao', 'baixa', 'alta', 'monocromatica'])
        ? dados['saturacao']
        : PREFERENCIAS_PADRAO.saturacao,
      perfilDaltonismo: ehOpcao(dados['perfilDaltonismo'], ['nenhum', 'protanopia', 'deuteranopia', 'tritanopia'])
        ? dados['perfilDaltonismo']
        : PREFERENCIAS_PADRAO.perfilDaltonismo,
    };
  } catch {
    return { ...PREFERENCIAS_PADRAO };
  }
}

const preferenciasCompartilhadas = signal<PreferenciasAcessibilidade>(lerPreferencias());

@Component({
  selector: 'app-acessibilidade',
  standalone: true,
  host: {
    '[class.app-dark]': "tema() === 'escuro'",
    '[class.a11y-mode-header]': "modo === 'header'",
    '[class.a11y-mode-floating]': "modo === 'flutuante'",
  },
  templateUrl: './acessibilidade.component.html',
  styleUrl: './acessibilidade.component.css',
})
export class AcessibilidadeComponent {
  @Input() modo: 'flutuante' | 'header' = 'flutuante';
  private readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  @ViewChild('botaoAcessibilidade') private botaoAcessibilidade?: ElementRef<HTMLButtonElement>;
  readonly aberto = signal(false);
  readonly preferencias = preferenciasCompartilhadas;
  readonly tema = this.themeService.tema;
  readonly rotaAtual = signal<string>(this.router.url || '');

  readonly possuiAjusteAtivo = computed(() => {
    const p = this.preferencias();
    return (
      p.tamanhoTexto !== 'padrao' ||
      p.espacamentoParagrafos !== 'padrao' ||
      p.fonteSerifada ||
      p.altoContraste ||
      p.saturacao !== 'padrao' ||
      p.perfilDaltonismo !== 'nenhum'
    );
  });

  readonly exibirGatilho = computed(() => {
    if (this.modo === 'header') return true;
    const url = (this.rotaAtual() || '').split('?')[0];
    return !url.startsWith('/app');
  });

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((e) => {
        this.rotaAtual.set(e.urlAfterRedirects || e.url || '');
        if (this.aberto()) {
          this.aberto.set(false);
        }
      });

    effect(() => {
      const preferencias = this.preferencias();
      if (typeof document === 'undefined') return;

      const raiz = document.documentElement;
      raiz.dataset['a11yFontSize'] = preferencias.tamanhoTexto;
      raiz.dataset['a11yParagraphSpacing'] = preferencias.espacamentoParagrafos;
      raiz.dataset['a11yFontFamily'] = preferencias.fonteSerifada ? 'serif' : 'sans-serif';
      raiz.dataset['a11yContrast'] = preferencias.altoContraste ? 'high' : 'normal';
      raiz.dataset['a11ySaturation'] = preferencias.saturacao;

      const temas = (raiz.getAttribute('data-theme') ?? '')
        .split(/\s+/)
        .filter((tema) => tema && !tema.startsWith('daltonismo-'));
      if (preferencias.perfilDaltonismo !== 'nenhum') {
        temas.push(`daltonismo-${preferencias.perfilDaltonismo}`);
      }
      if (temas.length) raiz.setAttribute('data-theme', temas.join(' '));
      else raiz.removeAttribute('data-theme');

      try {
        localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(preferencias));
      } catch {
        // Preferências continuam ativas nesta sessão quando o armazenamento não está disponível.
      }
    });
  }

  @HostListener('document:keydown.escape')
  fecharComEscape(): void {
    this.fecharPainel();
  }

  @HostListener('document:click', ['$event'])
  fecharAoClicarFora(event: MouseEvent): void {
    if (!this.aberto()) return;
    const alvo = event.target as Node | null;
    if (alvo && !this.hostRef.nativeElement.contains(alvo)) {
      this.aberto.set(false);
    }
  }

  alternarPainel(): void {
    if (this.aberto()) {
      this.fecharPainel();
      return;
    }
    this.aberto.set(true);
  }

  definirTamanhoTexto(tamanhoTexto: TamanhoTexto): void {
    this.atualizar({ tamanhoTexto });
  }

  definirEspacamento(espacamentoParagrafos: EspacamentoParagrafos): void {
    this.atualizar({ espacamentoParagrafos });
  }

  definirSaturacao(saturacao: Saturacao): void {
    this.atualizar({ saturacao });
  }

  definirPerfilDaltonismo(perfilDaltonismo: PerfilDaltonismo): void {
    this.atualizar({ perfilDaltonismo });
  }

  alternarFonte(): void {
    this.atualizar({ fonteSerifada: !this.preferencias().fonteSerifada });
  }

  alternarContraste(): void {
    this.atualizar({ altoContraste: !this.preferencias().altoContraste });
  }

  definirTema(tema: TemaApp): void {
    this.themeService.definir(tema);
  }

  restaurarPadrao(): void {
    this.preferencias.set({ ...PREFERENCIAS_PADRAO });
  }

  private atualizar(alteracao: Partial<PreferenciasAcessibilidade>): void {
    this.preferencias.update((preferencias) => ({ ...preferencias, ...alteracao }));
  }

  private fecharPainel(): void {
    this.aberto.set(false);
    this.botaoAcessibilidade?.nativeElement.focus();
  }
}
