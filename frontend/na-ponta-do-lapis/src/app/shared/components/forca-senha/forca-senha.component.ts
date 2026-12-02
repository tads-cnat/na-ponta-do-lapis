import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-forca-senha',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (valor.length > 0) {
      <div class="mt-1.5 rounded-xl bg-slate-50/90 dark:bg-[#2a2733] border border-slate-200/80 dark:border-[#383444] p-3 flex flex-col gap-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-1" aria-hidden="true">
            <span
              class="h-1.5 flex-1 rounded-full transition-colors"
              [class]="nivel >= 1 ? corBarra : 'bg-slate-200 dark:bg-[#383444]'"></span>
            <span
              class="h-1.5 flex-1 rounded-full transition-colors"
              [class]="nivel >= 2 ? corBarra : 'bg-slate-200 dark:bg-[#383444]'"></span>
            <span
              class="h-1.5 flex-1 rounded-full transition-colors"
              [class]="nivel >= 3 ? corBarra : 'bg-slate-200 dark:bg-[#383444]'"></span>
          </div>
          <span class="text-[11px] font-bold shrink-0" [class]="corTexto">
            Senha {{ rotulo }}
          </span>
        </div>

        <ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 m-0 p-0 list-none">
          <li class="flex items-center gap-1.5 text-[11px] leading-4" [class]="temTamanhoMinimo ? 'text-emerald-700 dark:text-[#6ee7b7] font-semibold' : 'text-slate-500 dark:text-[#a1a1aa]'">
            <i class="pi text-[11px]" [class]="temTamanhoMinimo ? 'pi-check-circle text-emerald-600 dark:text-emerald-400' : 'pi-circle text-slate-300 dark:text-zinc-600'"></i>
            <span>Mínimo de {{ minLength }} caracteres</span>
          </li>
          <li class="flex items-center gap-1.5 text-[11px] leading-4" [class]="temMaiusculaEMinuscula ? 'text-emerald-700 dark:text-[#6ee7b7] font-semibold' : 'text-slate-500 dark:text-[#a1a1aa]'">
            <i class="pi text-[11px]" [class]="temMaiusculaEMinuscula ? 'pi-check-circle text-emerald-600 dark:text-emerald-400' : 'pi-circle text-slate-300 dark:text-zinc-600'"></i>
            <span>Maiúscula e minúscula</span>
          </li>
          <li class="flex items-center gap-1.5 text-[11px] leading-4" [class]="temNumero ? 'text-emerald-700 dark:text-[#6ee7b7] font-semibold' : 'text-slate-500 dark:text-[#a1a1aa]'">
            <i class="pi text-[11px]" [class]="temNumero ? 'pi-check-circle text-emerald-600 dark:text-emerald-400' : 'pi-circle text-slate-300 dark:text-zinc-600'"></i>
            <span>Pelo menos 1 número</span>
          </li>
          <li class="flex items-center gap-1.5 text-[11px] leading-4" [class]="temSimbolo ? 'text-emerald-700 dark:text-[#6ee7b7] font-semibold' : 'text-slate-500 dark:text-[#a1a1aa]'">
            <i class="pi text-[11px]" [class]="temSimbolo ? 'pi-check-circle text-emerald-600 dark:text-emerald-400' : 'pi-circle text-slate-300 dark:text-zinc-600'"></i>
            <span>Caractere especial (!&#64;#$)</span>
          </li>
        </ul>
      </div>
    }
  `,
})
export class ForcaSenhaComponent {
  @Input() senha: string | null | undefined = '';
  @Input() minLength = 8;

  get valor(): string {
    return typeof this.senha === 'string' ? this.senha : '';
  }

  get temTamanhoMinimo(): boolean {
    return this.valor.length >= this.minLength;
  }

  get temMaiusculaEMinuscula(): boolean {
    return /[a-z]/.test(this.valor) && /[A-Z]/.test(this.valor);
  }

  get temNumero(): boolean {
    return /\d/.test(this.valor);
  }

  get temSimbolo(): boolean {
    return /[^a-zA-Z0-9]/.test(this.valor);
  }

  get pontuacao(): number {
    return (
      (this.temTamanhoMinimo ? 1 : 0) +
      (this.temMaiusculaEMinuscula ? 1 : 0) +
      (this.temNumero ? 1 : 0) +
      (this.temSimbolo ? 1 : 0)
    );
  }

  get nivel(): 1 | 2 | 3 {
    if (!this.temTamanhoMinimo || this.pontuacao <= 2) return 1;
    if (this.pontuacao === 3) return 2;
    return 3;
  }

  get rotulo(): string {
    if (this.nivel === 1) return 'fraca';
    if (this.nivel === 2) return 'média';
    return 'forte';
  }

  get corBarra(): string {
    if (this.nivel === 1) return 'bg-rose-500';
    if (this.nivel === 2) return 'bg-amber-400';
    return 'bg-emerald-500';
  }

  get corTexto(): string {
    if (this.nivel === 1) return 'text-rose-600 dark:text-rose-300';
    if (this.nivel === 2) return 'text-amber-600 dark:text-amber-300';
    return 'text-emerald-600 dark:text-emerald-400';
  }
}

