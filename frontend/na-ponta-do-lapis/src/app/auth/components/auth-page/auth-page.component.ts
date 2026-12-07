import { Component, DestroyRef, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { LoginComponent } from '../login/login.component';
import { SignupComponent } from '../signup/signup.component';
import { ThemeService } from '../../../service/theme.service';

@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [LoginComponent, SignupComponent],
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.css',
})
export class AuthPageComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly isSignup = signal(this.resolverModo() === 'signup');
  readonly isRecovery = signal(this.resolverModo() === 'recovery');

  constructor() {
    // No construtor (e não no ngOnInit) para o tema valer antes do primeiro paint.
    this.themeService.ativarPaginaPublica();
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.isSignup.set(this.resolverModo() === 'signup');
        this.isRecovery.set(this.resolverModo() === 'recovery');
      });
  }

  ngOnDestroy(): void {
    this.themeService.desativarPaginaPublica();
  }

  private resolverModo(): 'login' | 'signup' | 'recovery' {
    const url = this.router.url.split('?')[0];
    if (url.startsWith('/signup')) return 'signup';
    if (url.startsWith('/recuperar-senha') || url.startsWith('/redefinir-senha') || url.startsWith('/confirmar-email')) return 'recovery';
    return 'login';
  }
}

