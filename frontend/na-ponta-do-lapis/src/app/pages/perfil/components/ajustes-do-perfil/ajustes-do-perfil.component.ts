import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, of, switchMap } from 'rxjs';
import { PrimeNGModuleModule } from '../../../../shared/primeNg.module';
import { BotoesAcaoComponent } from '../botoes-acao/botoes-acao.component';
import { FormularioSecaoComponent, CampoFormulario } from '../formulario-secao/formulario-secao.component';
import { IntegracoesPerfilComponent } from '../integracoes-perfil/integracoes-perfil.component';
import { ConquistasPerfilComponent } from '../conquistas-perfil/conquistas-perfil.component';
import { IconeBandeiraComponent } from '../../../../shared/components/icone-bandeira/icone-bandeira.component';
import { ForcaSenhaComponent } from '../../../../shared/components/forca-senha/forca-senha.component';
import { UsuarioService } from '../../service/perfil.services';
import { AuthService } from '../../../../auth/service/auth.service';
import { ChangeDetectorRef } from '@angular/core';
import { StorageService } from '../../../../auth/service/storage.service';
import { MessageService } from 'primeng/api';
import { PreferenciaMoedaService, OpcaoMoeda } from '../../../../shared/service/preferencia-moeda.service';
import { Usuario } from '../../../../model/IUsuario.models';

@Component({
  selector: 'app-ajustes-do-perfil',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, PrimeNGModuleModule, FormularioSecaoComponent, BotoesAcaoComponent, IntegracoesPerfilComponent, ConquistasPerfilComponent, IconeBandeiraComponent, ForcaSenhaComponent],
  templateUrl: './ajustes-do-perfil.component.html'
})
export class AjustesPerfilComponent implements OnInit {
  public perfilForm!: FormGroup;
  public abaAtiva: 'dados' | 'conquistas' | 'open-finance' | 'ia' = 'dados';
  public moedaOriginalUsuario: string = 'BRL';
  public usuarioLogado: Usuario | null = null;

  // Controle de modo de edição (dados e senha iniciam recolhidos/em modo de leitura)
  public editandoDados: boolean = false;
  public editandoSenha: boolean = false;
  public usernameStatus: 'idle' | 'checking' | 'available' | 'unavailable' | 'invalid' = 'idle';
  public usernameFeedback: string = '';
  private readonly destroyRef = inject(DestroyRef);

  public camposDetalhes: CampoFormulario[] = [];
  public camposSenha: CampoFormulario[] = [];

  get opcoesMoeda(): OpcaoMoeda[] {
    return this.preferenciaMoedaService.opcoesMoeda;
  }

  get podeAbrirConfirmacao(): boolean {
    const valores = this.perfilForm?.value ?? {};
    
    // Validação da alteração de senha (3 campos: senhaAtual, novaSenha, confirmarNovaSenha)
    if (this.editandoSenha) {
      const camposSenha = [valores.senhaAtual, valores.novaSenha, valores.confirmarNovaSenha];
      const preencheuAlgum = camposSenha.some(this.temTexto);
      if (preencheuAlgum) {
        return camposSenha.every(this.temTexto)
          && valores.novaSenha === valores.confirmarNovaSenha
          && valores.novaSenha.length >= 8;
      }
    }

    const alterouMoeda = valores.moedaPadrao && valores.moedaPadrao !== this.moedaOriginalUsuario;
    const alterouNome = this.editandoDados && valores.nome?.trim() && valores.nome?.trim() !== this.usuarioLogado?.nome;
    const alterouUsername = this.editandoDados && valores.username?.trim() && valores.username?.trim() !== this.usuarioLogado?.username;
    const alterouEmail = this.editandoDados && valores.email?.trim() && valores.email?.trim() !== this.usuarioLogado?.email;

    if (alterouUsername && (this.usernameStatus === 'unavailable' || this.usernameStatus === 'invalid' || this.usernameStatus === 'checking')) {
      return false;
    }

    return !!alterouNome || !!alterouUsername || !!alterouEmail || !!alterouMoeda || this.editandoSenha;
  }

