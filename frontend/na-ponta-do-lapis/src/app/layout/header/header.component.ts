import { ChangeDetectorRef, Component, DestroyRef, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { PrimeNGModuleModule } from '../../shared/primeNg.module';
import { AuthService } from '../../auth/service/auth.service';
import { StorageService } from '../../auth/service/storage.service';
import { Usuario } from '../../model/IUsuario.models';
import { MessageService } from 'primeng/api';
import { SidebarService } from '../../service/sidebar-service.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { NotificacaoService } from '../../shared/service/notificacao.service';
import { ConviteService } from '../../shared/service/convite.service';
import { Notificacao } from '../../model/INotificacao.model';
import { MedalhaConquistaComponent } from '../../shared/components/medalha-conquista/medalha-conquista.component';
import { HttpErrorResponse } from '@angular/common/http';

export interface DetalheConviteModal {
  conviteId: number | null;
  notificacaoId: number;
  remetenteNome: string;
  familiaNome: string;
  fotoFamilia?: string;
  mensagemOriginal: string;
  dataCriacao: string;
  status: 'PENDENTE' | 'ACEITO' | 'RECUSADO';
  carregando: boolean;
  informativo: boolean;
}

@Component({
  selector: 'app-header',
  imports: [CommonModule, PrimeNGModuleModule, RouterLink, IconComponent, MedalhaConquistaComponent],
  templateUrl: './header.component.html',
  styleUrl: './header.component.css',
})
export class HeaderComponent implements OnInit {
  sidebarService: SidebarService = inject(SidebarService);
  public notificacaoService: NotificacaoService = inject(NotificacaoService);
  private conviteService: ConviteService = inject(ConviteService);
  private destroyRef = inject(DestroyRef);

  nomeUsuario: string | undefined = undefined;
  usuarioLogado: Usuario | null = null;

  notificacoes: Notificacao[] = [];
  totalNaoLidas: number = 0;
  respondendoConviteId: number | null = null;
  convitesRespondidos: { [conviteId: number]: 'ACEITO' | 'RECUSADO' } = {};
  statusPorNotificacaoId: { [notificacaoId: number]: 'ACEITO' | 'RECUSADO' } = {};

  modalDetalhesConviteAberto: boolean = false;
  conviteModal: DetalheConviteModal | null = null;

  constructor(
    private authService: AuthService,
    private router: Router,
    private messageService: MessageService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.carregarDadosUsuario();
    this.carregarRespostasArmazenadas();

    this.notificacaoService.notificacoes$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.notificacoes = lista.map((n) => {
          const convId = this.extrairConviteId(n.linkRedirecionamento);
          const status = this.obterStatusArmazenado(n.id, convId);
          if (status === 'ACEITO') {
            return {
              ...n,
              lida: true,
              mensagem: n.mensagem?.toLowerCase().includes('você aceitou') ? n.mensagem : 'Você aceitou o convite para a família.',
              linkRedirecionamento: n.linkRedirecionamento?.includes('status=') ? n.linkRedirecionamento : `${n.linkRedirecionamento}?status=ACEITO`,
            };
          } else if (status === 'RECUSADO') {
            return {
              ...n,
              lida: true,
              mensagem: n.mensagem?.toLowerCase().includes('você recusou') ? n.mensagem : 'Você recusou o convite para a família.',
              linkRedirecionamento: n.linkRedirecionamento?.includes('status=') ? n.linkRedirecionamento : `${n.linkRedirecionamento}?status=RECUSADO`,
            };
          }
          return n;
        });
        this.cdr.detectChanges();
      });

    this.notificacaoService.totalNaoLidas$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((total) => {
        this.totalNaoLidas = total;
        this.cdr.detectChanges();
      });

    this.notificacaoService.carregarNotificacoes();
  }

  public abrirNotificacoes(event: Event, popover: any): void {
    popover.toggle(event);
    this.notificacaoService.carregarNotificacoes();
  }

  public marcarComoLida(notificacao: Notificacao): void {
    if (!notificacao.lida) {
      this.notificacaoService.marcarComoLida(notificacao.id).subscribe();
    }
    const link = notificacao.linkRedirecionamento;
    // Links de convite (/convites/:id) não são rotas do front: o detalhe é exibido em modal
    if (link && !link.startsWith('/convites/')) {
      this.router.navigateByUrl(link);
    }
  }

  /** Notificação de convite: tipo FAMILIA_CONVITE ou link /convites/:id */
  public ehNotificacaoConvite(notificacao: Notificacao): boolean {
    return notificacao.tipo === 'FAMILIA_CONVITE' || this.extrairConviteId(notificacao.linkRedirecionamento) !== null;
  }

  public clicarNotificacao(event: Event, notificacao: Notificacao, popover: any): void {
    if (this.ehNotificacaoConvite(notificacao)) {
      this.abrirDetalhesConvite(event, notificacao, popover);
    } else {
      this.marcarComoLida(notificacao);
    }
  }

  public marcarTodasComoLidas(): void {
    this.notificacaoService.marcarTodasComoLidas().subscribe();
  }

  public excluirNotificacao(event: Event, id: number): void {
    event.stopPropagation();
    this.notificacaoService.excluirNotificacao(id).subscribe();
  }

  public obterIcone(tipo: string): string {
    switch (tipo) {
      case 'META_ATINGIDA':
        return 'pi-check-circle text-emerald-600';
      case 'META_ESTOURADA':
        return 'pi-exclamation-triangle text-rose-600';
      case 'META_ALERTA_50':
      case 'META_ALERTA_80':
        return 'pi-flag text-amber-600';
      case 'CONQUISTA_DESBLOQUEADA':
        return 'pi-trophy text-[#7843CD]';
      case 'FAMILIA_CONVITE':
        return 'pi-users text-blue-600';
      default:
        return 'pi-bell text-slate-600';
    }
  }

  public obterBgIcone(tipo: string): string {
    switch (tipo) {
      case 'META_ATINGIDA':
        return 'bg-emerald-50 border border-emerald-100/80';
      case 'META_ESTOURADA':
        return 'bg-rose-50 border border-rose-100/80';
      case 'META_ALERTA_50':
      case 'META_ALERTA_80':
        return 'bg-amber-50 border border-amber-100/80';
      case 'CONQUISTA_DESBLOQUEADA':
        return 'bg-[#7843CD]/10 border border-[#7843CD]/20';
      case 'FAMILIA_CONVITE':
        return 'bg-blue-50 border border-blue-100/80';
      default:
        return 'bg-slate-100 border border-slate-200/80';
    }
  }

  public extrairIdConquista(mensagem: string): string {
    const m = (mensagem || '').toLowerCase();
    if (m.includes('primeiro passo') || m.includes('primeira meta')) return 'PRIMEIRA_META';
    if (m.includes('cofrinho') || m.includes('primeiro aporte')) return 'PRIMEIRO_APORTE';
    if (m.includes('bronze')) return 'POUPADOR_BRONZE';
    if (m.includes('alvo') || m.includes('primeira meta')) return 'META_BATIDA_1';
    if (m.includes('mestre')) return 'MESTRE_DAS_METAS';
    if (m.includes('blindado')) return 'ORCAMENTO_BLINDADO';
    if (m.includes('dívida') || m.includes('divida')) return 'LIVRE_DE_DIVIDAS';
    if (m.includes('família') || m.includes('familia')) return 'FAMILIA_UNIDA';
    return 'PRIMEIRA_META';
  }

  public carregarDadosUsuario(): void {
    this.authService.meusDados().subscribe({
      next: (res: Usuario) => {
        this.usuarioLogado = res;
        this.nomeUsuario = this.usuarioLogado?.nome?.split(' ')[0];
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: 'Erro ao se conectar ao servidor.',
          life: 3000,
        });
      },
    });
  }

  private carregarRespostasArmazenadas(): void {
    const salvas = this.getRespostasArmazenadas();
    for (const [k, v] of Object.entries(salvas)) {
      if (k.startsWith('notif_')) {
        this.statusPorNotificacaoId[Number(k.replace('notif_', ''))] = v;
      } else if (k.startsWith('conv_')) {
        this.convitesRespondidos[Number(k.replace('conv_', ''))] = v;
      }
    }
  }

  private getRespostasArmazenadas(): { [id: string]: 'ACEITO' | 'RECUSADO' } {
    try {
      const data = sessionStorage.getItem('npl_convites_respondidos');
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  private salvarResposta(notificacaoId: number, conviteId: number | null, status: 'ACEITO' | 'RECUSADO'): void {
    this.statusPorNotificacaoId[notificacaoId] = status;
    if (conviteId) {
      this.convitesRespondidos[conviteId] = status;
    }
    try {
      const salvas = this.getRespostasArmazenadas();
      salvas[`notif_${notificacaoId}`] = status;
      if (conviteId) salvas[`conv_${conviteId}`] = status;
      sessionStorage.setItem('npl_convites_respondidos', JSON.stringify(salvas));
    } catch { }
  }

  private removerResposta(notificacaoId: number, conviteId: number | null): void {
    delete this.statusPorNotificacaoId[notificacaoId];
    if (conviteId) {
      delete this.convitesRespondidos[conviteId];
    }
    try {
      const salvas = this.getRespostasArmazenadas();
      delete salvas[`notif_${notificacaoId}`];
      if (conviteId) delete salvas[`conv_${conviteId}`];
      sessionStorage.setItem('npl_convites_respondidos', JSON.stringify(salvas));
    } catch { }
  }

  public obterStatusArmazenado(notificacaoId: number, conviteId: number | null): 'ACEITO' | 'RECUSADO' | null {
    if (this.statusPorNotificacaoId[notificacaoId]) {
      return this.statusPorNotificacaoId[notificacaoId];
    }
    if (conviteId && this.convitesRespondidos[conviteId]) {
      return this.convitesRespondidos[conviteId];
    }
    const salvas = this.getRespostasArmazenadas();
    if (salvas[`notif_${notificacaoId}`]) {
      return salvas[`notif_${notificacaoId}`];
    }
    if (conviteId && salvas[`conv_${conviteId}`]) {
      return salvas[`conv_${conviteId}`];
    }
    return null;
  }

  public extrairConviteId(link?: string): number | null {
    if (!link) return null;
    const match = link.match(/\/convites\/(\d+)/);
    return match ? Number(match[1]) : null;
  }

  public obterStatusConvite(notificacao: Notificacao): 'ACEITO' | 'RECUSADO' | 'PENDENTE' {
    const conviteId = this.extrairConviteId(notificacao.linkRedirecionamento);
    const salvo = this.obterStatusArmazenado(notificacao.id, conviteId);
    if (salvo) return salvo;

    const link = notificacao.linkRedirecionamento || '';
    if (link.includes('status=ACEITO') || notificacao.mensagem?.toLowerCase().includes('você aceitou')) {
      return 'ACEITO';
    }
    if (link.includes('status=RECUSADO') || notificacao.mensagem?.toLowerCase().includes('você recusou')) {
      return 'RECUSADO';
    }
    return 'PENDENTE';
  }

  public isConvitePendente(notificacao: Notificacao): boolean {
    return this.obterStatusConvite(notificacao) === 'PENDENTE';
  }

  public aceitarConvite(event: Event, notificacao: Notificacao): void {
    event.stopPropagation();
    const conviteId = this.extrairConviteId(notificacao.linkRedirecionamento);
    if (!conviteId || this.respondendoConviteId) return;

    this.respondendoConviteId = conviteId;
    this.salvarResposta(notificacao.id, conviteId, 'ACEITO');

    // Atualização imediata local (0ms de latência para os botões sumirem)
    this.notificacoes = this.notificacoes.map((n) => {
      if (n.id === notificacao.id) {
        return {
          ...n,
          lida: true,
          mensagem: 'Você aceitou o convite para a família.',
          linkRedirecionamento: `/convites/${conviteId}?status=ACEITO`,
        };
      }
      return n;
    });
    this.cdr.detectChanges();

    this.conviteService.responderConvite(conviteId, 'ACEITO').subscribe({
      next: () => {
        this.respondendoConviteId = null;
        this.messageService.add({
          severity: 'success',
          summary: 'Bem-vindo!',
          detail: 'Você agora faz parte da família!',
          life: 4000,
        });
        this.notificacaoService.marcarComoLida(notificacao.id).subscribe();
        this.carregarDadosUsuario();
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.respondendoConviteId = null;
        this.removerResposta(notificacao.id, conviteId);
        this.notificacaoService.carregarNotificacoes();
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: err.error?.message || 'Não foi possível aceitar o convite.',
          life: 4000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  public recusarConvite(event: Event, notificacao: Notificacao): void {
    event.stopPropagation();
    const conviteId = this.extrairConviteId(notificacao.linkRedirecionamento);
    if (!conviteId || this.respondendoConviteId) return;

    this.respondendoConviteId = conviteId;
    this.salvarResposta(notificacao.id, conviteId, 'RECUSADO');

    // Atualização imediata local (0ms de latência para os botões sumirem)
    this.notificacoes = this.notificacoes.map((n) => {
      if (n.id === notificacao.id) {
        return {
          ...n,
          lida: true,
          mensagem: 'Você recusou o convite para a família.',
          linkRedirecionamento: `/convites/${conviteId}?status=RECUSADO`,
        };
      }
      return n;
    });
    this.cdr.detectChanges();

    this.conviteService.responderConvite(conviteId, 'RECUSADO').subscribe({
      next: () => {
        this.respondendoConviteId = null;
        this.messageService.add({
          severity: 'info',
          summary: 'Convite recusado',
          detail: 'Você recusou o convite para a família.',
          life: 3000,
        });
        this.notificacaoService.marcarComoLida(notificacao.id).subscribe();
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.respondendoConviteId = null;
        this.removerResposta(notificacao.id, conviteId);
        this.notificacaoService.carregarNotificacoes();
        this.messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: err.error?.message || 'Não foi possível recusar o convite.',
          life: 4000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  public abrirDetalhesConvite(event: Event, notificacao: Notificacao, popover: any): void {
    event.stopPropagation();
    if (!this.ehNotificacaoConvite(notificacao)) {
      this.marcarComoLida(notificacao);
      return;
    }
    const conviteId = this.extrairConviteId(notificacao.linkRedirecionamento);

    const statusAtual = this.obterStatusConvite(notificacao);

    this.conviteModal = {
      conviteId,
      notificacaoId: notificacao.id,
      remetenteNome: '',
      familiaNome: '',
      mensagemOriginal: notificacao.mensagem,
      dataCriacao: notificacao.dataCriacao,
      status: statusAtual as 'PENDENTE' | 'ACEITO' | 'RECUSADO',
      carregando: conviteId !== null,
      informativo: conviteId === null,
    };
    this.modalDetalhesConviteAberto = true;
    if (popover) popover.hide();
    this.cdr.detectChanges();

    if (conviteId) {
      this.conviteService.buscarPorId(conviteId).subscribe({
        next: (convite) => {
          if (this.conviteModal) {
            this.conviteModal = {
              ...this.conviteModal,
              familiaNome: convite.familia?.nome || '',
              fotoFamilia: convite.familia?.foto || convite.familia?.fotoFamilia || undefined,
              remetenteNome: this.extrairRemetenteDoTexto(notificacao.mensagem) || convite.familia?.nome || '',
              status: convite.status ?? this.conviteModal.status,
              carregando: false,
            };
          }
          this.cdr.detectChanges();
        },
        error: () => {
          if (this.conviteModal) {
            this.conviteModal = {
              ...this.conviteModal,
              familiaNome: this.extrairFamiliaDoTexto(notificacao.mensagem),
              remetenteNome: this.extrairRemetenteDoTexto(notificacao.mensagem),
              informativo: true,
              carregando: false,
            };
          }
          this.cdr.detectChanges();
        },
      });
    }

    if (!notificacao.lida) {
      this.notificacaoService.marcarComoLida(notificacao.id).subscribe();
    }
  }

  private extrairRemetenteDoTexto(mensagem: string): string {
    const match = mensagem?.match(/^(.+?)\s+convidou/i);
    return match ? match[1] : '';
  }

  private extrairFamiliaDoTexto(mensagem: string): string {
    const match = mensagem?.match(/família\s+'([^']+)'/i);
    return match ? match[1] : '';
  }

  public fecharModalConvite(): void {
    this.modalDetalhesConviteAberto = false;
    this.conviteModal = null;
    this.cdr.detectChanges();
  }

  public aceitarConviteDoModal(): void {
    if (!this.conviteModal || this.respondendoConviteId) return;
    const notificacao = this.notificacoes.find((n) => n.id === this.conviteModal!.notificacaoId);
    if (notificacao) {
      const fakeEvent = new MouseEvent('click');
      this.conviteModal = { ...this.conviteModal, status: 'ACEITO' };
      this.cdr.detectChanges();
      this.aceitarConvite(fakeEvent, notificacao);
    }
    this.fecharModalConvite();
  }

  public recusarConviteDoModal(): void {
    if (!this.conviteModal || this.respondendoConviteId) return;
    const notificacao = this.notificacoes.find((n) => n.id === this.conviteModal!.notificacaoId);
    if (notificacao) {
      const fakeEvent = new MouseEvent('click');
      this.conviteModal = { ...this.conviteModal, status: 'RECUSADO' };
      this.cdr.detectChanges();
      this.recusarConvite(fakeEvent, notificacao);
    }
    this.fecharModalConvite();
  }

  logout(): void {
    StorageService.logout();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  usarFotoPadrao(event: any): void {
    event.target.src = 'user_anonimo.png';
  }
}
