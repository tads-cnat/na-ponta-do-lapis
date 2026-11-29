import { Component, OnInit, ChangeDetectorRef, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageService } from 'primeng/api';
import { IntegracoesService } from '../../../../service/integracoes.service';
import { ConsultorService } from '../../../../shared/service/consultor.service';
import { IconeBancoComponent } from '../../../../shared/components/icone-banco/icone-banco.component';
import { mapearNomeBanco } from '../../../../shared/utils/banco-icon.helper';
import {
  IChaveIaRequest,
  IChaveIaResponse,
  IOpenFinanceConectarRequest,
  IOpenFinanceItem,
  IOpenFinanceStatus,
  ProvedorIa
} from '../../../../model/IIntegracoes.models';

import { AutorizacaoDados, AutorizacaoDadosComponent } from '../../../../shared/components/autorizacao-dados/autorizacao-dados.component';
import { MascoteLoginComponent } from '../../../../auth/components/mascote-login/mascote-login.component';

@Component({
  selector: 'app-integracoes-perfil',
  standalone: true,
  imports: [AutorizacaoDadosComponent, CommonModule, FormsModule, ReactiveFormsModule, TooltipModule, DialogModule, ButtonModule, ToggleSwitchModule, IconeBancoComponent, MascoteLoginComponent],
  templateUrl: './integracoes-perfil.component.html',
  styleUrl: './integracoes-perfil.component.css'
})
export class IntegracoesPerfilComponent implements OnInit {
  // Open Finance
  public openFinanceStatus: IOpenFinanceStatus | null = null;
  public openFinanceForm!: FormGroup;
  public carregandoOpenFinance = false;
  public sincronizandoOpenFinance = false;
  public openFinanceMensagem: { tipo: 'sucesso' | 'erro'; texto: string } | null = null;
  public mostrarTutorialConectado = false;
  public autorizacaoDados: AutorizacaoDados | null = null;

  // Itens Bancários Conectados
  public itensConectados: IOpenFinanceItem[] = [];
  public carregandoItens = false;
  public novoItemId = '';
  public salvandoItem = false;

  // Chaves de IA
  public chavesIa: IChaveIaResponse[] = [];
  public carregandoChavesIa = false;
  public modalNovaChaveAberta = false;
  public novaChaveForm!: FormGroup;
  public salvandoChaveIa = false;
  public chaveIaMensagem: { tipo: 'sucesso' | 'erro'; texto: string } | null = null;

  // Modal de confirmação padronizado (substitui confirm() nativo do navegador)
  public confirmacaoModal: {
    titulo: string;
    mensagem: string;
    labelConfirmar: string;
    acao: () => void;
  } | null = null;
  public executandoConfirmacao = false;

  // Seção exibida (controlada pelas abas principais do Perfil)
  @Input() public subabaAtiva: 'bancos' | 'ia' = 'bancos';

  public provedoresDisponiveis: { valor: ProvedorIa; label: string }[] = [
    { valor: 'GEMINI', label: 'Google Gemini' },
    { valor: 'CLAUDE', label: 'Anthropic Claude' },
    { valor: 'OPENAI', label: 'OpenAI (GPT)' },
    { valor: 'DEEPSEEK', label: 'DeepSeek' },
    { valor: 'GROQ', label: 'Groq (Llama / Mixtral)' }
  ];

  constructor(
    private integracoesService: IntegracoesService,
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private messageService: MessageService,
    public consultorService: ConsultorService
  ) {}

  public fecharConfirmacaoModal(): void {
    if (this.executandoConfirmacao) return;
    this.confirmacaoModal = null;
  }

  public executarConfirmacaoModal(): void {
    const modal = this.confirmacaoModal;
    if (!modal || this.executandoConfirmacao) return;
    this.confirmacaoModal = null;
    modal.acao();
  }

  ngOnInit(): void {
    this.inicializarFormularios();
    if (this.subabaAtiva === 'bancos') {
      this.carregarOpenFinance();
    } else {
      this.carregarChavesIa();
    }
  }

  private inicializarFormularios(): void {
    this.openFinanceForm = this.fb.group({
      clientId: ['', [Validators.required]],
      clientSecret: ['', [Validators.required]],
      itemIds: ['']
    });

    this.novaChaveForm = this.fb.group({
      apelido: ['', [Validators.required, Validators.maxLength(50)]],
      provedor: ['GEMINI', [Validators.required]],
      apiKey: ['', [Validators.required]],
      padrao: [false]
    });
  }

