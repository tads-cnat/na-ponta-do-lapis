import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface AvatarLightboxBadge {
  label: string;
  icon?: string;
  tone?: 'purple' | 'gold' | 'neutral' | 'emerald' | 'rose';
}

export interface AvatarLightboxStat {
  label: string;
  value: string;
  tone?: 'default' | 'expense' | 'income' | 'purple';
}

export interface AvatarLightboxData {
  imagemUrl?: string | null;
  fallbackIcon?: string;
  formato: 'circle' | 'squircle';
  titulo: string;
  subtitulo?: string;
  descricao?: string;
  badges?: AvatarLightboxBadge[];
  stats?: AvatarLightboxStat[];
  acaoPrimaria?: {
    label: string;
    icon?: string;
  };
}

@Component({
  selector: 'app-avatar-lightbox',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (aberto && dados) {
      <div
        class="fixed inset-0 z-[9999] flex items-center justify-center px-4 bg-slate-950/70 backdrop-blur-sm npl-lightbox-backdrop"
        style="padding-top: max(1rem, var(--npl-safe-top, 0px)); padding-bottom: max(1rem, var(--npl-safe-bottom, 0px));"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="dados.titulo"
        (click)="aoClicarBackdrop($event)">

        <div
          class="relative w-full max-w-[380px] max-h-[calc(100dvh-2rem-var(--npl-safe-top,0px)-var(--npl-safe-bottom,0px))] overflow-y-auto rounded-3xl bg-white dark:bg-[#1e1c26] border border-slate-200/80 dark:border-[#343044] shadow-2xl npl-lightbox-card"
          (click)="$event.stopPropagation()">

          <!-- Faixa superior decorativa -->
          <div class="h-24 w-full bg-gradient-to-r from-[#6214CC]/20 via-[#f9db70]/30 to-[#6214CC]/20 dark:from-[#7843CD]/30 dark:via-[#EEC046]/15 dark:to-[#7843CD]/30 border-b border-slate-100/70 dark:border-[#343044]/70 relative">
            <button
              type="button"
              (click)="fechar.emit()"
              aria-label="Fechar visualização"
              title="Fechar (Esc)"
              class="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 dark:bg-[#2a2735]/90 hover:bg-white dark:hover:bg-[#343044] text-slate-600 dark:text-slate-200 shadow-sm border border-slate-200/70 dark:border-[#3f3b52] flex items-center justify-center cursor-pointer transition-colors">
              <i class="pi pi-times text-xs" aria-hidden="true"></i>
            </button>
          </div>

          <!-- Conteúdo centralizado -->
          <div class="px-6 pb-6 pt-0 -mt-16 flex flex-col items-center text-center relative z-10">
            <!-- Imagem ampliada -->
            <div
              class="w-52 h-52 sm:w-56 sm:h-56 overflow-hidden shadow-xl flex items-center justify-center shrink-0 mb-4 transition-transform"
              [ngClass]="dados.formato === 'circle'
                ? 'rounded-full border-4 border-[#f9db70] ring-4 ring-white dark:ring-[#1e1c26] bg-[#F3E8FF] dark:bg-[#2a2438]'
                : 'rounded-3xl border-4 border-purple-200 dark:border-[#6d44b8] ring-4 ring-white dark:ring-[#1e1c26] bg-[#F3E8FF] dark:bg-[#2a2438]'">
              @if (dados.imagemUrl && !imagemFalhou) {
                <img
                  [src]="dados.imagemUrl"
                  [alt]="dados.titulo"
                  referrerpolicy="no-referrer"
                  (error)="imagemFalhou = true"
                  class="w-full h-full object-cover select-none" />
              } @else {
                <i
                  [class]="'pi ' + (dados.fallbackIcon || (dados.formato === 'squircle' ? 'pi-users' : 'pi-user')) + ' text-5xl text-[#7843CD] dark:text-[#c4b5fd]'"
                  aria-hidden="true"></i>
              }
            </div>

            <!-- Título e subtítulo -->
            <h3 class="text-lg font-extrabold text-slate-900 dark:text-zinc-100 tracking-tight m-0 leading-snug max-w-full truncate">
              {{ dados.titulo }}
            </h3>

            @if (dados.subtitulo) {
              <p class="text-xs font-semibold text-amber-600 dark:text-[#f9db70] mt-1 mb-0 max-w-full truncate">
                {{ dados.subtitulo }}
              </p>
            }

            @if (dados.descricao) {
              <p class="text-xs text-slate-500 dark:text-zinc-400 mt-1 mb-0 max-w-full truncate">
                {{ dados.descricao }}
              </p>
            }

            <!-- Badges -->
            @if (dados.badges && dados.badges.length > 0) {
              <div class="flex flex-wrap items-center justify-center gap-1.5 mt-3">
                @for (b of dados.badges; track b.label) {
                  <span
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                    [ngClass]="{
                      'bg-[#6214CC]/10 text-[#6214CC] border-[#6214CC]/20 dark:bg-[#7843CD]/20 dark:text-[#d8b4fe] dark:border-[#7843CD]/40': !b.tone || b.tone === 'purple',
                      'bg-[#FEF9E7] text-[#B45309] border-[#F9DB70] dark:bg-[#EEC046]/15 dark:text-[#f9db70] dark:border-[#EEC046]/35': b.tone === 'gold',
                      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700': b.tone === 'neutral',
                      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800': b.tone === 'emerald',
                      'bg-[#FDF4F4] text-[#C24E4E] border-[#F5D5D5] dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800': b.tone === 'rose'
                    }">
                    @if (b.icon) {
                      <i [class]="'pi ' + b.icon + ' text-[10px]'" aria-hidden="true"></i>
                    }
                    <span>{{ b.label }}</span>
                  </span>
                }
              </div>
            }

            <!-- Estatísticas rápidas (opcional) -->
            @if (dados.stats && dados.stats.length > 0) {
              <div
                class="w-full grid gap-2 mt-4 pt-4 border-t border-slate-100 dark:border-[#343044]"
                [ngClass]="dados.stats.length === 1 ? 'grid-cols-1' : 'grid-cols-2'">
                @for (s of dados.stats; track s.label) {
                  <div class="rounded-xl bg-slate-50 dark:bg-[#272432] border border-slate-100 dark:border-[#343044] px-3 py-2 flex flex-col items-center">
                    <span class="text-[11px] font-medium text-slate-500 dark:text-zinc-400">{{ s.label }}</span>
                    <span
                      class="text-sm font-bold mt-0.5"
                      [ngClass]="{
                        'text-slate-800 dark:text-zinc-100': !s.tone || s.tone === 'default',
                        'text-[#C24E4E] dark:text-rose-300': s.tone === 'expense',
                        'text-emerald-600 dark:text-emerald-300': s.tone === 'income',
                        'text-[#7843CD] dark:text-[#c4b5fd]': s.tone === 'purple'
                      }">
                      {{ s.value }}
                    </span>
                  </div>
                }
              </div>
            }

            <!-- Ações -->
            <div class="w-full flex items-center gap-2 mt-5">
              @if (dados.acaoPrimaria) {
                <button
                  type="button"
                  (click)="acaoPrimariaClick.emit()"
                  class="btn-npl-primary flex-1 h-10 px-4 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer border-0">
                  @if (dados.acaoPrimaria.icon) {
                    <i [class]="'pi ' + dados.acaoPrimaria.icon + ' text-xs'" aria-hidden="true"></i>
                  }
                  <span>{{ dados.acaoPrimaria.label }}</span>
                </button>
              }
              <button
                type="button"
                (click)="fechar.emit()"
                [ngClass]="dados.acaoPrimaria ? 'px-4' : 'w-full'"
                class="h-10 rounded-xl border border-slate-200 dark:border-[#3f3b52] bg-white dark:bg-[#272432] hover:bg-slate-50 dark:hover:bg-[#312d40] text-slate-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold cursor-pointer transition-colors">
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .npl-lightbox-backdrop {
      animation: nplLightboxFade 180ms ease-out forwards;
    }
    .npl-lightbox-card {
      animation: nplLightboxScale 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes nplLightboxFade {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes nplLightboxScale {
      from { opacity: 0; transform: scale(0.92) translateY(8px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
  `]
})
export class AvatarLightboxComponent {
  private _dados: AvatarLightboxData | null = null;
  public imagemFalhou = false;

  @Input() aberto = false;

  @Input()
  set dados(valor: AvatarLightboxData | null) {
    this._dados = valor;
    this.imagemFalhou = false;
  }

  get dados(): AvatarLightboxData | null {
    return this._dados;
  }

  @Output() fechar = new EventEmitter<void>();
  @Output() acaoPrimariaClick = new EventEmitter<void>();

  @HostListener('document:keydown.escape')
  aoPressionarEsc(): void {
    if (this.aberto) {
      this.fechar.emit();
    }
  }

  aoClicarBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.fechar.emit();
    }
  }
}
