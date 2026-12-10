import { Component, ChangeDetectorRef, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Button } from "primeng/button";
import { FormsModule } from "@angular/forms";
import { InputText } from "primeng/inputtext";
import { FamiliaService, SugestaoUsuarioConvite } from './service/familia.service';
import { AuthService } from '../../auth/service/auth.service';
import { ConviteService } from '../../shared/service/convite.service';
import { ConviteResponse, StatusConvite } from '../../model/IConvite.model';
import { inject } from '@angular/core';
import { StorageService } from '../../auth/service/storage.service';
import { Router } from '@angular/router';
import { Subject, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { PrimeNGModuleModule } from '../../shared/primeNg.module';
import { ITransacoes } from '../../model/ITransacoes.model';
import { HttpErrorResponse } from '@angular/common/http';
import { TransacoesService } from '../transacoes/service/transacoes.service';
import { MessageService } from 'primeng/api';
import { ContaFinanceiraService } from '../contas/service/contas.service';
import { IContas } from '../../model/IContas.models';
import { Usuario } from '@models/IUsuario.models';
import { AppMoedaPipe } from '../../shared/pipes/app-moeda.pipe';
import { ExportarRelatorioModalComponent } from '../dashboard/components/exportar-relatorio/exportar-relatorio-modal.component';
import {
  AvatarLightboxBadge,
  AvatarLightboxComponent,
  AvatarLightboxData
} from '../../shared/components/avatar-lightbox/avatar-lightbox.component';

export type PeriodoRapidoRanking = 'TODOS' | 'MES_ATUAL' | 'MES_ANTERIOR' | 'ULTIMOS_30' | 'ANO_ATUAL';

export interface ItemRankingGastos {
  posicao: number;
  username: string;
  nome?: string;
  fotoPerfil?: string;
  totalGasto: number;
  percentual: number;
}

@Component({
  selector: 'app-familia',
  imports: [Button, FormsModule, InputText, PrimeNGModuleModule, CommonModule, AppMoedaPipe, ExportarRelatorioModalComponent, AvatarLightboxComponent],
  templateUrl: './familia.component.html',
  styleUrl: './familia.component.css',
})
export class FamiliaComponent {
  messageService = inject(MessageService);
  transacoesService = inject(TransacoesService);
  contaService = inject(ContaFinanceiraService);
  cdr = inject(ChangeDetectorRef);
  router = inject(Router);
  familiaService = inject(FamiliaService);
  authService = inject(AuthService);
  conviteService = inject(ConviteService);
  private destroyRef = inject(DestroyRef);

  private buscaCriacao$ = new Subject<string>();
  private buscaModal$ = new Subject<string>();

  saldoTotal: number = 0;
  saldoInicial: number = 0;
  gastosDoMes: number = 0;
  gastosMesAnterior: number = 0;
  receitasDoMes: number = 0;
  variacaoGastos: number | null = null;
  variacaoSaldoInicial: number | null = null;
  totalGastosFamilia: number = 0;
  rankingGastos: ItemRankingGastos[] = [];
  /** Mesmos atalhos de período da tela de Transações. */
  filtroPeriodoRanking: PeriodoRapidoRanking = 'TODOS';
  readonly opcoesPeriodoRanking: { valor: PeriodoRapidoRanking; label: string }[] = [
    { valor: 'MES_ATUAL', label: 'Este mês' },
    { valor: 'MES_ANTERIOR', label: 'Mês anterior' },
    { valor: 'ULTIMOS_30', label: 'Últimos 30 dias' },
    { valor: 'ANO_ATUAL', label: 'Ano atual' },
    { valor: 'TODOS', label: 'Todo o histórico' },
  ];
  todasTransacoes: any[] = [];

  readonly mesesNomes = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  get mesAtualNome(): string {
    return this.mesesNomes[new Date().getMonth()];
  }

  get ehContaDemo(): boolean {
    return (this.meuEmail || '').trim().toLowerCase() === 'demo@napontadolapis.app';
  }

  private formatarMoedaBrl(valor: number): string {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
  }

  abrirPreviewFamilia(): void {
    const badges: AvatarLightboxBadge[] = [];
    if (this.ehContaDemo) {
      badges.push({ label: 'Família Demonstração', icon: 'pi-info-circle', tone: 'purple' });
    } else if (this.ehAdminFamilia) {
      badges.push({ label: 'Você é Admin', icon: 'pi-shield', tone: 'gold' });
    }

    this.lightboxDados = {
      imagemUrl: this.foto || null,
      fallbackIcon: 'pi-users',
      formato: 'squircle',
      titulo: this.nomeFamilia || 'Sua família',
      subtitulo: 'Orçamento compartilhado',
      badges,
      stats: [
        {
          label: this.membros.length === 1 ? 'Membro' : 'Membros',
          value: String(this.membros.length),
          tone: 'purple'
        },
        {
          label: this.contas.length === 1 ? 'Conta familiar' : 'Contas familiares',
          value: String(this.contas.length),
          tone: 'default'
        }
      ],
      acaoPrimaria: this.ehAdminFamilia && !this.ehContaDemo
        ? { label: 'Editar família', icon: 'pi-pencil' }
        : undefined
    };
    this.lightboxAcao = this.ehAdminFamilia && !this.ehContaDemo
      ? () => this.abrirModalEditarFamilia()
      : null;
    this.lightboxAberto = true;
  }

  abrirPreviewMembro(membro: Usuario): void {
    const badges: AvatarLightboxBadge[] = [
      membro.adminFamilia
        ? { label: 'Admin', icon: 'pi-shield', tone: 'gold' }
        : { label: 'Membro', icon: 'pi-user', tone: 'neutral' }
    ];
    if (this.ehUsuarioLogado(membro)) {
      badges.push({ label: 'Você', icon: 'pi-check-circle', tone: 'purple' });
    }

    const rankingItem = this.rankingGastos.find(
      (r) => (r.username || '').toLowerCase() === (membro.username || '').toLowerCase()
    );
    const totalGasto = rankingItem?.totalGasto ?? 0;
    const percentual = rankingItem?.percentual ?? 0;
    const periodoLabel = this.opcoesPeriodoRanking.find((o) => o.valor === this.filtroPeriodoRanking)?.label || 'Período';

    this.lightboxDados = {
      imagemUrl: membro.fotoPerfil || null,
      fallbackIcon: 'pi-user',
      formato: 'circle',
      titulo: membro.nome || membro.username,
      subtitulo: `@${membro.username}`,
      badges,
      stats: [
        {
          label: `Gastos (${periodoLabel})`,
          value: this.formatarMoedaBrl(totalGasto),
          tone: totalGasto > 0 ? 'expense' : 'default'
        },
        {
          label: 'Participação',
          value: `${Math.round(percentual)}%`,
          tone: 'purple'
        }
      ],
      acaoPrimaria: this.membros.length > 1
        ? { label: 'Filtrar movimentações', icon: 'pi-filter' }
        : undefined
    };
    this.lightboxAcao = this.membros.length > 1
      ? () => {
          this.filtroMembroMovimentacao = membro.username;
          this.aplicarFiltrosMovimentacoes();
          setTimeout(() => {
            document.getElementById('movimentacoes-familia')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 50);
        }
      : null;
    this.lightboxAberto = true;
  }

  abrirPreviewMembroPorUsername(username: string): void {
    const membro = this.membros.find(
      (m) => (m.username || '').toLowerCase() === (username || '').toLowerCase()
    );
    if (membro) {
      this.abrirPreviewMembro(membro);
    }
  }

  fecharLightbox(): void {
    this.lightboxAberto = false;
  }

  executarAcaoLightbox(): void {
    const acao = this.lightboxAcao;
    this.lightboxAberto = false;
    this.lightboxAcao = null;
    if (acao) {
      acao();
    }
  }

  userLogado = StorageService.getUsuarioDecodificado();
  meuUsuarioId: number | null = null;
  meuUsername: string = "";
  meuEmail: string = "";
  nomeFamilia: string = "";
  foto?: string = "";
  convidados: any[] = [];
  membros: Usuario[] = [];
  convitesPendentes: ConviteResponse[] = [];
  convitesRecebidos: ConviteResponse[] = [];
  respondendoConviteRecebidoId: number | null = null;
  cancelandoConviteId: number | null = null;
  contas: IContas[] = [];
  codigoConvite: string = "";

  // Filtros das Movimentações da Família
  filtroTextoMovimentacao: string = "";
  filtroMembroMovimentacao: string = "TODOS";
  filtroTipoMovimentacao: 'TODOS' | 'RECEITA' | 'DESPESA' = 'TODOS';
  filtroEstadoMovimentacao: 'TODOS' | 'REALIZADA' | 'PENDENTE' = 'TODOS';
  submitted: boolean = false;
  carregandoFamilia: boolean = true;
  buscandoConvidado: boolean = false;
  fotoCarregando: boolean = false;
  criando: boolean = false;
  private readonly FOTO_MAX_BYTES = 5 * 1024 * 1024;
  private readonly FOTO_MAX_LADO = 512;
  value: string = "";
  message: string = "";
  temFamilia: boolean = false;
  ehAdminFamilia: boolean = false;
  membroParaRemover: Usuario | null = null;
  modalConfirmarRemoverAberto: boolean = false;
  removendo: boolean = false;
  membroParaPromover: Usuario | null = null;
  promovendo: boolean = false;
  modalSairAberto: boolean = false;
  saindoDaFamilia: boolean = false;
  modalEditarFamiliaAberto: boolean = false;
  editandoFamilia: boolean = false;
  nomeFamiliaEdicao: string = "";
  fotoFamiliaEdicao: string = "";
  familiaId: number | null = null;
  criadorId: number | null = null;
  valueMembro: string = "";
  modalAdicionarAberto: boolean = false;
  modalConfirmarCriacaoAberto: boolean = false;
  modalPromoverAberto: boolean = false;
  modalRelatorioAberto: boolean = false;
  lightboxAberto: boolean = false;
  lightboxDados: AvatarLightboxData | null = null;
  private lightboxAcao: (() => void) | null = null;
  transacoesDados: ITransacoes[] = [];

  sugestoesCriacao: SugestaoUsuarioConvite[] = [];
  carregandoSugestoesCriacao: boolean = false;
  mostrarSugestoesCriacao: boolean = false;
  usuarioSelecionadoCriacao: SugestaoUsuarioConvite | null = null;
  usuarioNaoEncontradoCriacao: boolean = false;

  sugestoesModal: SugestaoUsuarioConvite[] = [];
  carregandoSugestoesModal: boolean = false;
  mostrarSugestoesModal: boolean = false;
  selecionadosModal: SugestaoUsuarioConvite[] = [];
  usuarioNaoEncontradoModal: boolean = false;

  ngOnInit() {
    this.configurarAutocompletes();
    this.carregarDadosFamilia();
  }

  private configurarAutocompletes(): void {
    this.buscaCriacao$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((termo) => {
          const limpo = termo.trim().replace(/^@+/, '');
          if (!limpo) {
            this.carregandoSugestoesCriacao = false;
            return of<SugestaoUsuarioConvite[]>([]);
          }
          this.carregandoSugestoesCriacao = true;
          this.cdr.detectChanges();
          return this.familiaService.sugerirUsuariosParaConvite(limpo).pipe(catchError(() => of([])));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        this.carregandoSugestoesCriacao = false;
        this.sugestoesCriacao = this.filtrarSugestoesCriacao(lista);
        const temTermo = this.value.trim().length > 0;
        this.mostrarSugestoesCriacao = temTermo && !this.usuarioSelecionadoCriacao;
        this.usuarioNaoEncontradoCriacao = temTermo && !this.usuarioSelecionadoCriacao && this.sugestoesCriacao.length === 0;
        this.cdr.detectChanges();
      });

    this.buscaModal$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        switchMap((termo) => {
          const limpo = termo.trim().replace(/^@+/, '');
          if (!limpo) {
            this.carregandoSugestoesModal = false;
            return of<SugestaoUsuarioConvite[]>([]);
          }
          this.carregandoSugestoesModal = true;
          this.cdr.detectChanges();
          return this.familiaService.sugerirUsuariosParaConvite(limpo).pipe(catchError(() => of([])));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        this.carregandoSugestoesModal = false;
        this.sugestoesModal = this.filtrarSugestoesModal(lista);
        const temTermo = this.valueMembro.trim().length > 0;
        this.mostrarSugestoesModal = temTermo;
        this.usuarioNaoEncontradoModal = temTermo && this.sugestoesModal.length === 0;
        this.cdr.detectChanges();
      });
  }

  private filtrarSugestoesModal(lista: SugestaoUsuarioConvite[]): SugestaoUsuarioConvite[] {
    const jaSelecionados = new Set(
      this.selecionadosModal.map((u) => (u.username || '').trim().toLowerCase())
    );
    const jaPendentes = new Set(
      this.convitesPendentes.map((c) => (c.destinatario?.username || '').trim().toLowerCase())
    );
    return lista.filter((u) => {
      const key = (u.username || '').trim().toLowerCase();
      return !jaSelecionados.has(key) && !jaPendentes.has(key);
    });
  }

  private filtrarSugestoesCriacao(lista: SugestaoUsuarioConvite[]): SugestaoUsuarioConvite[] {
    const jaAdicionados = new Set(
      this.convidados.map((c) => String(c[0] || '').trim().toLowerCase())
    );
    return lista.filter((u) => !jaAdicionados.has((u.username || '').trim().toLowerCase()));
  }

  onDigitarConvidadoCriacao(valor: string): void {
    this.message = "";
    this.usuarioSelecionadoCriacao = null;
    this.usuarioNaoEncontradoCriacao = false;
    if (!valor || !valor.trim()) {
      this.sugestoesCriacao = [];
      this.mostrarSugestoesCriacao = false;
      this.carregandoSugestoesCriacao = false;
    } else {
      this.mostrarSugestoesCriacao = true;
      this.carregandoSugestoesCriacao = true;
    }
    this.buscaCriacao$.next(valor || '');
  }

  selecionarSugestaoCriacao(sugestao: SugestaoUsuarioConvite): void {
    const username = (sugestao.username || '').trim();
    if (!this.convidados.some((c) => String(c[0]).toLowerCase() === username.toLowerCase())) {
      this.convidados = [
        ...this.convidados,
        [username, { id: sugestao.id, username: sugestao.username, nome: sugestao.nome, fotoPerfil: sugestao.fotoPerfil }],
      ];
    }
    this.usuarioSelecionadoCriacao = null;
    this.value = "";
    this.sugestoesCriacao = [];
    this.mostrarSugestoesCriacao = false;
    this.usuarioNaoEncontradoCriacao = false;
    this.message = "";
    this.cdr.detectChanges();
  }

  onKeydownCriacao(event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.value && this.convidados.length > 0) {
      this.convidados = this.convidados.slice(0, -1);
      this.cdr.detectChanges();
      return;
    }
    if (event.key === 'Enter' && this.value.trim()) {
      event.preventDefault();
      this.adicionarNaListaConvidados(this.value);
    }
  }

  limparSelecaoCriacao(): void {
    this.usuarioSelecionadoCriacao = null;
    this.value = "";
    this.sugestoesCriacao = [];
    this.mostrarSugestoesCriacao = false;
    this.usuarioNaoEncontradoCriacao = false;
    this.message = "";
    this.cdr.detectChanges();
  }

  fecharSugestoesCriacaoComAtraso(): void {
    setTimeout(() => {
      this.mostrarSugestoesCriacao = false;
      this.cdr.detectChanges();
    }, 180);
  }

  onDigitarMembroModal(valor: string): void {
    this.message = "";
    this.usuarioNaoEncontradoModal = false;
    if (!valor || !valor.trim()) {
      this.sugestoesModal = [];
      this.mostrarSugestoesModal = false;
      this.carregandoSugestoesModal = false;
    } else {
      this.mostrarSugestoesModal = true;
      this.carregandoSugestoesModal = true;
    }
    this.buscaModal$.next(valor || '');
  }

  selecionarSugestaoModal(sugestao: SugestaoUsuarioConvite): void {
    const key = (sugestao.username || '').trim().toLowerCase();
    if (!this.selecionadosModal.some((u) => (u.username || '').trim().toLowerCase() === key)) {
      this.selecionadosModal = [...this.selecionadosModal, sugestao];
    }
    this.valueMembro = "";
    this.sugestoesModal = [];
    this.mostrarSugestoesModal = false;
    this.usuarioNaoEncontradoModal = false;
    this.message = "";
    this.cdr.detectChanges();
  }

  removerSelecionadoModal(username: string): void {
    const key = (username || '').trim().toLowerCase();
    this.selecionadosModal = this.selecionadosModal.filter(
      (u) => (u.username || '').trim().toLowerCase() !== key
    );
    this.cdr.detectChanges();
  }

  onKeydownModal(event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.valueMembro && this.selecionadosModal.length > 0) {
      this.selecionadosModal = this.selecionadosModal.slice(0, -1);
      this.cdr.detectChanges();
      return;
    }
    if (event.key === 'Enter' && this.valueMembro.trim()) {
      event.preventDefault();
      this.adicionarChipModalPorTexto(this.valueMembro);
    }
  }

  adicionarChipModalPorTexto(identificador: string): void {
    const limpo = (identificador || '').trim().replace(/^@+/, '');
    if (!limpo) return;

    if (
      limpo.toLowerCase() === this.meuUsername.toLowerCase() ||
      (this.meuEmail && limpo.toLowerCase() === this.meuEmail.toLowerCase())
    ) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }

    this.buscandoConvidado = true;
    this.message = "";
    this.mostrarSugestoesModal = false;
    this.usuarioNaoEncontradoModal = false;
    this.cdr.detectChanges();

    this.familiaService.buscarUsuariosPorNickname(limpo).subscribe({
      next: (user: any) => {
        this.buscandoConvidado = false;
        if (user?.id === this.meuUsuarioId) {
          this.message = "Você não pode convidar a si mesmo.";
          this.cdr.detectChanges();
          return;
        }
        if (user?.idFamilia != null) {
          this.message = "Este usuário já pertence a uma família.";
          this.cdr.detectChanges();
          return;
        }
        const usernameReal = (user?.username || limpo).trim();
        if (this.convitesPendentes.some((c) => (c.destinatario?.username || '').toLowerCase() === usernameReal.toLowerCase())) {
          this.message = "Já existe um convite pendente para este usuário.";
          this.cdr.detectChanges();
          return;
        }
        this.selecionarSugestaoModal({
          id: user.id,
          username: usernameReal,
          nome: user.nome || usernameReal,
          emailMascarado: '',
          fotoPerfil: user.fotoPerfil
        });
      },
      error: () => {
        this.buscandoConvidado = false;
        this.usuarioNaoEncontradoModal = true;
        this.mostrarSugestoesModal = true;
        this.message = "";
        this.cdr.detectChanges();
      }
    });
  }

  fecharSugestoesModalComAtraso(): void {
    setTimeout(() => {
      this.mostrarSugestoesModal = false;
      this.cdr.detectChanges();
    }, 180);
  }

  limparSelecaoModal(): void {
    this.valueMembro = "";
    this.sugestoesModal = [];
    this.mostrarSugestoesModal = false;
    this.usuarioNaoEncontradoModal = false;
    this.message = "";
    this.cdr.detectChanges();
  }

  private montarTextoConviteExterno(): { urlCadastro: string; assunto: string; mensagem: string } {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://napontadolapis.app';
    const codigo = (this.codigoConvite || '').trim();
    const urlCadastro = codigo
      ? `${origin}/signup?convite=${encodeURIComponent(codigo)}`
      : `${origin}/signup`;
    const nome = (this.nomeFamilia || '').trim();
    const grupo = nome ? `à família "${nome}"` : 'ao meu grupo familiar';
    const assunto = nome
      ? `Convite para a família ${nome} no Na Ponta do Lápis`
      : 'Convite para o Na Ponta do Lápis';
    const mensagem = codigo
      ? `Oi! Estou te convidando para participar ${grupo} no Na Ponta do Lápis para organizarmos nossas finanças juntos.\n\nCrie sua conta gratuita por este link: ${urlCadastro}\n\nAssim que concluir o cadastro, o convite da família já aparece automaticamente para você aceitar!`
      : `Oi! Estou te convidando para participar ${grupo} no Na Ponta do Lápis para organizarmos nossas finanças juntos.\n\nCrie sua conta gratuita aqui: ${urlCadastro}\n\nDepois que criar, me avise seu usuário ou e-mail para eu te enviar o convite da família!`;
    return { urlCadastro, assunto, mensagem };
  }

  compartilharWhatsApp(): void {
    const { mensagem } = this.montarTextoConviteExterno();
    const url = `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  compartilharEmail(termoDigitado?: string): void {
    const { assunto, mensagem } = this.montarTextoConviteExterno();
    const limpo = (termoDigitado || '').trim();
    const destinatario = limpo.includes('@') && limpo.includes('.') ? limpo : '';
    const mailto = `mailto:${encodeURIComponent(destinatario)}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(mensagem)}`;
    window.open(mailto, '_self');
  }

  copiarLinkConvite(): void {
    const { mensagem, urlCadastro } = this.montarTextoConviteExterno();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(mensagem).then(
        () => this.sucessoAoSalvar('Convite e link de cadastro copiados!'),
        () => this.sucessoAoSalvar(`Link de cadastro: ${urlCadastro}`)
      );
    } else {
      this.sucessoAoSalvar(`Link de cadastro: ${urlCadastro}`);
    }
  }

  private carregarDadosFamilia() {
    this.carregandoFamilia = true;
    this.authService.meusDados().subscribe({
      next: (user) => {
        this.meuUsuarioId = user.id ?? null;
        this.meuUsername = (user.username || '').trim();
        this.meuEmail = (user.email || '').trim();
        this.familiaId = (user as any).idFamilia || null;
        this.temFamilia = this.familiaId != null;
        this.ehAdminFamilia = !!(user as any).adminFamilia;
        this.carregandoFamilia = false;
        this.cdr.detectChanges();

        if (this.familiaId) {
          this.convitesRecebidos = [];
          this.familiaService.buscarFamiliaPorId(this.familiaId).subscribe({
            next: (res: any) => {
              if (res && res.nome) {
                this.nomeFamilia = res.nome;
                this.criadorId = res.criadorId ?? null;
                this.codigoConvite = res.codigoConvite || "";
                this.foto = res.foto || res.fotoFamilia || "";
                this.cdr.detectChanges();
              }
            }
          });

          this.familiaService.buscarMembrosPorFamilia(this.familiaId).subscribe({
            next: (res: Usuario[]) => {
              this.membros = res;
              const euNaLista = res.find((m) =>
                (this.meuUsuarioId != null && m.id === this.meuUsuarioId) ||
                (m.username && m.username.toLowerCase() === this.meuUsername.toLowerCase())
              );
              if (euNaLista) {
                this.ehAdminFamilia = !!euNaLista.adminFamilia;
              }
              this.atualizarCalculos();
              this.cdr.detectChanges();
            }
          });

          this.familiaService.buscarTransacoesPorFamilia(this.familiaId).subscribe({
            next: (res: any[]) => {
              this.todasTransacoes = res;
              this.aplicarFiltrosMovimentacoes();
              this.atualizarCalculos();
              this.cdr.detectChanges();
            },
            error: (erro: HttpErrorResponse) => {
              this.erroAoSalvar("Erro ao carregar transações", erro);
            }
          });

          this.familiaService.buscarContasPorFamilia(this.familiaId).subscribe({
            next: (res: IContas[]) => {
              this.contas = res;
              this.saldoTotal = 0;
              res.forEach(atual => this.saldoTotal += (Number(atual.saldo) || 0));
              this.atualizarCalculos();
              this.cdr.detectChanges();
            },
            error: (erro: HttpErrorResponse) => {
              this.erroAoSalvar("Erro ao carregar contas", erro);
            }
          });

          this.carregarConvitesPendentes();
        } else {
          this.codigoConvite = "";
          this.convitesPendentes = [];
          this.carregarConvitesRecebidos();
        }
      },
      error: () => {
        this.carregandoFamilia = false;
        this.cdr.detectChanges();
      }
    });
  }

  private ehDoMes(dataStr: string | undefined | null, ano: number, mesBase1: number): boolean {
    if (!dataStr) return false;
    const mesFormatado = String(mesBase1).padStart(2, '0');
    const prefixo = `${ano}-${mesFormatado}`;
    if (dataStr.startsWith(prefixo)) return true;
    try {
      const d = new Date(dataStr);
      return !isNaN(d.getTime()) && d.getFullYear() === ano && (d.getMonth() + 1) === mesBase1;
    } catch {
      return false;
    }
  }

  private atualizarCalculos(): void {
    const hoje = new Date();
    const anoAtual = hoje.getFullYear();
    const mesAtual = hoje.getMonth() + 1;

    const dataMesAnterior = new Date(anoAtual, hoje.getMonth() - 1, 1);
    const anoAnterior = dataMesAnterior.getFullYear();
    const mesAnterior = dataMesAnterior.getMonth() + 1;

    const transacoes = this.todasTransacoes;

    // 1. Gastos do Mês Atual (DESPESA no mês corrente)
    this.gastosDoMes = transacoes
      .filter(t => t.tipo === 'DESPESA' && this.ehDoMes(t.dataHora, anoAtual, mesAtual))
      .reduce((sum, t) => sum + (Number(t.valor) || 0), 0);

    // Gastos do Mês Anterior
    this.gastosMesAnterior = transacoes
      .filter(t => t.tipo === 'DESPESA' && this.ehDoMes(t.dataHora, anoAnterior, mesAnterior))
      .reduce((sum, t) => sum + (Number(t.valor) || 0), 0);

    if (this.gastosMesAnterior > 0) {
      this.variacaoGastos = ((this.gastosDoMes - this.gastosMesAnterior) / this.gastosMesAnterior) * 100;
    } else {
      this.variacaoGastos = null;
    }

    // 2. Receitas do Mês Atual (RECEITA no mês corrente)
    this.receitasDoMes = transacoes
      .filter(t => t.tipo === 'RECEITA' && this.ehDoMes(t.dataHora, anoAtual, mesAtual))
      .reduce((sum, t) => sum + (Number(t.valor) || 0), 0);

    // 3. Saldo Inicial = Saldo Atual - (Receitas do Mês - Despesas do Mês)
    this.saldoInicial = this.saldoTotal - this.receitasDoMes + this.gastosDoMes;

    if (this.saldoInicial > 0) {
      this.variacaoSaldoInicial = ((this.saldoTotal - this.saldoInicial) / this.saldoInicial) * 100;
    } else {
      this.variacaoSaldoInicial = null;
    }

    // 4. Ranking de Gastos por Membro
    const mapaGastos = new Map<string, number>();
    let totalGastoGeral = 0;

    for (const t of transacoes) {
      if (t.tipo === 'DESPESA' && this.dentroDoPeriodoRanking(t.dataHora)) {
        const valor = Number(t.valor) || 0;
        totalGastoGeral += valor;
        const chave = (t.membroUsername || t.membroNome || 'Outro').toLowerCase();
        mapaGastos.set(chave, (mapaGastos.get(chave) || 0) + valor);
      }
    }
    this.totalGastosFamilia = totalGastoGeral;

    const listaRanking: ItemRankingGastos[] = [];
    const chavesProcessadas = new Set<string>();

    for (const m of this.membros) {
      const chaveUsername = (m.username || '').toLowerCase();
      const chaveNome = (m.nome || '').toLowerCase();
      let gasto = mapaGastos.get(chaveUsername) || 0;
      if (chaveNome && chaveNome !== chaveUsername && mapaGastos.has(chaveNome)) {
        gasto += mapaGastos.get(chaveNome) || 0;
      }
      chavesProcessadas.add(chaveUsername);
      if (chaveNome) chavesProcessadas.add(chaveNome);

      listaRanking.push({
        posicao: 0,
        username: m.username,
        nome: m.nome,
        fotoPerfil: m.fotoPerfil,
        totalGasto: gasto,
        percentual: totalGastoGeral > 0 ? (gasto / totalGastoGeral) * 100 : 0
      });
    }

    // Adiciona eventuais pessoas que têm transações registradas
    for (const [chave, gasto] of mapaGastos.entries()) {
      if (!chavesProcessadas.has(chave)) {
        listaRanking.push({
          posicao: 0,
          username: chave,
          nome: chave,
          totalGasto: gasto,
          percentual: totalGastoGeral > 0 ? (gasto / totalGastoGeral) * 100 : 0
        });
      }
    }

    listaRanking.sort((a, b) => b.totalGasto - a.totalGasto);
    listaRanking.forEach((item, idx) => {
      item.posicao = idx + 1;
    });

    this.rankingGastos = listaRanking;
    this.cdr.detectChanges();
  }
  selecionarPeriodoRanking(periodo: PeriodoRapidoRanking): void {
    this.filtroPeriodoRanking = periodo;
    this.atualizarCalculos();
  }

  /** Intervalo do filtro do ranking, com as mesmas regras dos atalhos de período de Transações. */
  private intervaloRanking(): [Date, Date] | null {
    const hoje = new Date();
    switch (this.filtroPeriodoRanking) {
      case 'MES_ATUAL':
        return [new Date(hoje.getFullYear(), hoje.getMonth(), 1),
                new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)];
      case 'MES_ANTERIOR':
        return [new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1),
                new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59)];
      case 'ULTIMOS_30': {
        const inicio = new Date();
        inicio.setDate(inicio.getDate() - 30);
        inicio.setHours(0, 0, 0, 0);
        const fim = new Date();
        fim.setHours(23, 59, 59, 999);
        return [inicio, fim];
      }
      case 'ANO_ATUAL':
        return [new Date(hoje.getFullYear(), 0, 1),
                new Date(hoje.getFullYear(), 11, 31, 23, 59, 59)];
      default:
        return null;
    }
  }

  private dentroDoPeriodoRanking(dataStr: string | undefined | null): boolean {
    const intervalo = this.intervaloRanking();
    if (!intervalo) return true;
    if (!dataStr) return false;
    const data = new Date(dataStr);
    return !isNaN(data.getTime()) && data >= intervalo[0] && data <= intervalo[1];
  }

  handleModalAdicionarAberto() {
    if (!this.ehAdminFamilia) return;
    this.modalAdicionarAberto = !this.modalAdicionarAberto;
    this.submitted = false;
    this.message = "";
    this.valueMembro = "";
    this.sugestoesModal = [];
    this.mostrarSugestoesModal = false;
    this.selecionadosModal = [];
    this.usuarioNaoEncontradoModal = false;
  }

  carregarConvitesRecebidos(): void {
    this.conviteService.listarPendentes().subscribe({
      next: (lista) => {
        this.convitesRecebidos = lista || [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.convitesRecebidos = [];
      }
    });
  }

  responderConviteRecebido(convite: ConviteResponse, aceitar: boolean): void {
    if (this.respondendoConviteRecebidoId != null) return;
    this.respondendoConviteRecebidoId = convite.id;
    this.cdr.detectChanges();
    const status: StatusConvite = aceitar ? 'ACEITO' : 'RECUSADO';
    this.conviteService.responderConvite(convite.id, status).subscribe({
      next: () => {
        this.respondendoConviteRecebidoId = null;
        if (aceitar) {
          this.sucessoAoSalvar(`Você entrou na família ${convite.familia?.nome || ''}!`);
          this.carregarDadosFamilia();
        } else {
          this.convitesRecebidos = this.convitesRecebidos.filter((c) => c.id !== convite.id);
          this.sucessoAoSalvar('Convite recusado.');
        }
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.respondendoConviteRecebidoId = null;
        this.erroAoSalvar(erro.error?.message || 'Não foi possível responder ao convite.', erro);
        this.cdr.detectChanges();
      }
    });
  }

  carregarConvitesPendentes(): void {
    if (!this.familiaId) {
      this.convitesPendentes = [];
      return;
    }
    this.conviteService.listarPendentesDaFamilia(this.familiaId).subscribe({
      next: (lista) => {
        this.convitesPendentes = lista || [];
        this.cdr.detectChanges();
      },
      error: () => {
        this.convitesPendentes = [];
      }
    });
  }

  cancelarConvitePendente(convite: ConviteResponse): void {
    if (!this.ehAdminFamilia || this.cancelandoConviteId != null) return;
    this.cancelandoConviteId = convite.id;
    this.cdr.detectChanges();
    this.conviteService.cancelarConvite(convite.id).subscribe({
      next: () => {
        this.cancelandoConviteId = null;
        this.convitesPendentes = this.convitesPendentes.filter((c) => c.id !== convite.id);
        this.sucessoAoSalvar(`Convite para ${convite.destinatario?.nome || convite.destinatario?.username || 'usuário'} cancelado.`);
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.cancelandoConviteId = null;
        this.erroAoSalvar(erro.error?.message || 'Não foi possível cancelar o convite.', erro);
        this.cdr.detectChanges();
      }
    });
  }

  abrirConfirmacaoRemover(membro: Usuario) {
    if (!this.podeRemoverMembro(membro) || this.removendo) return;
    this.membroParaRemover = membro;
    this.modalConfirmarRemoverAberto = true;
    this.cdr.detectChanges();
  }

  fecharConfirmacaoRemover() {
    if (this.removendo) return;
    this.modalConfirmarRemoverAberto = false;
    this.membroParaRemover = null;
  }

  confirmarRemoverMembro() {
    const alvo = this.membroParaRemover;
    if (!this.ehAdminFamilia || this.removendo || !alvo || !this.familiaId) return;
    this.removendo = true;
    this.cdr.detectChanges();

    this.familiaService.removerUsuarioDaFamilia(this.familiaId, alvo.username).subscribe({
      next: () => {
        this.removendo = false;
        this.modalConfirmarRemoverAberto = false;
        this.membroParaRemover = null;
        this.sucessoAoSalvar(`${alvo.nome || alvo.username} foi removido(a) da família.`);
        this.carregarDadosFamilia();
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.removendo = false;
        this.erroAoSalvar(erro.error?.message || "Não foi possível remover o membro.", erro);
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalSair() {
    if (this.saindoDaFamilia) return;
    this.modalSairAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalSair() {
    if (this.saindoDaFamilia) return;
    this.modalSairAberto = false;
  }

  get ehUltimoMembro(): boolean {
    return this.membros.length <= 1;
  }

  get ehUnicoAdminComOutrosMembros(): boolean {
    if (!this.ehAdminFamilia || this.membros.length <= 1) return false;
    const totalAdmins = this.membros.filter((m) => m.adminFamilia).length;
    return totalAdmins <= 1;
  }

  confirmarSairDaFamilia() {
    if (!this.familiaId || this.saindoDaFamilia) return;
    this.saindoDaFamilia = true;
    this.cdr.detectChanges();

    this.familiaService.sairDaFamilia(this.familiaId).subscribe({
      next: () => {
        this.saindoDaFamilia = false;
        this.modalSairAberto = false;
        this.familiaId = null;
        this.temFamilia = false;
        this.ehAdminFamilia = false;
        this.nomeFamilia = "";
        this.foto = "";
        this.membros = [];
        this.contas = [];
        this.todasTransacoes = [];
        this.transacoesDados = [];
        this.rankingGastos = [];
        this.sucessoAoSalvar("Você saiu da família.");
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.saindoDaFamilia = false;
        this.erroAoSalvar(erro.error?.message || "Não foi possível sair da família.", erro);
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalEditarFamilia() {
    if (!this.ehAdminFamilia) return;
    this.nomeFamiliaEdicao = this.nomeFamilia;
    this.fotoFamiliaEdicao = this.foto || "";
    this.modalEditarFamiliaAberto = true;
    this.cdr.detectChanges();
  }

  fecharModalEditarFamilia() {
    if (this.editandoFamilia) return;
    this.modalEditarFamiliaAberto = false;
  }

  selecionarFotoEdicao(event: Event) {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) {
      this.messageService.add({ severity: 'warn', summary: 'Formato não suportado. Use PNG, JPG ou WebP.', life: 3000 });
      return;
    }
    if (arquivo.size > this.FOTO_MAX_BYTES) {
      this.messageService.add({ severity: 'warn', summary: 'A imagem deve ter no máximo 5 MB.', life: 3000 });
      return;
    }
    this.fotoCarregando = true;
    this.cdr.detectChanges();
    this.prepararImagem(arquivo)
      .then((dataUrl) => { this.fotoFamiliaEdicao = dataUrl; })
      .catch(() => {
        this.messageService.add({ severity: 'error', summary: 'Não foi possível carregar a imagem.', life: 3000 });
      })
      .finally(() => {
        this.fotoCarregando = false;
        this.cdr.detectChanges();
      });
  }

  removerFotoEdicao() {
    this.fotoFamiliaEdicao = "";
    this.cdr.detectChanges();
  }

  salvarEdicaoFamilia() {
    if (!this.ehAdminFamilia || !this.familiaId || this.editandoFamilia || this.fotoCarregando) return;
    const novoNome = this.nomeFamiliaEdicao.trim();
    if (!novoNome) {
      this.messageService.add({ severity: 'warn', summary: 'Informe um nome para a família.', life: 2500 });
      return;
    }
    this.editandoFamilia = true;
    this.cdr.detectChanges();
    this.familiaService.editarFamilia(this.familiaId, novoNome, this.fotoFamiliaEdicao).subscribe({
      next: () => {
        this.editandoFamilia = false;
        this.modalEditarFamiliaAberto = false;
        this.nomeFamilia = novoNome;
        this.foto = this.fotoFamiliaEdicao;
        this.sucessoAoSalvar("Dados da família atualizados!");
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.editandoFamilia = false;
        this.erroAoSalvar(erro.error?.message || "Não foi possível atualizar a família.", erro);
        this.cdr.detectChanges();
      }
    });
  }

  ehUsuarioLogado(membro: Usuario): boolean {
    if (this.meuUsuarioId != null && membro.id === this.meuUsuarioId) return true;
    return !!this.meuUsername && (membro.username || '').trim().toLowerCase() === this.meuUsername.toLowerCase();
  }

  podeRemoverMembro(membro: Usuario): boolean {
    return this.ehAdminFamilia && !this.ehUsuarioLogado(membro) && !this.ehCriador(membro);
  }

  handleModalPromoverAberto() {
    if (!this.ehAdminFamilia || this.promovendo) return;
    this.modalPromoverAberto = !this.modalPromoverAberto;
    this.submitted = false;
    this.valueMembro = "";
    if (!this.modalPromoverAberto) this.membroParaPromover = null;
  }

  abrirPromocao(membro: Usuario) {
    if (!this.ehAdminFamilia || membro.adminFamilia) return;
    this.membroParaPromover = membro;
    this.modalPromoverAberto = true;
    this.cdr.detectChanges();
  }

  confirmarPromocao() {
    const membro = this.membroParaPromover;
    if (!this.ehAdminFamilia || this.promovendo || !membro || !this.familiaId) return;
    this.promovendo = true;
    this.cdr.detectChanges();

    this.familiaService.promoverParaAdmin(this.familiaId, membro.id).subscribe({
      next: () => {
        this.promovendo = false;
        this.modalPromoverAberto = false;
        this.membroParaPromover = null;
        this.sucessoAoSalvar(`${membro.nome || membro.username} agora é administrador da família!`);
        this.carregarDadosFamilia();
        this.cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.promovendo = false;
        this.erroAoSalvar(erro.error?.message || "Não foi possível promover o membro", erro);
        this.cdr.detectChanges();
      }
    });
  }
  limparConvidados() {
    this.convidados = [];
    this.cdr.detectChanges();
  }
  limparNomeConvidado(){
    this.limparSelecaoCriacao();
  }
  adicionarNaListaConvidados(identificador: string) {
    if (this.usuarioSelecionadoCriacao) {
      const sel = this.usuarioSelecionadoCriacao;
      if (this.convidados.some((c) => String(c[0]).toLowerCase() === sel.username.toLowerCase())) {
        this.message = "Este usuário já foi adicionado à lista de convidados.";
      } else {
        this.convidados = [
          ...this.convidados,
          [sel.username, { id: sel.id, username: sel.username, nome: sel.nome, fotoPerfil: sel.fotoPerfil }],
        ];
        this.message = "";
      }
      this.limparSelecaoCriacao();
      return;
    }

    const limpo = (identificador || '').trim().replace(/^@+/, '');
    if (!limpo) {
      this.message = "Informe um usuário ou e-mail.";
      this.cdr.detectChanges();
      return;
    }

    if (
      limpo.toLowerCase() === this.meuUsername.toLowerCase() ||
      (this.meuEmail && limpo.toLowerCase() === this.meuEmail.toLowerCase())
    ) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }

    this.buscandoConvidado = true;
    this.message = "";
    this.mostrarSugestoesCriacao = false;
    this.usuarioNaoEncontradoCriacao = false;
    this.cdr.detectChanges();

    this.familiaService.buscarUsuariosPorNickname(limpo).subscribe({
      next: (user: any) => {
        this.buscandoConvidado = false;
        const usernameReal = (user?.username || limpo).trim();
        if (this.convidados.some((c) => String(c[0]).toLowerCase() === usernameReal.toLowerCase())) {
          this.message = "Este usuário já foi adicionado à lista de convidados.";
          this.cdr.detectChanges();
          return;
        }
        if (user?.id === this.meuUsuarioId) {
          this.message = "Você não pode convidar a si mesmo.";
          this.cdr.detectChanges();
          return;
        }
        if (user?.idFamilia != null) {
          this.message = "Este usuário já pertence a uma família.";
          this.cdr.detectChanges();
          return;
        }
        this.convidados = [...this.convidados, [usernameReal, user]];
        this.limparSelecaoCriacao();
      },
      error: () => {
        this.buscandoConvidado = false;
        this.usuarioNaoEncontradoCriacao = true;
        this.mostrarSugestoesCriacao = true;
        this.message = "";
        this.cdr.detectChanges();
      }
    });
  }
  removerConvidado(nickname:string) {
    this.convidados = this.convidados.filter(convidado => convidado[0] !== nickname);
    this.cdr.detectChanges();
  }
  adicionarMembro(identificador: string) {
    if (!this.ehAdminFamilia || !this.familiaId) return;
    this.submitted = true;
    const limpo = (identificador || '').trim().replace(/^@+/, '');

    // Se há chips selecionados (estilo Gmail) e nada pendente no input, envia todos de uma vez
    if (this.selecionadosModal.length > 0 && !limpo) {
      this.enviarLoteConvitesModal(this.selecionadosModal.map((u) => u.username));
      return;
    }

    if (!limpo) {
      this.message = "Selecione ou digite pelo menos um usuário ou e-mail.";
      this.cdr.detectChanges();
      return;
    }

    if (
      limpo.toLowerCase() === this.meuUsername.toLowerCase() ||
      (this.meuEmail && limpo.toLowerCase() === this.meuEmail.toLowerCase())
    ) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }

    this.buscandoConvidado = true;
    this.message = "";
    this.mostrarSugestoesModal = false;
    this.cdr.detectChanges();

    this.familiaService.buscarUsuariosPorNickname(limpo).subscribe({
      next: (user: any) => {
        if (user?.id === this.meuUsuarioId) {
          this.buscandoConvidado = false;
          this.message = "Você não pode convidar a si mesmo.";
          this.cdr.detectChanges();
          return;
        }
        if (user?.idFamilia != null) {
          this.buscandoConvidado = false;
          this.message = "Este usuário já pertence a uma família.";
          this.cdr.detectChanges();
          return;
        }
        const usernameReal = (user?.username || limpo).trim();
        const todosUsernames = Array.from(new Set([
          ...this.selecionadosModal.map((u) => u.username),
          usernameReal
        ]));
        this.enviarLoteConvitesModal(todosUsernames);
      },
      error: () => {
        this.buscandoConvidado = false;
        this.usuarioNaoEncontradoModal = true;
        this.mostrarSugestoesModal = true;
        this.message = "";
        this.cdr.detectChanges();
      }
    });
  }

  private enviarLoteConvitesModal(usernames: string[]): void {
    if (!this.familiaId || usernames.length === 0) return;
    this.buscandoConvidado = true;
    this.message = "";
    this.cdr.detectChanges();

    const requisicoes = usernames.map((u) =>
      this.conviteService.enviarConvite(u, this.familiaId!).pipe(
        catchError((erro: HttpErrorResponse) => of({ erro: erro.error?.message || `Erro ao convidar @${u}`, username: u }))
      )
    );

    forkJoin(requisicoes).subscribe((resultados) => {
      this.buscandoConvidado = false;
      const falhas = resultados.filter((r: any) => r && r.erro);
      const sucessos = resultados.length - falhas.length;

      if (sucessos > 0) {
        this.sucessoAoSalvar(
          sucessos === 1
            ? 'Convite enviado com sucesso!'
            : `${sucessos} convites enviados com sucesso!`
        );
        this.carregarConvitesPendentes();
      }

      if (falhas.length > 0) {
        this.message = (falhas[0] as any).erro;
        const comErro = new Set(falhas.map((f: any) => String(f.username || '').toLowerCase()));
        this.selecionadosModal = this.selecionadosModal.filter((u) => comErro.has(u.username.toLowerCase()));
        this.cdr.detectChanges();
      } else {
        this.handleModalAdicionarAberto();
        this.cdr.detectChanges();
      }
    });
  }
  /** Membros que podem ser removidos: todos, exceto o próprio usuário logado e o criador da família. */
  get membrosRemoviveis(): Usuario[] {
    return this.membros.filter((m) => this.podeRemoverMembro(m));
  }

  /** Relatório da família: disponível apenas para administradores da família. */
  abrirRelatorio() {
    if (!this.ehAdminFamilia) return;
    this.modalRelatorioAberto = true;
  }

  ehCriador(membro: Usuario): boolean {
    return this.criadorId != null && membro.id === this.criadorId;
  }
  iniciarCriacaoFamilia(): void {
    this.submitted = true;
    if (this.criando || this.fotoCarregando || this.buscandoConvidado) return;
    if (!this.nomeFamilia.trim()) return;

    const pendente = (this.value || '').trim().replace(/^@+/, '');
    if (pendente) {
      this.validarEAdicionarConvidadoParaConfirmacao(pendente);
      return;
    }

    if (this.convidados.length > 0) {
      this.modalConfirmarCriacaoAberto = true;
      this.cdr.detectChanges();
      return;
    }

    this.criarFamilia();
  }

  private validarEAdicionarConvidadoParaConfirmacao(limpo: string): void {
    if (
      limpo.toLowerCase() === this.meuUsername.toLowerCase() ||
      (this.meuEmail && limpo.toLowerCase() === this.meuEmail.toLowerCase())
    ) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }

    this.buscandoConvidado = true;
    this.message = "";
    this.mostrarSugestoesCriacao = false;
    this.usuarioNaoEncontradoCriacao = false;
    this.cdr.detectChanges();

    this.familiaService.buscarUsuariosPorNickname(limpo).subscribe({
      next: (user: any) => {
        this.buscandoConvidado = false;
        const usernameReal = (user?.username || limpo).trim();
        if (user?.id === this.meuUsuarioId) {
          this.message = "Você não pode convidar a si mesmo.";
          this.cdr.detectChanges();
          return;
        }
        if (user?.idFamilia != null) {
          this.message = "Este usuário já pertence a uma família.";
          this.cdr.detectChanges();
          return;
        }
        if (!this.convidados.some((c) => String(c[0]).toLowerCase() === usernameReal.toLowerCase())) {
          this.convidados = [...this.convidados, [usernameReal, user]];
        }
        this.limparSelecaoCriacao();
        this.modalConfirmarCriacaoAberto = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.buscandoConvidado = false;
        this.usuarioNaoEncontradoCriacao = true;
        this.mostrarSugestoesCriacao = true;
        this.message = "";
        this.cdr.detectChanges();
      }
    });
  }

  fecharModalConfirmarCriacao(): void {
    if (this.criando) return;
    this.modalConfirmarCriacaoAberto = false;
  }

  criarFamilia() {
    this.submitted = true;
    if (this.criando || this.fotoCarregando) return;
    if (!this.nomeFamilia.trim()) return;
    this.criando = true;
    this.cdr.detectChanges();
    this.familiaService.criarFamilia(this.nomeFamilia.trim(), this.foto || undefined).subscribe({
      next: (familiaCriada) => {
        const familiaId = familiaCriada.id;
        const convidados = this.convidados.map(([nickname]) => nickname);

        if (convidados.length === 0) {
          this.criando = false;
          this.modalConfirmarCriacaoAberto = false;
          this.sucessoAoSalvar("Família criada com sucesso!");
          this.resetarFormulario();
          return;
        }

        const requisicoes = convidados.map((nickname) =>
          this.conviteService.enviarConvite(nickname, familiaId).pipe(
            catchError((erro: HttpErrorResponse) =>
              of({ erro: erro.error?.message || `Erro ao convidar @${nickname}`, username: nickname })
            )
          )
        );

        forkJoin(requisicoes).subscribe((resultados) => {
          this.criando = false;
          this.modalConfirmarCriacaoAberto = false;
          const falhas = resultados.filter((r: any) => r && r.erro);
          const sucessos = resultados.length - falhas.length;

          if (sucessos > 0 && falhas.length === 0) {
            this.sucessoAoSalvar(
              sucessos === 1
                ? "Família criada e convite enviado com sucesso!"
                : `Família criada e ${sucessos} convites enviados com sucesso!`
            );
          } else if (sucessos > 0) {
            this.sucessoAoSalvar(`Família criada e ${sucessos} convite(s) enviado(s).`);
            this.messageService.add({
              severity: 'warn',
              summary: 'Alguns convites não foram enviados',
              detail: (falhas[0] as any).erro,
              life: 4000,
            });
          } else {
            this.sucessoAoSalvar("Família criada com sucesso!");
            this.messageService.add({
              severity: 'warn',
              summary: 'Não foi possível enviar os convites',
              detail: (falhas[0] as any).erro,
              life: 4000,
            });
          }
          this.resetarFormulario();
        });
      },
      error: (erro: HttpErrorResponse) => {
        this.criando = false;
        this.modalConfirmarCriacaoAberto = false;
        this.erroAoSalvar(erro.error?.message || "Erro ao criar a família", erro);
        this.cdr.detectChanges();
      }
    });
  }

  selecionarFoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    input.value = '';
    if (!arquivo) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(arquivo.type)) {
      this.messageService.add({ severity: 'warn', summary: 'Formato não suportado. Use PNG, JPG ou WebP.', life: 3000 });
      return;
    }
    if (arquivo.size > this.FOTO_MAX_BYTES) {
      this.messageService.add({ severity: 'warn', summary: 'A imagem deve ter no máximo 5 MB.', life: 3000 });
      return;
    }

    this.fotoCarregando = true;
    this.cdr.detectChanges();
    this.prepararImagem(arquivo)
      .then(dataUrl => { this.foto = dataUrl; })
      .catch(() => {
        this.messageService.add({ severity: 'error', summary: 'Não foi possível carregar a imagem.', life: 3000 });
      })
      .finally(() => {
        this.fotoCarregando = false;
        this.cdr.detectChanges();
      });
  }

  removerFoto() {
    this.foto = "";
    this.cdr.detectChanges();
  }

  /** Recorta no centro (quadrado), reduz para até 512px e converte para JPEG em data URL. */
  private prepararImagem(arquivo: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const lado = Math.min(img.width, img.height);
        const alvo = Math.min(lado, this.FOTO_MAX_LADO);
        const canvas = document.createElement('canvas');
        canvas.width = alvo;
        canvas.height = alvo;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas indisponível'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, alvo, alvo);
        ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, alvo, alvo);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('imagem inválida'));
      };
      img.src = url;
    });
  }
  private resetarFormulario() {
    this.foto = "";
    this.convidados = [];
    this.submitted = false;
    this.temFamilia = true;
    this.cdr.detectChanges();
    this.carregarDadosFamilia()
  }
  resetNome(){
      this.nomeFamilia = "";
  }
  get temFiltroMovimentacaoAtivo(): boolean {
    return !!(
      this.filtroTextoMovimentacao.trim() ||
      this.filtroMembroMovimentacao !== 'TODOS' ||
      this.filtroTipoMovimentacao !== 'TODOS' ||
      this.filtroEstadoMovimentacao !== 'TODOS'
    );
  }

  aplicarFiltrosMovimentacoes(): void {
    const termo = this.filtroTextoMovimentacao.trim().toLowerCase();
    this.transacoesDados = this.todasTransacoes.filter((t) => {
      if (this.filtroMembroMovimentacao !== 'TODOS') {
        const u = (t.membroUsername || '').trim().toLowerCase();
        if (u !== this.filtroMembroMovimentacao.toLowerCase()) return false;
      }
      if (this.filtroTipoMovimentacao !== 'TODOS' && t.tipo !== this.filtroTipoMovimentacao) {
        return false;
      }
      if (this.filtroEstadoMovimentacao !== 'TODOS' && t.estado !== this.filtroEstadoMovimentacao) {
        return false;
      }
      if (termo) {
        const bate =
          (t.descricao && String(t.descricao).toLowerCase().includes(termo)) ||
          (t.categoria && String(t.categoria).toLowerCase().includes(termo)) ||
          (t.membroUsername && String(t.membroUsername).toLowerCase().includes(termo)) ||
          (t.membroNome && String(t.membroNome).toLowerCase().includes(termo));
        if (!bate) return false;
      }
      return true;
    });
    this.cdr.detectChanges();
  }

  limparFiltrosMovimentacoes(): void {
    this.filtroTextoMovimentacao = "";
    this.filtroMembroMovimentacao = "TODOS";
    this.filtroTipoMovimentacao = "TODOS";
    this.filtroEstadoMovimentacao = "TODOS";
    this.aplicarFiltrosMovimentacoes();
  }

  buscarPorDescricao(descricao: string): void {
    this.filtroTextoMovimentacao = descricao || '';
    this.aplicarFiltrosMovimentacoes();
  }
  private erroAoSalvar(mensagem: string, erro: any) {
    console.error(erro);
    this.messageService.add({ severity: 'error', summary: mensagem, life: 2000 });
  }
  private sucessoAoSalvar(messagem: string) {
    this.messageService.add({ severity: 'success', summary: messagem, life: 2000 });
  }
}