  get temAlteracoesPendentes(): boolean {
    const valores = this.perfilForm?.value ?? {};
    const alterouNome = this.editandoDados && valores.nome?.trim() && valores.nome?.trim() !== this.usuarioLogado?.nome;
    const alterouUsername = this.editandoDados && valores.username?.trim() && valores.username?.trim() !== this.usuarioLogado?.username;
    const alterouEmail = this.editandoDados && valores.email?.trim() && valores.email?.trim() !== this.usuarioLogado?.email;
    const alterouMoeda = valores.moedaPadrao && valores.moedaPadrao !== this.moedaOriginalUsuario;
    
    const alterouSenha = this.editandoSenha && (
      this.temTexto(valores.senhaAtual) || 
      this.temTexto(valores.novaSenha) || 
      this.temTexto(valores.confirmarNovaSenha)
    );

    return !!alterouNome || !!alterouUsername || !!alterouEmail || !!alterouMoeda || !!alterouSenha;
  }

  private readonly temTexto = (valor: unknown): boolean =>
    typeof valor === 'string' && valor.trim() !== '';

  constructor(
    private fb: FormBuilder,
    private usuarioService: UsuarioService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService,
    private preferenciaMoedaService: PreferenciaMoedaService
  ) {
    this.inicializarFormulario();
    this.configurarVerificacaoUsername();
  }

  ngOnInit(): void {
    this.carregarDadosIniciais();
    this.route.queryParams.subscribe((params) => {
      if (params['aba'] === 'conquistas' || params['tab'] === 'conquistas') {
        this.abaAtiva = 'conquistas';
        this.cdr.detectChanges();
      } else if (params['aba'] === 'ia' || params['secao'] === 'ia' || params['subaba'] === 'ia') {
        this.abaAtiva = 'ia';
        this.cdr.detectChanges();
      } else if (params['aba'] === 'open-finance' || params['aba'] === 'integracoes' || params['tab'] === 'integracoes' || params['secao'] === 'bancos' || params['secao'] === 'openfinance') {
        this.abaAtiva = 'open-finance';
        this.cdr.detectChanges();
      }
    });
  }

  private inicializarFormulario(): void {
    const moedaInicial = this.preferenciaMoedaService.obterMoedaAtiva();
    this.moedaOriginalUsuario = moedaInicial;
    this.perfilForm = this.fb.group({
      nome: [''],
      username: [''],
      email: [''],
      senhaAtual: [''],
      novaSenha: [''],
      confirmarNovaSenha: [''],
      moedaPadrao: [moedaInicial]
    });

    this.configurarCamposEstaticos();
  }

  public iniciarEdicaoDados(): void {
    this.editandoDados = true;
    this.usernameStatus = 'idle';
    this.usernameFeedback = '';
    this.perfilForm.patchValue({
      nome: this.usuarioLogado?.nome || '',
      username: this.usuarioLogado?.username || '',
      email: this.usuarioLogado?.email || ''
    }, { emitEvent: false });
    this.configurarCamposEstaticos(this.usuarioLogado?.nome, this.usuarioLogado?.username, this.usuarioLogado?.email);
    this.cdr.detectChanges();
  }

  public cancelarEdicaoDados(): void {
    this.editandoDados = false;
    this.usernameStatus = 'idle';
    this.usernameFeedback = '';
    this.perfilForm.patchValue({
      nome: this.usuarioLogado?.nome || '',
      username: this.usuarioLogado?.username || '',
      email: this.usuarioLogado?.email || ''
    }, { emitEvent: false });
    this.cdr.detectChanges();
  }

  public alternarEdicaoSenha(): void {
    this.editandoSenha = !this.editandoSenha;
    if (!this.editandoSenha) {
      this.perfilForm.patchValue({
        senhaAtual: '',
        novaSenha: '',
        confirmarNovaSenha: ''
      });
    }
    this.cdr.detectChanges();
  }

  public selecionarMoedaPadrao(codigo: string): void {
    this.perfilForm.get('moedaPadrao')?.setValue(codigo);
    this.perfilForm.markAsDirty();
    this.cdr.detectChanges();
  }

  public obterSimboloMoeda(moeda?: string): string {
    return this.preferenciaMoedaService.obterSimboloMoeda(moeda);
  }

