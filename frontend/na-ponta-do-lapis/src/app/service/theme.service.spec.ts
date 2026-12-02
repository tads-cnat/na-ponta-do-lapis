import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('app-dark');
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  it('não aplica o tema escuro fora das páginas públicas e da área interna', () => {
    service.definir('escuro');
    expect(service.escuro()).toBe(false);
  });

  it('aplica o tema escuro na landing e persiste a preferência no localStorage', () => {
    service.ativarPaginaPublica();
    service.alternar();

    expect(service.escuro()).toBe(true);
    expect(localStorage.getItem('npl-tema')).toBe('escuro');
  });

  it('lembra a preferência numa nova visita (novo service lê o localStorage)', () => {
    localStorage.setItem('npl-tema', 'escuro');
    TestBed.resetTestingModule();
    const novo = TestBed.inject(ThemeService);

    expect(novo.tema()).toBe('escuro');
  });

  it('volta ao claro ao sair da landing', () => {
    service.definir('escuro');
    service.ativarPaginaPublica();
    expect(service.escuro()).toBe(true);

    service.desativarPaginaPublica();
    expect(service.escuro()).toBe(false);
  });

  it('alterna a classe app-dark no <html> depois da primeira navegação', async () => {
    service.definir('escuro');
    service.ativarPaginaPublica();
    await TestBed.inject(Router).navigateByUrl('/');
    TestBed.flushEffects?.();

    expect(document.documentElement.classList.contains('app-dark')).toBe(true);
  });
});
