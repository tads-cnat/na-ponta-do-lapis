import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../auth/service/auth.service';
import { StorageService } from '../../auth/service/storage.service';
import { MascoteEstado, MascoteGracinha } from '../../auth/components/mascote-login/mascote-login.component';
import { SidebarService } from '../../service/sidebar-service.service';
import { CapacitorService } from './capacitor.service';
import { CelebracaoService } from './celebracao.service';

export interface PassoGuiaCondutor {
  id: string;
  titulo: string;
  descricao: string;
  rota: string;
  target?: string;
  mascoteEstado: MascoteEstado;
  gracinha?: MascoteGracinha;
  eager?: boolean;
  acaoRapidaTransacao?: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class GuiaCondutorService {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly sidebarService = inject(SidebarService);
  private readonly capacitorService = inject(CapacitorService);
  private readonly celebracaoService = inject(CelebracaoService);

  private static readonly DEMO_ONBOARDING_KEY = 'npl_demo_onboarding_concluido';
  private onboardingPersistido = false;
  private modoDemo = false;

  readonly passos: PassoGuiaCondutor[] = [
    {
      id: 'boas-vindas',
      titulo: 'Olá! Eu sou o Grafith ✏️',
      descricao:
        'Bem-vindo ao Na Ponta do Lápis! Vou fazer um tour rápido para te mostrar onde controlar suas contas, lançamentos, metas e família.',
      rota: '/app/dashboard',
      mascoteEstado: 'success',
      gracinha: 'joy',
      eager: true,
    },
    {
      id: 'dashboard',
      titulo: 'Dashboard — Visão Geral',
      descricao:
        'Aqui você acompanha seu saldo total, receitas, despesas do mês, gráficos por categoria e o resumo das suas metas.',
      rota: '/app/dashboard',
      target: 'menu-dashboard',
      mascoteEstado: 'checking',
      gracinha: 'wink',
    },
    {
      id: 'contas',
      titulo: 'Contas e Cartões',
      descricao:
        'Cadastre contas e cartões, faça transferências, pague faturas ou conecte bancos via Open Finance para importar saldos e extratos.',
      rota: '/app/contas',
      target: 'menu-conta',
      mascoteEstado: 'checking',
      gracinha: 'joy',
    },
    {
      id: 'transacoes',
      titulo: 'Movimentações, Assinaturas e IA',
      descricao:
        'Gerencie receitas, despesas, assinaturas recorrentes e parcelamentos, ou importe faturas em PDF com ajuda da Inteligência Artificial.',
      rota: '/app/transacoes',
      target: 'menu-transacao',
      mascoteEstado: 'checking',
      gracinha: 'wink',
    },
    {
      id: 'nova-transacao',
      titulo: 'Atalho: Nova Transação',
      descricao:
        'Sempre que quiser registrar um gasto ou recebimento na hora, use este botão de acesso rápido!',
      rota: '/app/transacoes',
      target: 'nova-transacao',
      mascoteEstado: 'checking',
      gracinha: 'dance',
      eager: true,
    },
    {
      id: 'metas',
      titulo: 'Metas Financeiras',
      descricao:
        'Crie objetivos com prazo e valor, faça aportes e receba conquistas conforme avança até bater sua meta.',
      rota: '/app/metas',
      target: 'menu-meta',
      mascoteEstado: 'checking',
      gracinha: 'joy',
      eager: true,
    },
    {
      id: 'acessibilidade',
      titulo: 'Acessibilidade',
      descricao:
        'O botão com ícone de olho fica no canto inferior direito. Use-o para abrir ou fechar o menu; deixei o painel aberto neste passo para você conhecer onde ele aparece.',
      rota: '/app/dashboard',
      target: 'acessibilidade',
      mascoteEstado: 'checking',
      gracinha: 'joy',
    },
    {
      id: 'perfil-familia',
      titulo: 'Perfil e Consultor Grafith IA',
      descricao:
        'No Perfil você configura ajustes, conquistas, Open Finance e sua chave de IA. Ao encerrar o tour, eu fico no canto inferior direito para analisar seus gastos, metas, parcelas e tirar dúvidas sobre o app!',
      rota: '/app/perfil',
      target: 'header-perfil',
      mascoteEstado: 'checking',
      gracinha: 'dance',
      acaoRapidaTransacao: true,
    },
  ];

  readonly ativo = signal(false);
  readonly indiceAtual = signal(0);
  readonly nomeUsuario = signal('');

  readonly passoAtual = computed(() => this.passos[this.indiceAtual()] ?? this.passos[0]);
  readonly totalPassos = this.passos.length;
  readonly ehUltimoPasso = computed(() => this.indiceAtual() >= this.passos.length - 1);

  constructor() {
    StorageService.sessaoAlterada$.subscribe(() => {
      this.ativo.set(false);
      this.indiceAtual.set(0);
      this.nomeUsuario.set('');
      this.onboardingPersistido = false;
      this.modoDemo = false;
    });
  }

  configurarModoDemo(ehDemo: boolean): boolean {
    this.modoDemo = ehDemo;
    if (!ehDemo) {
      return false;
    }
    try {
      return localStorage.getItem(GuiaCondutorService.DEMO_ONBOARDING_KEY) === '1';
    } catch {
      return false;
    }
  }

  marcarPersistido(jaConcluido: boolean): void {
    this.onboardingPersistido = jaConcluido;
  }

  iniciar(nome?: string | null): void {
    const primeiroNome = (nome ?? '').trim().split(/\s+/)[0] || '';
    if (primeiroNome) {
      this.nomeUsuario.set(primeiroNome);
    }
    this.indiceAtual.set(0);
    this.ativo.set(true);
    this.fecharMenuMobileSeAberto();
    void this.navegarParaPasso(0);
  }

  avancar(): void {
    if (this.ehUltimoPasso()) {
      this.concluir();
      return;
    }
    const proximo = this.indiceAtual() + 1;
    this.indiceAtual.set(proximo);
    this.capacitorService.vibrarImpactoLeve();
    void this.navegarParaPasso(proximo);
  }

  voltar(): void {
    if (this.indiceAtual() <= 0) return;
    const anterior = this.indiceAtual() - 1;
    this.indiceAtual.set(anterior);
    this.capacitorService.vibrarImpactoLeve();
    void this.navegarParaPasso(anterior);
  }

  irPara(indice: number): void {
    if (indice < 0 || indice >= this.passos.length) return;
    this.indiceAtual.set(indice);
    this.capacitorService.vibrarImpactoLeve();
    void this.navegarParaPasso(indice);
  }

  pular(): void {
    this.encerrar(false);
  }

  concluir(): void {
    this.encerrar(true);
    void this.router.navigateByUrl('/app/dashboard');
  }

  concluirEIrParaNovaTransacao(): void {
    this.encerrar(true);
    void this.router.navigate(['/app/transacoes'], { queryParams: { openDialog: 'escolha' } });
  }

  private encerrar(comSucesso: boolean): void {
    this.ativo.set(false);
    if (comSucesso) {
      this.capacitorService.vibrarSucesso();
      this.celebracaoService.dispararEfeitoConfetes();
    }
    if (!this.onboardingPersistido) {
      this.onboardingPersistido = true;
      if (this.modoDemo) {
        try {
          localStorage.setItem(GuiaCondutorService.DEMO_ONBOARDING_KEY, '1');
        } catch {}
        return;
      }
      this.authService.concluirOnboarding().subscribe({
        error: () => {
          this.onboardingPersistido = false;
        },
      });
    }
  }

  private async navegarParaPasso(indice: number): Promise<void> {
    this.fecharMenuMobileSeAberto();
    const passo = this.passos[indice];
    if (!passo) return;
    if (!this.router.url.startsWith(passo.rota)) {
      await this.router.navigateByUrl(passo.rota);
    }
  }

  private fecharMenuMobileSeAberto(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 769 && this.sidebarService.aberto()) {
      this.sidebarService.fecharSidebar();
    }
  }
}