  public descartarAlteracoes(): void {
    this.editandoDados = false;
    this.editandoSenha = false;
    this.usernameStatus = 'idle';
    this.usernameFeedback = '';
    this.perfilForm.reset({
      nome: this.usuarioLogado?.nome || '',
      username: this.usuarioLogado?.username || '',
      email: this.usuarioLogado?.email || '',
      senhaAtual: '',
      novaSenha: '',
      confirmarNovaSenha: '',
      moedaPadrao: this.moedaOriginalUsuario
    }, { emitEvent: false });
    this.configurarCamposEstaticos(this.usuarioLogado?.nome, this.usuarioLogado?.username, this.usuarioLogado?.email);
    this.messageService.add({
      severity: 'info',
      summary: 'Alterações descartadas',
      detail: 'O formulário foi restaurado com os dados originais.',
      life: 2500
    });
    this.cdr.detectChanges();
  }

  private configurarCamposEstaticos(nome = '', username = '', email = ''): void {
    this.camposDetalhes = [
      { 
        key: 'nome', 
        label: 'Nome completo', 
        placeholder: nome?.trim() || 'Digite seu nome completo',
        icon: 'pi pi-user'
      },
      { 
        key: 'username', 
        label: 'Nome de usuário', 
        placeholder: username?.trim() || 'Ex: lucaasshq',
        icon: 'pi pi-at'
      },
      { 
        key: 'email', 
        label: 'E-mail de acesso', 
        placeholder: email?.trim() || 'Digite seu e-mail',
        type: 'email',
        icon: 'pi pi-envelope',
        colSpan: 2
      }
    ];

    // Exatamente 3 campos para alteração de senha:
    // Linha 1: Senha atual (largura completa)
    // Linha 2: Nova senha e Confirmar nova senha lado a lado
    this.camposSenha = [
      { 
        key: 'senhaAtual', 
        label: 'Senha atual', 
        placeholder: 'Digite sua senha atual ou temporária...', 
        type: 'password',
        icon: 'pi pi-lock',
        colSpan: 2
      },
      { 
        key: 'novaSenha', 
        label: 'Nova senha', 
        placeholder: 'Mínimo de 8 caracteres...', 
        type: 'password',
        icon: 'pi pi-key',
        colSpan: 1
      },
      { 
        key: 'confirmarNovaSenha', 
        label: 'Confirmar nova senha', 
        placeholder: 'Repita a nova senha...', 
        type: 'password',
        icon: 'pi pi-key',
        colSpan: 1
      }
    ];
  }

  private carregarDadosIniciais(): void {
    this.usuarioService.obterPerfilCompleto().subscribe({
      next: (usuario) => {
        this.usuarioLogado = usuario;
        if (usuario.moedaPadrao) {
          this.moedaOriginalUsuario = usuario.moedaPadrao;
          this.perfilForm.get('moedaPadrao')?.setValue(usuario.moedaPadrao);
          this.preferenciaMoedaService.definirMoedaPadrao(usuario.moedaPadrao);
        }
        this.perfilForm.patchValue({
          nome: usuario.nome || '',
          username: usuario.username || '',
          email: usuario.email || ''
        }, { emitEvent: false });
        this.configurarCamposEstaticos(usuario.nome, usuario.username, usuario.email);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao alimentar tela de ajustes:', err);
      }
    });
  }

  private atualizarStatusCampoUsername(
    status: 'idle' | 'checking' | 'available' | 'unavailable' | 'invalid',
    feedback: string
  ): void {
    this.usernameStatus = status;
    this.usernameFeedback = feedback;
    const campo = this.camposDetalhes.find((c) => c.key === 'username');
    if (campo) {
      campo.statusTipo = status;
      campo.statusMensagem = feedback;
    }
    this.cdr.detectChanges();
  }

