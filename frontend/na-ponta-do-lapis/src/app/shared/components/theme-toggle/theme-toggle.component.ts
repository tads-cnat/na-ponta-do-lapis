import { Component, inject } from '@angular/core';
import { ThemeService } from '../../../service/theme.service';

/** Botão sol/lua que alterna o tema e persiste a escolha (ver ThemeService). */
@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  template: `
    <button
      type="button"
      aria-label="Tema escuro"
      [attr.aria-pressed]="escuro()"
      [attr.title]="escuro() ? 'Mudar para tema claro' : 'Mudar para tema escuro'"
      (click)="alternar()"
      class="w-11 h-11 flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#383444] bg-white dark:bg-[#2a2733] text-slate-700 dark:text-[#e9d5ff] hover:text-[#7843CD] dark:hover:text-[#c4b5fd] hover:border-[#7843CD]/40 dark:hover:border-[#6d44b8] transition-colors cursor-pointer">
      <i class="pi text-base" [class.pi-sun]="!escuro()" [class.pi-moon]="escuro()" aria-hidden="true"></i>
    </button>
  `,
})
export class ThemeToggleComponent {
  private readonly themeService = inject(ThemeService);
  readonly escuro = this.themeService.escuro;

  alternar(): void {
    this.themeService.alternar();
  }
}
