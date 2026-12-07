import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../../service/theme.service';
import { ThemeToggleComponent } from '../../../../shared/components/theme-toggle/theme-toggle.component';

type SecaoLanding = 'inicio' | 'por-que-nos' | 'o-que-fazemos' | 'contato';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, ThemeToggleComponent],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css',
})
export class NavbarComponent {
  private readonly themeService = inject(ThemeService);
  readonly escuro = this.themeService.escuro;
  readonly activeSection = signal<SecaoLanding>('inicio');
  readonly menuMobileAberto = signal(false);

  alternarTema(): void {
    this.themeService.alternar();
  }

  alternarMenuMobile(): void {
    this.menuMobileAberto.update((aberto) => !aberto);
  }

  navegarPara(event: Event, secao: SecaoLanding): void {
    event.preventDefault();
    this.activeSection.set(secao);
    this.menuMobileAberto.set(false);

    if (secao === 'inicio') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    document.getElementById(secao)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    const scrollY = window.scrollY;
    if (scrollY < 260) {
      this.activeSection.set('inicio');
      return;
    }

    const contato = document.getElementById('contato');
    const chegouNoFim = window.innerHeight + scrollY >= document.documentElement.scrollHeight - 40;
    if (contato && (scrollY >= contato.offsetTop - 200 || chegouNoFim)) {
      this.activeSection.set('contato');
      return;
    }

    const oQueFazemos = document.getElementById('o-que-fazemos');
    if (oQueFazemos && scrollY >= oQueFazemos.offsetTop - 160) {
      this.activeSection.set('o-que-fazemos');
      return;
    }

    const porQueNos = document.getElementById('por-que-nos');
    if (porQueNos && scrollY >= porQueNos.offsetTop - 160) {
      this.activeSection.set('por-que-nos');
    }
  }
}