  private configurarVerificacaoUsername(): void {
    const control = this.perfilForm.get('username');
    if (!control) return;

    control.valueChanges
      .pipe(
        debounceTime(450),
        distinctUntilChanged(),
        switchMap((valor) => {
          const limpo = typeof valor === 'string' ? valor.trim() : '';
          const atual = (this.usuarioLogado?.username || '').trim();
          if (!this.editandoDados || !limpo || limpo.toLowerCase() === atual.toLowerCase()) {
            this.atualizarStatusCampoUsername('idle', '');
            return of(null);
          }
          if (limpo.length < 4) {
            this.atualizarStatusCampoUsername('invalid', 'Use pelo menos 4 caracteres.');
            return of(null);
          }
          if (limpo.length > 30) {
            this.atualizarStatusCampoUsername('invalid', 'Use no máximo 30 caracteres.');
            return of(null);
          }
          if (!/^[a-zA-Z0-9._-]+$/.test(limpo)) {
            this.atualizarStatusCampoUsername(
              'invalid',
              'Use apenas letras, números, ponto (.), underline (_) ou hífen (-), sem espaços.'
            );
            return of(null);
          }

          this.atualizarStatusCampoUsername('checking', 'Verificando disponibilidade...');
          return this.authService.checkUsername(limpo).pipe(catchError(() => of(null)));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        if (!res) return;
        if (!res.valido) {
          this.atualizarStatusCampoUsername('invalid', res.mensagem);
        } else if (res.disponivel) {
          this.atualizarStatusCampoUsername('available', res.mensagem);
        } else {
          this.atualizarStatusCampoUsername('unavailable', res.mensagem);
        }
      });
  }

  public emailFoiAlterado(): boolean {
    if (!this.editandoDados) return false;
    const emailAtual = (this.perfilForm?.get('email')?.value || '').trim().toLowerCase();
    const emailOriginal = (this.usuarioLogado?.email || '').trim().toLowerCase();
    return emailAtual.length > 0 && emailAtual !== emailOriginal;
  }

  public salvarMudancas(): void {
    const valoresFormulario = this.perfilForm.value;
    const dadosParciaisPatch: any = {};

    // 1. Verifica se o nome foi alterado
    if (this.editandoDados && valoresFormulario.nome && valoresFormulario.nome.trim() !== '') {
      if (valoresFormulario.nome.trim() !== this.usuarioLogado?.nome) {
        dadosParciaisPatch.nome = valoresFormulario.nome.trim();
      }
    }

    // 1.5 Verifica se o username foi alterado
    if (this.editandoDados && valoresFormulario.username && valoresFormulario.username.trim() !== '') {
      const novoUsername = valoresFormulario.username.trim();
      if (novoUsername !== this.usuarioLogado?.username) {
        if (this.usernameStatus === 'unavailable' || this.usernameStatus === 'invalid' || this.usernameStatus === 'checking') {
          this.messageService.add({
            severity: 'error',
            summary: 'Nome de usuário inválido',
            detail: this.usernameFeedback || 'Escolha um nome de usuário válido e disponível.',
            life: 3500
          });
          return;
        }
        dadosParciaisPatch.username = novoUsername;
      }
    }

    // 2. Verifica se o e-mail foi alterado (exige senha atual)
    if (this.editandoDados && valoresFormulario.email && valoresFormulario.email.trim() !== '') {
      if (valoresFormulario.email.trim() !== this.usuarioLogado?.email) {
        if (!this.temTexto(valoresFormulario.senhaAtual)) {
          this.messageService.add({
            severity: 'error',
            summary: 'Senha obrigatória',
            detail: 'Informe sua senha atual para alterar o e-mail.',
            life: 3500
          });
          return;
        }
        dadosParciaisPatch.email = valoresFormulario.email.trim();
        dadosParciaisPatch.senhaAtual = valoresFormulario.senhaAtual;
      }
    }

    // 3. Verifica se a moeda padrão foi alterada
    if (valoresFormulario.moedaPadrao && valoresFormulario.moedaPadrao !== this.moedaOriginalUsuario) {
      dadosParciaisPatch.moedaPadrao = valoresFormulario.moedaPadrao;
    }

    // 4. Validação e inclusão da senha se a seção de senha estiver aberta e preenchida
    if (this.editandoSenha) {
      const camposSenha = [
        valoresFormulario.senhaAtual,
        valoresFormulario.novaSenha,
        valoresFormulario.confirmarNovaSenha
      ];
      const alterandoSenha = camposSenha.some(this.temTexto);

      if (alterandoSenha) {
        if (!camposSenha.every(this.temTexto)) {
          this.messageService.add({
            severity: 'error',
            summary: 'Dados incompletos',
            detail: 'Preencha a senha atual e a nova senha para atualizar.',
            life: 3000
          });
          return;
        }

        if (valoresFormulario.novaSenha !== valoresFormulario.confirmarNovaSenha) {
          this.messageService.add({
            severity: 'error',
            summary: 'Erro na nova senha',
            detail: 'A nova senha e a confirmação não conferem.',
            life: 3000
          });
          return;
        }

        if (valoresFormulario.novaSenha.length < 8) {
          this.messageService.add({
            severity: 'error',
            summary: 'Senha curta',
            detail: 'A nova senha deve ter no mínimo 8 caracteres.',
            life: 3000
          });
          return;
        }

        dadosParciaisPatch.senhaAtual = valoresFormulario.senhaAtual;
        dadosParciaisPatch.senha = valoresFormulario.novaSenha;
      }
    }

    // Se nenhum campo foi alterado, emite aviso
    if (Object.keys(dadosParciaisPatch).length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Nenhuma alteração',
        detail: 'Altere pelo menos um campo ou a moeda para salvar.',
        life: 3000
      });
      return;
    }

