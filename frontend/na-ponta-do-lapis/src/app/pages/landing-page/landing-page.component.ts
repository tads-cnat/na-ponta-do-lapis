import { Component, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from './components/navbar/navbar.component';
import { HeroSectionComponent } from './components/hero-section/hero-section.component';
import { ThemeService } from '../../service/theme.service';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [
    CommonModule,
    NavbarComponent,
    HeroSectionComponent
  ],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.css',
})
export class LandingPageComponent implements OnDestroy {
  private readonly themeService = inject(ThemeService);

  constructor() {
    // No construtor (e não no ngOnInit) para o tema valer antes do primeiro paint.
    this.themeService.ativarPaginaPublica();
  }

  ngOnDestroy(): void {
    this.themeService.desativarPaginaPublica();
  }
}