import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AcessibilidadeComponent } from './acessibilidade.component';

describe('AcessibilidadeComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    localStorage.clear();
    document.documentElement.classList.remove('app-dark');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-a11y-font-size');
    document.documentElement.removeAttribute('data-a11y-paragraph-spacing');
    document.documentElement.removeAttribute('data-a11y-font-family');
    document.documentElement.removeAttribute('data-a11y-contrast');
    document.documentElement.removeAttribute('data-a11y-saturation');
  });

  it('aplica e persiste as preferências selecionadas', () => {
    const fixture = TestBed.createComponent(AcessibilidadeComponent);
    const componente = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();

    componente.querySelector<HTMLButtonElement>('[aria-label="Abrir opções de acessibilidade"]')!.click();
    fixture.detectChanges();
    const buttons = Array.from(componente.querySelectorAll<HTMLButtonElement>('button'));
    buttons.find((button) => button.textContent?.trim() === 'Grande')!.click();
    buttons.find((button) => button.textContent?.trim() === 'Tritanopia')!.click();
    buttons.find((button) => button.textContent?.trim() === 'Escuro')!.click();
    buttons.find((button) => button.textContent?.trim() === 'Fonte serifada')!.click();
    fixture.detectChanges();
    TestBed.flushEffects?.();

    expect(document.documentElement.dataset['a11yFontSize']).toBe('grande');
    expect(document.documentElement.dataset['a11yFontFamily']).toBe('serif');
    expect(document.documentElement.getAttribute('data-theme')).toContain('daltonismo-tritanopia');
    expect(JSON.parse(localStorage.getItem('npl-acessibilidade')!).perfilDaltonismo).toBe('tritanopia');
    expect(localStorage.getItem('npl-tema')).toBe('escuro');
    expect(componente.classList.contains('app-dark')).toBe(true);
  });
});
