import {
  Component,
  DestroyRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { MascoteLoginComponent } from '../../../auth/components/mascote-login/mascote-login.component';
import { GuiaCondutorService } from '../../service/guia-condutor.service';

interface SpotlightBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

@Component({
  selector: 'app-guia-condutor',
  standalone: true,
  imports: [MascoteLoginComponent],
  template: `
    @if (guia.ativo()) {
      <div
        class="fixed inset-0 z-[1200]"
        role="dialog"
        aria-modal="true"
        aria-label="Guia de boas-vindas com o Grafith">

        <!-- Overlay com recorte spotlight ou backdrop centralizado -->
        @if (spotlight(); as box) {
          <div class="fixed inset-0 bg-transparent"></div>
          <div
            class="fixed pointer-events-none rounded-2xl transition-all duration-300 ease-out ring-2 ring-[#EEC046] border-2 border-[#7843CD]"
            [style.top.px]="box.top"
            [style.left.px]="box.left"
            [style.width.px]="box.width"
            [style.height.px]="box.height"
            style="box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.65);">
          </div>
        } @else {
          <div class="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px] transition-opacity"></div>
        }

        <!-- Card flutuante com o Grafith -->
        <div
          class="fixed z-[1210] w-[min(410px,calc(100vw-24px))] bg-white rounded-3xl border border-purple-100 shadow-2xl p-4 sm:p-5 transition-all duration-300 ease-out"
          [style.top]="cardPos().top"
          [style.left]="cardPos().left"
          [style.transform]="cardPos().transform"
          (click)="$event.stopPropagation()">

          <!-- Seta indicadora apontando para o elemento em destaque -->
          @if (direcaoSeta(); as seta) {
            <div
              aria-hidden="true"
              class="hidden sm:flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#7843CD] text-white text-[10px] font-bold shadow-md absolute -translate-x-1/2 pointer-events-none animate-bounce whitespace-nowrap"
              [style.left]="cardPos().setaLeft"
              [class.-top-3]="seta === 'cima'"
              [class.-bottom-3]="seta === 'baixo'">
              <i class="pi text-[9px]" [class.pi-arrow-up]="seta === 'cima'" [class.pi-arrow-down]="seta === 'baixo'"></i>
              <span>Olhe aqui</span>
            </div>
          }

          <div class="flex items-start gap-3">
            <div class="shrink-0 -mt-1 flex items-center justify-center rounded-2xl bg-[#F3E8FF] border border-[#DDD0FB] p-1">
              <app-mascote-login
                [compact]="true"
                [eager]="!!guia.passoAtual().eager"
                [lookProgress]="lookProgress()"
                [lookYOverride]="lookY()"
                [estado]="guia.passoAtual().mascoteEstado" />
            </div>

            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2 mb-1">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF9E7] text-[#B45309] border border-[#F9DB70]">
                  Passo {{ guia.indiceAtual() + 1 }} de {{ guia.totalPassos }}
                </span>
                <button
                  type="button"
                  data-tour-skip
                  (click)="guia.pular()"
                  class="text-xs font-semibold text-slate-400 hover:text-slate-700 cursor-pointer bg-transparent border-0 p-1">
                  Pular
                </button>
              </div>

              <h3 class="text-base font-extrabold text-slate-900 m-0 leading-snug">
                @if (guia.indiceAtual() === 0 && guia.nomeUsuario()) {
                  Olá, {{ guia.nomeUsuario() }}! Eu sou o Grafith ✏️
                } @else {
                  {{ guia.passoAtual().titulo }}
                }
              </h3>

              <p class="text-xs sm:text-[13px] text-slate-600 mt-1.5 mb-0 leading-relaxed min-h-[3.25rem]">
                {{ textoDigitado() }}@if (digitando()) {<span class="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-[#7843CD] animate-pulse"></span>}
              </p>
            </div>
          </div>

          <!-- Ação rápida no último passo -->
          @if (guia.passoAtual().acaoRapidaTransacao) {
            <div class="mt-3 pt-2.5 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                (click)="guia.concluirEIrParaNovaTransacao()"
                class="w-full sm:w-auto px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FEF9E7] text-[#B45309] border border-[#F9DB70] hover:bg-[#FEF3C7] cursor-pointer flex items-center justify-center gap-1.5 transition-colors">
                <i class="pi pi-plus-circle text-xs"></i>
                <span>Registrar minha 1ª transação agora</span>
              </button>
            </div>
          }

          <!-- Indicadores e ações -->
          <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5" aria-label="Progresso do guia">
              @for (passo of guia.passos; track passo.id; let i = $index) {
                <button
                  type="button"
                  [attr.aria-label]="'Ir para passo ' + (i + 1)"
                  (click)="guia.irPara(i)"
                  class="h-2 rounded-full transition-all border-0 cursor-pointer p-0"
                  [class]="i === guia.indiceAtual() ? 'w-5 bg-[#7843CD]' : 'w-2 bg-slate-200 hover:bg-slate-300'">
                </button>
              }
            </div>

            <div class="flex items-center gap-2 shrink-0">
              @if (guia.indiceAtual() > 0) {
                <button
                  type="button"
                  (click)="guia.voltar()"
                  class="px-3 py-1.5 rounded-xl text-xs font-semibold btn-npl-secondary cursor-pointer">
                  Anterior
                </button>
              }
              <button
                type="button"
                (click)="guia.avancar()"
                class="px-4 py-1.5 rounded-xl text-xs font-bold btn-npl-primary cursor-pointer flex items-center gap-1.5">
                <span>{{ guia.ehUltimoPasso() ? 'Começar!' : 'Próximo' }}</span>
                <i class="pi text-[10px]" [class.pi-check]="guia.ehUltimoPasso()" [class.pi-arrow-right]="!guia.ehUltimoPasso()"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
})
export class GuiaCondutorComponent {
  readonly guia = inject(GuiaCondutorService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly mascoteRef = viewChild(MascoteLoginComponent);

  readonly spotlight = signal<SpotlightBox | null>(null);
  readonly textoDigitado = signal('');
  readonly digitando = signal(false);

  private reposicionarTimer: ReturnType<typeof setTimeout> | null = null;
  private digitacaoTimer: ReturnType<typeof setInterval> | null = null;
  private passoAcessibilidadeAtivo = false;
  private painelAcessibilidadeEstavaAberto = false;

  readonly lookProgress = computed(() => {
    const box = this.spotlight();
    const pos = this.cardPos();
    if (!box || typeof window === 'undefined') {
      return 0.5;
    }
    const grafithX = pos.transform === 'none'
      ? parseFloat(pos.left) + 56
      : window.innerWidth / 2 - 120;
    const targetX = box.left + box.width / 2;
    const normX = Math.max(-1, Math.min(1, (targetX - grafithX) / 220));
    return 0.5 + normX * 0.5;
  });

  readonly lookY = computed(() => {
    const box = this.spotlight();
    const pos = this.cardPos();
    if (!box || typeof window === 'undefined') {
      return 0.25;
    }
    const grafithY = pos.transform === 'none'
      ? parseFloat(pos.top) + 56
      : window.innerHeight / 2 - 60;
    const targetY = box.top + box.height / 2;
    return Math.max(-0.85, Math.min(0.85, (targetY - grafithY) / 180));
  });

  readonly cardPos = computed(() => {
    const box = this.spotlight();
    if (!box || typeof window === 'undefined') {
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', direcao: null as 'cima' | 'baixo' | null, setaLeft: '50%' };
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(410, vw - 24);
    const cardH = this.guia.passoAtual().acaoRapidaTransacao ? 295 : 245;
    const gap = 16;

    const targetCenterX = box.left + box.width / 2;
    let left = targetCenterX - cardW / 2;
    left = Math.max(12, Math.min(vw - cardW - 12, left));
    const setaLeftPx = Math.round(Math.max(54, Math.min(cardW - 54, targetCenterX - left)));

    if (box.top + box.height + gap + cardH <= vh - 12) {
      return {
        top: `${Math.round(box.top + box.height + gap)}px`,
        left: `${Math.round(left)}px`,
        transform: 'none',
        direcao: 'cima' as const,
        setaLeft: `${setaLeftPx}px`,
      };
    }

    if (box.top - gap - cardH >= 12) {
      return {
        top: `${Math.round(box.top - gap - cardH)}px`,
        left: `${Math.round(left)}px`,
        transform: 'none',
        direcao: 'baixo' as const,
        setaLeft: `${setaLeftPx}px`,
      };
    }

    if (vw >= 768 && box.left + box.width + gap + cardW <= vw - 12) {
      const sideTop = Math.max(16, Math.min(vh - cardH - 16, box.top));
      return {
        top: `${Math.round(sideTop)}px`,
        left: `${Math.round(box.left + box.width + gap)}px`,
        transform: 'none',
        direcao: null,
        setaLeft: '50%',
      };
    }

    if (vw >= 768 && box.left - gap - cardW >= 12) {
      const sideTop = Math.max(16, Math.min(vh - cardH - 16, box.top));
      return {
        top: `${Math.round(sideTop)}px`,
        left: `${Math.round(box.left - cardW - gap)}px`,
        transform: 'none',
        direcao: null,
        setaLeft: '50%',
      };
    }

    return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', direcao: null, setaLeft: '50%' };
  });

  readonly direcaoSeta = computed(() => this.cardPos().direcao);

  constructor() {
    effect(() => {
      const ativo = this.guia.ativo();
      const idx = this.guia.indiceAtual();
      const passo = this.guia.passoAtual();
      this.sincronizarPainelAcessibilidade(ativo && passo.id === 'acessibilidade');
      if (!ativo) {
        this.spotlight.set(null);
        this.pararDigitacao();
        return;
      }
      this.agendarReposicionamento(idx);
      this.iniciarDigitacao(passo.descricao);
      setTimeout(() => {
        this.mascoteRef()?.reagir(passo.gracinha ?? 'joy');
      }, 90);
    });

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        if (this.guia.ativo()) {
          this.agendarReposicionamento(this.guia.indiceAtual());
        }
      });

    this.destroyRef.onDestroy(() => {
      if (this.reposicionarTimer) clearTimeout(this.reposicionarTimer);
      this.pararDigitacao();
    });
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  aoRedimensionar(): void {
    if (this.guia.ativo()) {
      this.atualizarSpotlight();
    }
  }

  @HostListener('document:keydown.escape')
  aoPressionarEsc(): void {
    if (this.guia.ativo()) {
      this.guia.pular();
    }
  }

  private iniciarDigitacao(textoCompleto: string): void {
    this.pararDigitacao();
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      this.textoDigitado.set(textoCompleto);
      this.digitando.set(false);
      return;
    }

    let pos = 0;
    this.textoDigitado.set('');
    this.digitando.set(true);
    this.digitacaoTimer = setInterval(() => {
      pos += 2;
      if (pos >= textoCompleto.length) {
        this.textoDigitado.set(textoCompleto);
        this.pararDigitacao();
        return;
      }
      this.textoDigitado.set(textoCompleto.slice(0, pos));
    }, 14);
  }

  private pararDigitacao(): void {
    if (this.digitacaoTimer) {
      clearInterval(this.digitacaoTimer);
      this.digitacaoTimer = null;
    }
    this.digitando.set(false);
  }

  private agendarReposicionamento(_idx: number): void {
    if (this.reposicionarTimer) clearTimeout(this.reposicionarTimer);
    this.reposicionarTimer = setTimeout(() => this.atualizarSpotlight(), 140);
  }

  private atualizarSpotlight(): void {
    if (typeof document === 'undefined' || !this.guia.ativo()) {
      this.spotlight.set(null);
      return;
    }

    const targetKey = this.guia.passoAtual().target;
    if (!targetKey) {
      this.spotlight.set(null);
      return;
    }

    const visiveis = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${targetKey}"]`)).filter((el) => {
      const rect = el.getBoundingClientRect();
      return el.offsetParent !== null && rect.width > 0 && rect.height > 0;
    });

    if (!visiveis.length) {
      this.spotlight.set(null);
      return;
    }

    const retangulos = visiveis.map((el) => el.getBoundingClientRect());
    const left = Math.min(...retangulos.map((rect) => rect.left));
    const top = Math.min(...retangulos.map((rect) => rect.top));
    const right = Math.max(...retangulos.map((rect) => rect.right));
    const bottom = Math.max(...retangulos.map((rect) => rect.bottom));
    const pad = 6;
    this.spotlight.set({
      top: Math.max(4, top - pad),
      left: Math.max(4, left - pad),
      width: right - left + pad * 2,
      height: bottom - top + pad * 2,
    });
  }

  private sincronizarPainelAcessibilidade(ativo: boolean): void {
    if (ativo === this.passoAcessibilidadeAtivo || typeof document === 'undefined') return;

    const botao = document.querySelector<HTMLButtonElement>('[data-tour="acessibilidade"]');
    const aberto = botao?.getAttribute('aria-expanded') === 'true';
    if (ativo) {
      this.painelAcessibilidadeEstavaAberto = aberto;
      if (!aberto) botao?.click();
    } else if (!this.painelAcessibilidadeEstavaAberto && aberto) {
      botao?.click();
    }

    this.passoAcessibilidadeAtivo = ativo;
  }
}