  // --- Open Finance ---
  public carregarOpenFinance(): void {
    this.carregandoOpenFinance = true;
    this.integracoesService.obterStatusOpenFinance().subscribe({
      next: (status) => {
        this.openFinanceStatus = status;
        this.carregandoOpenFinance = false;
        if (status.conectado) {
          this.carregarItensConectados();
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao carregar status do Open Finance:', err);
        this.carregandoOpenFinance = false;
        this.cdr.detectChanges();
      }
    });
  }

  public carregarItensConectados(): void {
    this.carregandoItens = true;
    this.integracoesService.listarItensOpenFinance().subscribe({
      next: (itens) => {
        this.itensConectados = itens;
        this.carregandoItens = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao listar itens conectados:', err);
        this.carregandoItens = false;
        this.cdr.detectChanges();
      }
    });
  }

  public getNomeBancoFormatado(nome?: string): string {
    return mapearNomeBanco(nome).nomeExibicao;
  }

  public salvarNovoItemPorId(): void {
    const itemId = this.novoItemId.trim();
    if (!itemId || this.salvandoItem || this.autorizacaoDados) return;

    this.autorizacaoDados = {
      titulo: 'Autorizar vínculo bancário',
      descricao: 'O Na Ponta do Lápis usará o Item ID para importar dados das contas, saldos e movimentações desse banco via Pluggy e mantê-los atualizados enquanto o vínculo estiver ativo.',
      autorizar: () => this.adicionarItemOpenFinance(itemId),
    };
  }

  private adicionarItemOpenFinance(itemId: string): void {
    this.salvandoItem = true;
    this.openFinanceMensagem = null;

    this.integracoesService.adicionarItemOpenFinance(itemId).subscribe({
      next: (status) => {
        this.openFinanceStatus = status;
        this.salvandoItem = false;
        this.novoItemId = '';
        this.openFinanceMensagem = {
          tipo: 'sucesso',
          texto: 'Banco adicionado com sucesso! Contas e lançamentos sincronizados.'
        };
        this.carregarItensConectados();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao adicionar item por ID:', err);
        this.salvandoItem = false;
        const msg = err.error?.message || 'Item ID não encontrado na sua conta Pluggy. Verifique no Meu Pluggy.';
        this.openFinanceMensagem = { tipo: 'erro', texto: msg };
        this.cdr.detectChanges();
      }
    });
  }

  public removerItemConectado(item: IOpenFinanceItem): void {
    this.confirmacaoModal = {
      titulo: 'Desvincular banco',
      mensagem: `Deseja desvincular a conexão com "${item.nomeInstituicao}"?`,
      labelConfirmar: 'Desvincular',
      acao: () => {
        this.integracoesService.removerItemOpenFinance(item.itemId).subscribe({
          next: () => {
            const texto = `Conexão com "${item.nomeInstituicao}" desvinculada.`;
            this.openFinanceMensagem = { tipo: 'sucesso', texto };
            this.messageService.add({ severity: 'success', summary: 'Banco desvinculado', detail: texto, life: 3500 });
            this.carregarItensConectados();
            this.executarSincronizacaoOpenFinance();
          },
          error: (err) => {
            console.error('Erro ao remover item:', err);
            const texto = 'Não foi possível desvincular a conexão.';
            this.openFinanceMensagem = { tipo: 'erro', texto };
            this.messageService.add({ severity: 'error', summary: 'Erro', detail: texto, life: 4000 });
          }
        });
      }
    };
  }

  public conectarOpenFinance(): void {
    if (this.openFinanceForm.invalid) {
      this.openFinanceForm.markAllAsTouched();
      return;
    }

    if (this.carregandoOpenFinance || this.autorizacaoDados) return;

    const payload = this.openFinanceForm.value;
    this.autorizacaoDados = {
      titulo: 'Autorizar integração bancária',
      descricao: 'O Na Ponta do Lápis usará suas credenciais da Pluggy para acessar dados das contas, saldos e movimentações dos bancos vinculados. A importação é periódica enquanto a integração estiver ativa e pode ser interrompida em Perfil, na seção Integrações.',
      autorizar: () => this.enviarConexaoOpenFinance(payload),
    };
  }

  private enviarConexaoOpenFinance(payload: IOpenFinanceConectarRequest): void {
    this.carregandoOpenFinance = true;
    this.openFinanceMensagem = null;
    this.integracoesService.conectarOpenFinance(payload).subscribe({
      next: (status) => {
        this.openFinanceStatus = status;
        this.openFinanceForm.reset();
        this.carregarItensConectados();
        this.openFinanceMensagem = {
          tipo: 'sucesso',
          texto: 'Pluggy conectada com sucesso! Suas contas e transações foram sincronizadas.'
        };
        this.carregandoOpenFinance = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao conectar Open Finance:', err);
        const msg = err.error?.message || 'Falha ao autenticar com as credenciais informadas. Verifique seu Client ID e Client Secret.';
        this.openFinanceMensagem = { tipo: 'erro', texto: msg };
        this.carregandoOpenFinance = false;
        this.cdr.detectChanges();
      }
    });
  }

  public sincronizarAgora(): void {
    this.executarSincronizacaoOpenFinance();
  }

  private executarSincronizacaoOpenFinance(): void {
    if (!this.openFinanceStatus?.conectado || this.sincronizandoOpenFinance) {
      return;
    }

    this.sincronizandoOpenFinance = true;
    this.openFinanceMensagem = null;

    this.integracoesService.sincronizarOpenFinanceManual().subscribe({
      next: (status) => {
        this.openFinanceStatus = status;
        this.carregarItensConectados();
        this.openFinanceMensagem = {
          tipo: 'sucesso',
          texto: 'Sincronização manual concluída! Contas e lançamentos atualizados.'
        };
        this.sincronizandoOpenFinance = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro na sincronização manual:', err);
        const msg = err.error?.message || err.error || 'Limite diário de sincronizações manuais atingido ou erro de conexão.';
        this.openFinanceMensagem = { tipo: 'erro', texto: typeof msg === 'string' ? msg : 'Erro ao sincronizar.' };
        this.sincronizandoOpenFinance = false;
        this.cdr.detectChanges();
      }
    });
  }

  public desconectarOpenFinance(): void {
    this.confirmacaoModal = {
      titulo: 'Desconectar Open Finance',
      mensagem: 'Deseja realmente desconectar a integração com a Pluggy? Suas contas e transações já registradas serão preservadas.',
      labelConfirmar: 'Desconectar',
      acao: () => {
        this.carregandoOpenFinance = true;
        this.openFinanceMensagem = null;

        this.integracoesService.desconectarOpenFinance().subscribe({
          next: () => {
            this.openFinanceStatus = {
              conectado: false,
              ultimaSincronizacao: null,
              syncsRestantesHoje: 5,
              limiteDiario: 5,
              totalContasSincronizadas: 0
            };
            this.itensConectados = [];
            this.openFinanceMensagem = {
              tipo: 'sucesso',
              texto: 'Integração desconectada com sucesso.'
            };
            this.messageService.add({ severity: 'success', summary: 'Desconectado', detail: 'Integração com a Pluggy encerrada.', life: 3500 });
            this.carregandoOpenFinance = false;
            this.cdr.detectChanges();
          },
          error: (err) => {
            console.error('Erro ao desconectar:', err);
            this.openFinanceMensagem = { tipo: 'erro', texto: 'Não foi possível desconectar a integração.' };
            this.messageService.add({ severity: 'error', summary: 'Erro', detail: 'Não foi possível desconectar a integração.', life: 4000 });
            this.carregandoOpenFinance = false;
            this.cdr.detectChanges();
          }
        });
      }
    };
  }

  // --- Chaves de IA ---
  public carregarChavesIa(): void {
    this.carregandoChavesIa = true;
    this.integracoesService.listarChavesIa().subscribe({
      next: (chaves) => {
        this.chavesIa = chaves;
        this.carregandoChavesIa = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erro ao listar chaves de IA:', err);
        this.carregandoChavesIa = false;
        this.cdr.detectChanges();
      }
    });
  }

  public abrirModalNovaChave(): void {
    this.novaChaveForm.reset({
      apelido: '',
      provedor: 'GEMINI',
      apiKey: '',
      padrao: this.chavesIa.length === 0
    });
    this.chaveIaMensagem = null;
    this.modalNovaChaveAberta = true;
  }

  public fecharModalNovaChave(): void {
    this.modalNovaChaveAberta = false;
    this.novaChaveForm.reset();
  }

  public salvarNovaChave(): void {
    if (this.novaChaveForm.invalid) {
      this.novaChaveForm.markAllAsTouched();
      return;
    }

    if (this.salvandoChaveIa || this.autorizacaoDados) return;

    const payload: IChaveIaRequest = {
      apelido: this.novaChaveForm.value.apelido,
      provedor: this.novaChaveForm.value.provedor,
      apiKey: this.novaChaveForm.value.apiKey,
      padrao: !!this.novaChaveForm.value.padrao
    };

    this.autorizacaoDados = {
      titulo: 'Autorizar armazenamento da chave de IA',
      descricao: 'O Na Ponta do Lápis armazenará sua chave de API criptografada para autenticar futuras análises de faturas no provedor escolhido. Você pode removê-la em Perfil, na seção Integrações.',
      autorizar: () => this.cadastrarChaveIa(payload),
    };
  }

  private cadastrarChaveIa(payload: IChaveIaRequest): void {
    const eraPrimeiraChave = this.chavesIa.length === 0;
    this.salvandoChaveIa = true;
    this.chaveIaMensagem = null;

    this.integracoesService.cadastrarChaveIa(payload).subscribe({
      next: () => {
        this.salvandoChaveIa = false;
        this.fecharModalNovaChave();
        this.chaveIaMensagem = { tipo: 'sucesso', texto: 'Chave de IA cadastrada com sucesso!' };
        this.messageService.add({
          severity: 'success',
          summary: 'Chave cadastrada',
          detail: 'Sua chave de IA foi salva com criptografia.',
          life: 3500
        });
        if (eraPrimeiraChave) {
          this.consultorService.notificarIaAtivada();
        }
        this.carregarChavesIa();
      },
      error: (err) => {
        console.error('Erro ao salvar chave de IA:', err);
        this.salvandoChaveIa = false;
        const msg = err.error?.message || (typeof err.error === 'string' ? err.error : null) || 'Erro ao salvar chave de IA. Verifique se os dados estão corretos.';
        this.chaveIaMensagem = { tipo: 'erro', texto: msg };
        this.cdr.detectChanges();
      }
    });
  }

  public definirChavePadrao(chave: IChaveIaResponse): void {
    if (chave.padrao) return;

    this.integracoesService.definirChaveIaPadrao(chave.id).subscribe({
      next: () => {
        this.chaveIaMensagem = { tipo: 'sucesso', texto: `Chave "${chave.apelido}" definida como padrão.` };
        this.carregarChavesIa();
      },
      error: (err) => {
        console.error('Erro ao definir chave padrão:', err);
        this.chaveIaMensagem = { tipo: 'erro', texto: 'Erro ao definir como chave padrão.' };
      }
    });
  }

  public excluirChave(chave: IChaveIaResponse): void {
    this.confirmacaoModal = {
      titulo: 'Excluir chave de IA',
      mensagem: `Deseja excluir a chave "${chave.apelido}"? Essa ação não pode ser desfeita.`,
      labelConfirmar: 'Excluir chave',
      acao: () => {
        this.integracoesService.excluirChaveIa(chave.id).subscribe({
          next: () => {
            this.chaveIaMensagem = null;
            this.messageService.add({
              severity: 'success',
              summary: 'Chave excluída',
              detail: `A chave "${chave.apelido}" foi removida com sucesso.`,
              life: 3500
            });
            this.carregarChavesIa();
          },
          error: (err) => {
            console.error('Erro ao excluir chave:', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Erro ao excluir',
              detail: err?.error?.message || 'Não foi possível excluir a chave de IA.',
              life: 4000
            });
          }
        });
      }
    };
  }

