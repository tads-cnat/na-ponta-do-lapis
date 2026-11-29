import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Button } from "primeng/button";
import { CardSaldoComponent } from '../../shared/components/card-saldo/card-saldo.component';
import { FormsModule } from "@angular/forms";
import { InputText } from "primeng/inputtext";
import { IconComponent } from '../../shared/components/icon/icon.component';
import { FamiliaService } from './service/familia.service';
import { ConviteService } from '../../shared/service/convite.service';
import { inject } from '@angular/core';
import { StorageService } from '../../auth/service/storage.service';
import { Router } from '@angular/router';
import { forkJoin, from, of } from 'rxjs';
import { catchError, concatMap, map, toArray } from 'rxjs/operators';
import { Card } from "primeng/card";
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
  imports: [Button, FormsModule, InputText, IconComponent, Card, PrimeNGModuleModule, CommonModule, AppMoedaPipe, ExportarRelatorioModalComponent],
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
  conviteService = inject(ConviteService);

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

  userLogado = StorageService.getUsuarioDecodificado();
  nomeFamilia: string = "";
  foto?: string = "";
  convidados: any[] = [];
  membros: Usuario[] = [];
  contas: IContas[] = [];
  submitted: boolean = false;
  fotoCarregando: boolean = false;
  criando: boolean = false;
  private readonly FOTO_MAX_BYTES = 5 * 1024 * 1024;
  private readonly FOTO_MAX_LADO = 512;
  value: string = "";
  message: string = "";
  temFamilia: boolean = false;
  ehAdminFamilia: boolean = false;
  selecionadosParaRemover: string[] = [];
  removendo: boolean = false;
  membroParaPromover: Usuario | null = null;
  promovendo: boolean = false;
  familiaId: number | null = null;
  criadorId: number | null = null;
  valueMembro: string = "";
  modalAdicionarAberto: boolean = false;
  modalRemoverAberto: boolean = false;
  modalPromoverAberto: boolean = false;
  modalRelatorioAberto: boolean = false;
  transacoesDados: ITransacoes[] = [];

  ngOnInit() {
    this.carregarDadosFamilia();
  }

  private carregarDadosFamilia() {
    this.familiaService.buscarUsuariosPorNickname(this.userLogado?.sub || "").subscribe(user => {
      this.familiaId = (user as any).idFamilia || null;
      this.temFamilia = this.familiaId != null;
      this.ehAdminFamilia = !!(user as any).adminFamilia;
      this.cdr.detectChanges();

      if (this.familiaId) {
        this.familiaService.buscarFamiliaPorId(this.familiaId).subscribe({
          next: (res: any) => {
            if (res && res.nome) {
              this.nomeFamilia = res.nome;
              this.criadorId = res.criadorId ?? null;
              this.foto = res.foto || res.fotoFamilia || "";
              this.cdr.detectChanges();
            }
          }
        });

        this.familiaService.buscarMembrosPorFamilia(this.familiaId).subscribe({
          next: (res: Usuario[]) => {
            this.membros = res;
            this.atualizarCalculos();
            this.cdr.detectChanges();
          }
        });

        this.familiaService.buscarTransacoesPorFamilia(this.familiaId).subscribe({
          next: (res: any[]) => {
            this.todasTransacoes = res;
            this.transacoesDados = res;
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
    this.valueMembro = "";
  }
  handleModalRemoverAberto() {
    if (!this.ehAdminFamilia || this.removendo) return;
    this.modalRemoverAberto = !this.modalRemoverAberto;
    this.submitted = false;
    this.valueMembro = "";
    this.selecionadosParaRemover = [];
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
    console.log("Lista de convidados limpa");
  }
  limparNomeConvidado(){
    this.value = "";
    this.message = "";
    this.cdr.detectChanges();
  }
  adicionarNaListaConvidados(nickname:string) {
    if (nickname.trim() === "") {
      this.message = "O nickname não pode ser vazio.";
      this.cdr.detectChanges();
      return;
    }

    if (this.convidados.some(convidado => convidado[0] === nickname)) {
      this.message = "Este usuário já foi adicionado à lista de convidados.";
      this.cdr.detectChanges();
      return;
    }

    if (nickname.trim().toLowerCase() == this.userLogado?.sub?.trim().toLowerCase()) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }

    this.familiaService.verificarUsuarioExistente(nickname).subscribe(existe => {
      if (!existe) {
        this.message = "Usuário não encontrado.";
        this.cdr.detectChanges();
      } else if (nickname === this.userLogado?.sub) {
        this.message = "Você não pode convidar a si mesmo.";
        this.cdr.detectChanges();
      } else {
        this.familiaService.buscarUsuariosPorNickname(nickname).subscribe(user => {
          this.familiaService.usuarioTemFamilia(nickname).subscribe(temFamilia => {
            if (temFamilia) {
              this.message = "Este usuário já pertence a uma família.";
              this.cdr.detectChanges();
              return;
            }
            this.convidados = [...this.convidados, [nickname, user]];
            this.message = "";
            this.value = "";
            this.cdr.detectChanges();
          });
        });
      }
    });
  }
  removerConvidado(nickname:string) {
    this.convidados = this.convidados.filter(convidado => convidado[0] !== nickname);
    console.log("Usuário removido:", nickname);
    this.cdr.detectChanges();
  }
  adicionarMembro(nickname:string) {
    if (!this.ehAdminFamilia) return;
    this.submitted = true;
    if (nickname.trim() === "") {
      this.message = "O nickname não pode ser vazio.";
      this.cdr.detectChanges();
      return;
    }
    if (this.convidados.some(convidado => convidado[0] === nickname)) {
      this.message = "Este usuário já foi adicionado à lista de convidados.";
      this.cdr.detectChanges();
      return;
    }
    if (nickname.trim().toLowerCase() === this.userLogado?.sub?.trim().toLowerCase()) {
      this.message = "Você não pode convidar a si mesmo.";
      this.cdr.detectChanges();
      return;
    }
    this.familiaService.verificarUsuarioExistente(nickname).subscribe(existe => {
      if (!existe) {
        this.message = "Usuário não encontrado.";
        this.cdr.detectChanges();
      }
      else {
        this.familiaService.buscarUsuariosPorNickname(nickname).subscribe(user => {
          this.familiaService.usuarioTemFamilia(nickname).subscribe(temFamilia => {
            if (temFamilia) {
              this.message = "Este usuário já pertence a uma família.";
              this.cdr.detectChanges();
              return;
            }
            this.conviteService.enviarConvite(nickname, this.familiaId!).subscribe({
              next: () => {
                this.sucessoAoSalvar("Convite enviado com sucesso!");
                this.handleModalAdicionarAberto();
                this.message = "";
                this.value = "";
                this.submitted = false;
                this.cdr.detectChanges();
              },
              error: (erro: HttpErrorResponse) => {
                this.message = erro.error?.message || "Erro ao enviar convite.";
                this.cdr.detectChanges();
              }
            });
          });
        });
      }
    });
  }
  /** Membros que podem ser removidos: todos, exceto o próprio usuário logado e o criador da família. */
  get membrosRemoviveis(): Usuario[] {
    const eu = (this.userLogado?.sub || '').trim().toLowerCase();
    return this.membros.filter(m =>
      (m.username || '').trim().toLowerCase() !== eu && !this.ehCriador(m));
  }

  /** Relatório da família: disponível apenas para administradores da família. */
  abrirRelatorio() {
    if (!this.ehAdminFamilia) return;
    this.modalRelatorioAberto = true;
  }

  ehCriador(membro: Usuario): boolean {
    return this.criadorId != null && membro.id === this.criadorId;
  }

  get todosSelecionados(): boolean {
    return this.membrosRemoviveis.length > 0
      && this.selecionadosParaRemover.length === this.membrosRemoviveis.length;
  }

  estaSelecionado(username: string): boolean {
    return this.selecionadosParaRemover.includes(username);
  }

  alternarSelecao(username: string) {
    this.selecionadosParaRemover = this.estaSelecionado(username)
      ? this.selecionadosParaRemover.filter(u => u !== username)
      : [...this.selecionadosParaRemover, username];
  }

  alternarTodos() {
    this.selecionadosParaRemover = this.todosSelecionados
      ? []
      : this.membrosRemoviveis.map(m => m.username);
  }

  removerSelecionados() {
    if (!this.ehAdminFamilia || this.removendo || !this.familiaId) return;
    const eu = (this.userLogado?.sub || '').trim().toLowerCase();
    const removiveis = new Set(this.membrosRemoviveis.map(m => m.username));
    const alvos = this.selecionadosParaRemover.filter(u => u.trim().toLowerCase() !== eu && removiveis.has(u));
    if (alvos.length === 0) return;

    const familiaId = this.familiaId;
    this.removendo = true;
    this.cdr.detectChanges();

    // Em sequência (e não em paralelo): o backend promove um novo admin ao remover o último admin.
    from(alvos).pipe(
      concatMap(username =>
        this.familiaService.removerUsuarioDaFamilia(familiaId, username).pipe(
          map(() => ({ username, ok: true })),
          catchError((erro: HttpErrorResponse) => {
            console.error(erro);
            return of({ username, ok: false });
          })
        )
      ),
      toArray()
    ).subscribe(resultados => {
      const removidos = resultados.filter(r => r.ok).length;
      const falhas = resultados.length - removidos;

      this.removendo = false;
      this.selecionadosParaRemover = [];
      this.modalRemoverAberto = false;

      if (falhas === 0) {
        this.sucessoAoSalvar(removidos === 1 ? "Membro removido da família com sucesso!" : `${removidos} membros removidos da família com sucesso!`);
      } else if (removidos === 0) {
        this.messageService.add({ severity: 'error', summary: 'Não foi possível remover os membros selecionados.', life: 3000 });
      } else {
        this.messageService.add({ severity: 'warn', summary: `${removidos} removido(s); ${falhas} não puderam ser removidos.`, life: 4000 });
      }

      this.carregarDadosFamilia();
      this.cdr.detectChanges();
    });
  }
  criarFamilia() {
    this.submitted = true;
    if (this.criando || this.fotoCarregando) return;
    if (!this.nomeFamilia.trim()) return;
    if (this.convidados.length === 0) {
        this.message = "Adicione pelo menos um convidado para criar a família.";
        this.cdr.detectChanges();
        return;
    }
    this.criando = true;
    this.familiaService.criarFamilia(this.nomeFamilia.trim(), this.foto || undefined).subscribe({
      next: (familiaCriada) => {
        const familiaId = familiaCriada.id;
        const convidados = this.convidados.map(([nickname]) => nickname);

        forkJoin(
          convidados.map(nickname =>
            this.conviteService.enviarConvite(nickname, familiaId)
          )
        ).subscribe({
          next: () => {
            this.criando = false;
            this.sucessoAoSalvar("Família criada e convites enviados com sucesso!");
            this.resetarFormulario();
          },
          error: () => {
            this.criando = false;
            this.sucessoAoSalvar("Família criada com sucesso!");
            this.resetarFormulario();
          }
        });
      },
      error: (erro: HttpErrorResponse) => {
        this.criando = false;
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
  buscarPorDescricao(descricao: string): void {
    if (!descricao || descricao.trim() === '') {
      this.transacoesDados = this.todasTransacoes;
      this.cdr.detectChanges();
      return;
    }
    this.familiaService.buscarTransacoesFamiliaPorDescricao(this.familiaId!, descricao).subscribe({
      next: (res: ITransacoes[]) => {
        this.transacoesDados = res;
        this.cdr.detectChanges();
      },
      error: () => {
        const termo = descricao.toLowerCase();
        this.transacoesDados = this.todasTransacoes.filter(t =>
          (t.descricao && t.descricao.toLowerCase().includes(termo)) ||
          (t.categoria && String(t.categoria).toLowerCase().includes(termo)) ||
          (t.membroUsername && t.membroUsername.toLowerCase().includes(termo)) ||
          (t.membroNome && t.membroNome.toLowerCase().includes(termo))
        );
        this.cdr.detectChanges();
      }
    });
  }
  private erroAoSalvar(mensagem: string, erro: any) {
    console.error(erro);
    this.messageService.add({ severity: 'error', summary: mensagem, life: 2000 });
  }
  private sucessoAoSalvar(messagem: string) {
    this.messageService.add({ severity: 'success', summary: messagem, life: 2000 });
  }
}