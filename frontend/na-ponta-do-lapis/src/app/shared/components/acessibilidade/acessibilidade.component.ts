import { Component, ElementRef, HostListener, ViewChild, effect, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-acessibilidade',
  standalone: true,
  host: {
    '[class.app-dark]': "tema() === 'escuro'",
  },
  templateUrl: './acessibilidade.component.html',
  styleUrl: './acessibilidade.component.css',
})
export class AcessibilidadeComponent {
  private readonly themeService = inject(ThemeService);
  @ViewChild('botaoAcessibilidade') private botaoAcessibilidade?: ElementRef<HTMLButtonElement>;
  readonly aberto = signal(false);
  readonly preferencias = signal<PreferenciasAcessibilidade>(lerPreferencias());
  readonly tema = this.themeService.tema;

  constructor() {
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
