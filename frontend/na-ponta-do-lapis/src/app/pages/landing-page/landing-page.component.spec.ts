import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { LandingPageComponent } from './landing-page.component';
import { ThemeService } from '../../service/theme.service';

describe('LandingPageComponent', () => {
  let component: LandingPageComponent;
  let fixture: ComponentFixture<LandingPageComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LandingPageComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LandingPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('alterna para o tema escuro pelo botão sol/lua da navbar', async () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.escuro()).toBe(false);

    fixture.nativeElement.querySelector('button[aria-label="Tema escuro"]').click();
    await fixture.whenStable();

    expect(theme.escuro()).toBe(true);
    expect(localStorage.getItem('npl-tema')).toBe('escuro');
    expect(fixture.nativeElement.querySelector('button[aria-label="Tema escuro"] .pi-moon')).toBeTruthy();
  });

  it('desativa o tema da landing ao destruir o componente', () => {
    const theme = TestBed.inject(ThemeService);
    theme.definir('escuro');
    expect(theme.escuro()).toBe(true);

    fixture.destroy();
    expect(theme.escuro()).toBe(false);
  });
});