    // Dispara a requisição PATCH para /usuario/me
    this.usuarioService.atualizarParcial(dadosParciaisPatch).subscribe({
      next: (res: any) => {
        if (res.token) {
          StorageService.salvarToken(res.token);
        }

        const usuario = res.usuario ?? res;
        this.usuarioLogado = usuario;

        if (dadosParciaisPatch.moedaPadrao) {
          this.moedaOriginalUsuario = dadosParciaisPatch.moedaPadrao;
          this.preferenciaMoedaService.definirMoedaPadrao(dadosParciaisPatch.moedaPadrao);
        }

        this.editandoDados = false;
        this.editandoSenha = false;
        this.usernameStatus = 'idle';
        this.usernameFeedback = '';
        this.perfilForm.patchValue({
          nome: usuario.nome || '',
          username: usuario.username || '',
          email: usuario.email || '',
          senhaAtual: '',
          novaSenha: '',
          confirmarNovaSenha: ''
        }, { emitEvent: false });
        this.configurarCamposEstaticos(usuario.nome, usuario.username, usuario.email);
        this.cdr.detectChanges();

        if (res.emailConfirmacaoPendente) {
          this.messageService.add({
            severity: 'info',
            summary: 'Confirme seu novo e-mail',
            detail: `Enviamos um link de confirmação para ${usuario.emailPendente}. Seu e-mail atual permanece ativo até a confirmação.`,
            life: 6000
          });
          return;
        }

        this.messageService.add({
          severity: 'success',
          summary: 'Alterações salvas com sucesso',
          detail: dadosParciaisPatch.moedaPadrao ? `Moeda padrão atualizada para ${dadosParciaisPatch.moedaPadrao}.` : undefined,
          life: 2000
        });
        setTimeout(() => window.location.reload(), 1500);
      },
      error: (err) => {
        console.error('Erro ao salvar via PATCH:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Erro ao salvar alterações',
          detail: typeof err.error === 'string'
            ? err.error
            : err.error?.message || 'Não foi possível atualizar o perfil.',
          life: 4000
        });
      }
    });
  }

  public cancelandoEmailPendente: boolean = false;

  public cancelarAlteracaoEmailPendente(): void {
    if (this.cancelandoEmailPendente) return;
    this.cancelandoEmailPendente = true;
    this.usuarioService.cancelarEmailPendente().subscribe({
      next: (usuario) => {
        this.cancelandoEmailPendente = false;
        this.usuarioLogado = usuario;
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'info',
          summary: 'Alteração cancelada',
          detail: 'A troca de e-mail pendente foi cancelada.',
          life: 3000
        });
      },
      error: (err) => {
        this.cancelandoEmailPendente = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erro ao cancelar',
          detail: err?.error?.message || 'Não foi possível cancelar a troca de e-mail.',
          life: 3500
        });
      }
    });
  }

  public exibirModalExclusaoConta: boolean = false;
  public confirmacaoExclusaoTexto: string = '';
  public excluindoConta: boolean = false;

  public abrirModalExclusaoConta(): void {
    this.confirmacaoExclusaoTexto = '';
    this.exibirModalExclusaoConta = true;
  }

  public confirmarExclusaoConta(): void {
    if (this.excluindoConta || this.confirmacaoExclusaoTexto.trim().toUpperCase() !== 'EXCLUIR') {
      return;
    }
    this.excluindoConta = true;
    this.usuarioService.excluirMinhaConta().subscribe({
      next: () => {
        this.excluindoConta = false;
        this.exibirModalExclusaoConta = false;
        StorageService.logout();
        this.messageService.add({
          severity: 'success',
          summary: 'Conta excluída',
          detail: 'Seus dados pessoais e financeiros foram removidos.',
          life: 2500
        });
        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 800);
      },
      error: (err) => {
        this.excluindoConta = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Erro ao excluir conta',
          detail: err?.error?.message || 'Não foi possível concluir a exclusão da sua conta.',
          life: 4000
        });
      }
    });
  }
}