  public get provedorSelecionado(): ProvedorIa {
    return this.novaChaveForm?.get('provedor')?.value || 'GEMINI';
  }

  public get tutorialApiKey(): {
    provedorNome: string;
    url: string;
    labelLink: string;
    resumoTooltip: string;
    passos: string[];
  } {
    switch (this.provedorSelecionado) {
      case 'GEMINI':
        return {
          provedorNome: 'Google Gemini',
          url: 'https://aistudio.google.com/app/apikey',
          labelLink: 'Obter chave gratuita',
          resumoTooltip: 'Passo a passo rápido:\n1. Acesse o Google AI Studio com sua conta Google\n2. Clique em "Criar chave de API" (ou "Get API key")\n3. Copie o código da chave gerada',
          passos: [
            'Acesse o Google AI Studio com sua conta Google.',
            'Clique no botão "Criar chave de API" (ou "Get API key" / "Create API key").',
            'Selecione ou crie um projeto (ex: Meu Projeto) e confirme.',
            'Copie a chave gerada e cole no campo de Chave de Acesso.'
          ]
        };
      case 'CLAUDE':
        return {
          provedorNome: 'Anthropic Claude',
          url: 'https://console.anthropic.com/settings/keys',
          labelLink: 'Obter chave Claude',
          resumoTooltip: 'Passo a passo rápido (site em inglês):\n1. Acesse o Anthropic Console\n2. Vá no menu Settings > "API Keys"\n3. Clique em "Create Key" e copie a chave',
          passos: [
            'Acesse o Anthropic Console e entre com sua conta (painel em inglês).',
            'No menu superior ou lateral, vá em Settings > "API Keys".',
            'Clique em "Create Key", digite um nome e confirme.',
            'Copie o código gerado (começa com sk-ant-...) e cole aqui.'
          ]
        };
      case 'OPENAI':
        return {
          provedorNome: 'OpenAI (ChatGPT)',
          url: 'https://platform.openai.com/api-keys',
          labelLink: 'Obter chave OpenAI',
          resumoTooltip: 'Passo a passo rápido (site em inglês):\n1. Acesse platform.openai.com\n2. No menu lateral, acesse "API keys"\n3. Clique em "+ Create new secret key" e copie',
          passos: [
            'Acesse a plataforma da OpenAI e faça login na sua conta.',
            'No menu lateral esquerdo, selecione "API keys".',
            'Clique em "+ Create new secret key", escolha um nome e crie.',
            'Copie o código gerado de imediato e cole aqui.'
          ]
        };
      case 'DEEPSEEK':
        return {
          provedorNome: 'DeepSeek',
          url: 'https://platform.deepseek.com/api_keys',
          labelLink: 'Obter chave DeepSeek',
          resumoTooltip: 'Passo a passo rápido (site em inglês):\n1. Acesse platform.deepseek.com\n2. No menu lateral, acesse "API Keys"\n3. Clique em "Create API Key" e copie o código',
          passos: [
            'Acesse platform.deepseek.com e entre com sua conta (painel em inglês).',
            'No menu lateral esquerdo, clique em "API Keys".',
            'Clique em "Create API Key", confirme o nome e gere.',
            'Copie o código da chave e cole no campo abaixo.'
          ]
        };
      case 'GROQ':
        return {
          provedorNome: 'Groq Cloud',
          url: 'https://console.groq.com/keys',
          labelLink: 'Obter chave Groq',
          resumoTooltip: 'Passo a passo rápido (site em inglês):\n1. Acesse console.groq.com\n2. No menu lateral, acesse "API Keys"\n3. Clique em "Create API Key" e copie',
          passos: [
            'Acesse o Groq Console com sua conta (painel em inglês).',
            'No menu lateral, selecione a seção "API Keys".',
            'Clique no botão "Create API Key", dê um nome e confirme.',
            'Copie o código da chave (começa com gsk_...) e cole aqui.'
          ]
        };
      default:
        return {
          provedorNome: 'Provedor de IA',
          url: 'https://aistudio.google.com/app/apikey',
          labelLink: 'Obter chave',
          resumoTooltip: 'Acesse o painel oficial para gerar sua chave.',
          passos: [
            'Acesse o painel do provedor de IA escolhido.',
            'Navegue até a seção de chaves (API Keys).',
            'Crie uma chave e copie o código para cá.'
          ]
        };
    }
  }

  public get linkApiKeyProvedor() {
    return {
      url: this.tutorialApiKey.url,
      label: this.tutorialApiKey.labelLink,
      dicaLink: this.tutorialApiKey.resumoTooltip,
      provedorNome: this.tutorialApiKey.provedorNome,
      passos: this.tutorialApiKey.passos
    };
  }

  public formatarData(dataStr?: string | null): string {
    if (!dataStr) return 'Nunca sincronizado';
    try {
      const d = new Date(dataStr);
      return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return dataStr;
    }
  }
}
