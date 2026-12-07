import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  AdminApiService,
  AdminCategoriaResumo,
  AdminConquistaResumo,
  AdminDemoConfig,
  AdminIaPainel,
  AdminModeloDisponivel,
  AdminProvedorIaConfig,
  CategoriaConquista,
  extrairMensagemErroAdmin,
} from '../../services/admin-api.service';

@Component({
  selector: 'app-admin-catalogos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="flex flex-col gap-5">
      <div>
        <h1 class="text-2xl font-bold text-slate-900 m-0">Catálogos &amp; IA</h1>
        <p class="text-sm text-slate-500 mt-1 mb-0">Gerencie categorias padrão, conquistas e modelos de IA da plataforma.</p>
      </div>

      <!-- Abas -->
      <div class="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          (click)="aba.set('categorias')"
          class="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
          [class.bg-[#7843CD]]="aba() === 'categorias'"
          [class.text-white]="aba() === 'categorias'"
          [class.text-slate-600]="aba() !== 'categorias'">
          Categorias Padrão ({{ categorias().length }})
        </button>
        <button
          type="button"
          (click)="aba.set('conquistas')"
          class="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer"
          [class.bg-[#7843CD]]="aba() === 'conquistas'"
          [class.text-white]="aba() === 'conquistas'"
          [class.text-slate-600]="aba() !== 'conquistas'">
          Conquistas ({{ conquistas().length }})
        </button>
        <button
          type="button"
          (click)="aba.set('ia')"
          class="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
          [class.bg-[#7843CD]]="aba() === 'ia'"
          [class.text-white]="aba() === 'ia'"
          [class.text-slate-600]="aba() !== 'ia'">
          <span>Modelos de IA</span>
          @if ((painelIa()?.alertasAtivos ?? 0) > 0) {
            <span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white leading-none">
              {{ painelIa()!.alertasAtivos }}
            </span>
          }
        </button>
        <button
          type="button"
          (click)="aba.set('demo')"
          class="px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
          [class.bg-[#7843CD]]="aba() === 'demo'"
          [class.text-white]="aba() === 'demo'"
          [class.text-slate-600]="aba() !== 'demo'">
          <span>Modo Demonstração</span>
          @if (demoConfig()?.habilitada) {
            <span class="w-2 h-2 rounded-full bg-emerald-400" title="Ativo"></span>
          }
        </button>
      </div>

      @if (feedback()) {
        <div
          class="p-3.5 rounded-xl text-sm border flex items-center justify-between gap-3"
          [class.bg-emerald-50]="feedback()!.tipo === 'ok'"
          [class.border-emerald-200]="feedback()!.tipo === 'ok'"
          [class.text-emerald-800]="feedback()!.tipo === 'ok'"
          [class.bg-rose-50]="feedback()!.tipo === 'erro'"
          [class.border-rose-200]="feedback()!.tipo === 'erro'"
          [class.text-rose-800]="feedback()!.tipo === 'erro'">
          <span>{{ feedback()!.texto }}</span>
          <button type="button" (click)="feedback.set(null)" class="opacity-60 hover:opacity-100 cursor-pointer" aria-label="Fechar aviso">
            <i class="pi pi-times text-xs"></i>
          </button>
        </div>
      }

      <!-- ABA CATEGORIAS -->
      @if (aba() === 'categorias') {
        <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            [(ngModel)]="novaCategoriaNome"
            (keyup.enter)="criarCategoria()"
            placeholder="Nome da nova categoria global..."
            class="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
          <button
            type="button"
            (click)="criarCategoria()"
            class="px-4 py-2 rounded-xl bg-[#7843CD] hover:bg-[#6635b5] text-white text-sm font-semibold cursor-pointer">
            Adicionar Categoria
          </button>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <th class="py-3 px-4">ID</th>
                <th class="py-3 px-4">Nome</th>
                <th class="py-3 px-4 text-center">Transações Vinculadas</th>
                <th class="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              @for (c of categorias(); track c.id) {
                <tr class="border-b border-slate-100">
                  <td class="py-3 px-4 text-xs text-slate-400">#{{ c.id }}</td>
                  <td class="py-3 px-4">
                    @if (editandoCatId() === c.id) {
                      <input type="text" [(ngModel)]="editandoCatNome" class="px-2.5 py-1 rounded-lg border border-slate-300 text-sm w-full max-w-xs" />
                    } @else {
                      <span class="font-medium text-slate-900">{{ c.nome }}</span>
                    }
                  </td>
                  <td class="py-3 px-4 text-center text-xs font-semibold text-slate-600">{{ c.totalTransacoes }}</td>
                  <td class="py-3 px-4 text-right">
                    <div class="inline-flex gap-2">
                      @if (editandoCatId() === c.id) {
                        <button type="button" (click)="salvarEdicaoCategoria(c.id)" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Salvar</button>
                        <button type="button" (click)="editandoCatId.set(null)" class="px-2.5 py-1 rounded-lg border border-slate-200 text-xs cursor-pointer">Cancelar</button>
                      } @else if (confirmandoExclusaoCatId() === c.id) {
                        <button type="button" (click)="excluirCategoria(c)" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer">Confirmar exclusão</button>
                        <button type="button" (click)="confirmandoExclusaoCatId.set(null)" class="px-2.5 py-1 rounded-lg border border-slate-200 text-xs cursor-pointer">Cancelar</button>
                      } @else {
                        <button type="button" (click)="iniciarEdicaoCategoria(c)" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold cursor-pointer">Renomear</button>
                        <button
                          type="button"
                          [disabled]="c.totalTransacoes > 0"
                          [title]="c.totalTransacoes > 0 ? 'Em uso por transações' : 'Excluir categoria'"
                          (click)="confirmandoExclusaoCatId.set(c.id)"
                          class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold disabled:opacity-40 cursor-pointer">
                          Excluir
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          </div>
        </div>
      }

      <!-- ABA CONQUISTAS -->
      @if (aba() === 'conquistas') {
        <div
          class="bg-white rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-6 gap-3 transition-colors"
          [class.border-[#7843CD]]="editandoConquista()"
          [class.bg-purple-50/30]="editandoConquista()"
          [class.border-slate-200]="!editandoConquista()">
          @if (editandoConquista()) {
            <div class="md:col-span-6 text-xs font-bold text-[#7843CD] flex items-center gap-1.5">
              <i class="pi pi-pencil text-[11px]"></i>
              Editando conquista {{ formConquista.id }}
            </div>
          }
          <input type="text" [(ngModel)]="formConquista.id" [disabled]="editandoConquista()" placeholder="ID (ex: META_OURO)" class="px-3 py-2 rounded-xl border border-slate-200 text-xs disabled:bg-slate-100" />
          <input type="text" [(ngModel)]="formConquista.titulo" placeholder="Título" class="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <input type="text" [(ngModel)]="formConquista.descricao" placeholder="Descrição" class="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          <div class="flex items-center gap-2">
            <span class="w-9 h-9 rounded-xl bg-purple-50 text-[#7843CD] flex items-center justify-center shrink-0 border border-purple-100" title="Preview do ícone">
              <i [class]="iconeClasse(formConquista.icone)"></i>
            </span>
            <input type="text" [(ngModel)]="formConquista.icone" placeholder="Ícone (ex: pi-trophy)" class="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div class="flex gap-2">
            <input type="number" [(ngModel)]="formConquista.pontosXp" min="0" placeholder="XP" class="w-20 px-2.5 py-2 rounded-xl border border-slate-200 text-xs" />
            <select [(ngModel)]="formConquista.categoria" class="flex-1 px-2 py-2 rounded-xl border border-slate-200 text-xs bg-white">
              <option value="METAS">METAS</option>
              <option value="ECONOMIA">ECONOMIA</option>
              <option value="DISCIPLINA">DISCIPLINA</option>
              <option value="FAMILIA">FAMILIA</option>
            </select>
          </div>
          <div class="md:col-span-6 flex justify-end gap-2">
            @if (editandoConquista()) {
              <button type="button" (click)="limparFormConquista()" class="px-3 py-1.5 rounded-xl border border-slate-200 text-xs cursor-pointer">Cancelar edição</button>
            }
            <button type="button" (click)="salvarConquista()" class="px-4 py-2 rounded-xl bg-[#7843CD] hover:bg-[#6635b5] text-white text-xs font-semibold cursor-pointer">
              {{ editandoConquista() ? 'Atualizar Conquista' : 'Criar Conquista' }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          @for (c of conquistas(); track c.id) {
            <div class="bg-white rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl bg-purple-50 text-[#7843CD] flex items-center justify-center shrink-0">
                  <i [class]="iconeClasse(c.icone)"></i>
                </div>
                <div class="flex flex-col gap-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">{{ c.id }}</span>
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-[#7843CD]">{{ c.categoria }} • {{ c.pontosXp }} XP</span>
                  </div>
                  <div class="font-bold text-slate-900 text-sm">{{ c.titulo }}</div>
                  <div class="text-xs text-slate-500">{{ c.descricao }}</div>
                  <div class="text-[11px] text-slate-400">Desbloqueada por <strong>{{ c.totalDesbloqueios }}</strong> usuário(s)</div>
                </div>
              </div>
              <button type="button" (click)="selecionarConquista(c)" class="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold shrink-0 cursor-pointer">
                Editar
              </button>
            </div>
          }
        </div>
      }

      <!-- ABA MODELOS DE IA -->
      @if (aba() === 'ia') {
        @if (painelIa(); as ia) {
          @if (ia.alertasAtivos > 0) {
            <div class="p-4 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-3">
              <i class="pi pi-exclamation-triangle text-base text-rose-600 shrink-0"></i>
              <div>
                <div class="font-bold">{{ ia.alertasAtivos }} provedor(es) com alerta de modelo descontinuado / HTTP 404</div>
                <div class="mt-0.5 opacity-90">Clique em <strong>Buscar modelos válidos</strong> no provedor abaixo e salve um modelo ativo (efeito imediato, sem reiniciar o servidor).</div>
              </div>
            </div>
          }

          <!-- Lista de Provedores -->
          <div class="flex flex-col gap-3">
            @for (p of ia.provedores; track p.provedor) {
              <div
                class="bg-white rounded-2xl border p-4 flex flex-col gap-3"
                [class.border-rose-300]="p.alertaModeloDescontinuado"
                [class.border-slate-200]="!p.alertaModeloDescontinuado">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 flex-wrap">
                    <h3 class="text-base font-bold text-slate-900 m-0">{{ p.nomeExibicao }}</h3>
                    <span
                      class="text-[11px] font-semibold px-2 py-0.5 rounded-full border"
                      [class.bg-purple-50]="p.customizadoNoBanco"
                      [class.text-[#7843CD]]="p.customizadoNoBanco"
                      [class.border-purple-200]="p.customizadoNoBanco"
                      [class.bg-slate-100]="!p.customizadoNoBanco"
                      [class.text-slate-600]="!p.customizadoNoBanco"
                      [class.border-slate-200]="!p.customizadoNoBanco">
                      {{ p.customizadoNoBanco ? 'Definido no Admin' : 'Fallback (.env)' }}
                    </span>
                    @if (p.totalExecucoes30d > 0) {
                      <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {{ p.taxaSucesso30d | number:'1.0-1' }}% sucesso ({{ p.sucessos30d }}/{{ p.totalExecucoes30d }})
                      </span>
                    }
                  </div>
                  <span class="text-[11px] text-slate-400">
                    Padrão env: <code class="font-mono text-slate-600">{{ p.modeloPadraoEnv }}</code>
                  </span>
                </div>

                @if (p.alertaModeloDescontinuado) {
                  <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                    <i class="pi pi-exclamation-triangle text-rose-600 mt-0.5 shrink-0"></i>
                    <div class="min-w-0">
                      <div class="font-bold">Modelo descontinuado / HTTP 404 detectado</div>
                      <div class="mt-0.5 break-words opacity-90">{{ p.ultimoErroModelo }}</div>
                    </div>
                  </div>
                }

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
                  <div class="lg:col-span-5">
                    @if ((modelosDisponiveis()[p.provedor]?.length ?? 0) > 0) {
                      <select
                        [ngModel]="rascunhoModelo[p.provedor]"
                        (ngModelChange)="rascunhoModelo[p.provedor] = $event"
                        class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono bg-white">
                        @for (m of modelosDisponiveis()[p.provedor]; track m.id) {
                          <option [value]="m.id">{{ m.id }} {{ m.nomeExibicao !== m.id ? '— ' + m.nomeExibicao : '' }}</option>
                        }
                      </select>
                    } @else {
                      <input
                        type="text"
                        [(ngModel)]="rascunhoModelo[p.provedor]"
                        placeholder="ID do modelo (ex: gemini-2.5-flash)"
                        class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
                    }
                  </div>

                  @if (!p.adminPossuiChaveSalva) {
                    <div class="lg:col-span-3">
                      <input
                        type="password"
                        [(ngModel)]="chaveConsulta[p.provedor]"
                        [placeholder]="'Chave ' + p.nomeExibicao + ' p/ listar'"
                        class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono" />
                    </div>
                  }

                  <div class="flex flex-wrap gap-2" [class.lg:col-span-7]="p.adminPossuiChaveSalva" [class.lg:col-span-4]="!p.adminPossuiChaveSalva">
                    <button
                      type="button"
                      [disabled]="buscandoModelos()[p.provedor] || (!p.adminPossuiChaveSalva && !chaveConsulta[p.provedor]?.trim())"
                      [title]="!p.adminPossuiChaveSalva && !chaveConsulta[p.provedor]?.trim() ? 'Informe uma chave de ' + p.nomeExibicao + ' ou cadastre em Perfil > IA para consultar os modelos' : 'Consultar modelos direto na API de ' + p.nomeExibicao"
                      (click)="buscarModelosProvedor(p)"
                      class="px-3 py-2 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-[#7843CD] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed">
                      <i class="pi text-[11px]" [class.pi-spin]="buscandoModelos()[p.provedor]" [class.pi-spinner]="buscandoModelos()[p.provedor]" [class.pi-refresh]="!buscandoModelos()[p.provedor]"></i>
                      {{ buscandoModelos()[p.provedor] ? 'Buscando...' : ((modelosDisponiveis()[p.provedor]?.length ?? 0) > 0 ? 'Atualizar lista' : 'Buscar modelos válidos') }}
                    </button>

                    <button
                      type="button"
                      [disabled]="salvandoModelo()[p.provedor] || !rascunhoModelo[p.provedor]?.trim()"
                      (click)="salvarModeloProvedor(p)"
                      class="px-4 py-2 rounded-xl bg-[#7843CD] hover:bg-[#6635b5] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                      {{ salvandoModelo()[p.provedor] ? 'Salvando...' : 'Salvar modelo' }}
                    </button>
                  </div>
                </div>

                @if (p.atualizadoEm || p.modelosConsultadosEm) {
                  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    @if (p.atualizadoEm) {
                      <span>Última alteração por <strong>{{ p.atualizadoPor }}</strong> em {{ p.atualizadoEm | date:'dd/MM/yyyy HH:mm' }}</span>
                    }
                    @if (p.modelosConsultadosEm) {
                      <span>Lista em cache (30 min) consultada às {{ p.modelosConsultadosEm | date:'HH:mm' }} ({{ modelosDisponiveis()[p.provedor]?.length ?? 0 }} modelos filtrados)</span>
                    }
                  </div>
                }
              </div>
            }
          </div>
        } @else {
          <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Carregando configurações e métricas de IA...
          </div>
        }
      }

      <!-- ABA MODO DEMONSTRAÇÃO -->
      @if (aba() === 'demo') {
        @if (demoConfig(); as cfg) {
          <div class="flex flex-col gap-5">
            <!-- Card 1: Status, Limites e Reset -->
            <div class="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col gap-5">
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h2 class="text-base font-bold text-slate-900 m-0">Conta Demonstração Pública</h2>
                  <p class="text-xs text-slate-500 mt-1 mb-0">
                    Controla o acesso sem cadastro na Landing Page e no Login, os limites de perguntas livres no Grafith e o reset periódico dos dados.
                  </p>
                </div>
                <label class="inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    [(ngModel)]="formDemo.habilitada"
                    class="w-4 h-4 accent-[#7843CD] cursor-pointer" />
                  <span class="text-sm font-semibold" [class.text-emerald-700]="formDemo.habilitada" [class.text-slate-500]="!formDemo.habilitada">
                    {{ formDemo.habilitada ? 'Ativa' : 'Desativada' }}
                  </span>
                </label>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                <div class="flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Perguntas livres por IP (12h)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    [(ngModel)]="formDemo.limitePerguntasLivresPorIp"
                    class="h-10 px-3.5 rounded-xl border border-slate-200 text-sm bg-white" />
                  <span class="text-[11px] text-slate-400">0 = apenas as 4 sugestões em cache.</span>
                </div>

                <div class="flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Limite diário global (24h)</label>
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    [(ngModel)]="formDemo.limiteDiarioGlobal"
                    class="h-10 px-3.5 rounded-xl border border-slate-200 text-sm bg-white" />
                  <span class="text-[11px] text-slate-400">Teto total de perguntas livres por dia.</span>
                </div>

                <div class="flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Reset automático (em horas)</label>
                  <input
                    type="number"
                    min="0"
                    max="168"
                    [(ngModel)]="formDemo.intervaloResetHoras"
                    class="h-10 px-3.5 rounded-xl border border-slate-200 text-sm bg-white" />
                  <span class="text-[11px] text-slate-400">0 = desativado. Padrão: a cada 6h.</span>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-100">
                <div class="flex flex-col gap-0.5 text-[11px] text-slate-400">
                  @if (cfg.ultimoResetEm) {
                    <span>Último reset dos dados: <strong>{{ cfg.ultimoResetEm | date:'dd/MM/yyyy HH:mm' }}</strong></span>
                  }
                  @if (cfg.atualizadoEm) {
                    <span>Última alteração por <strong>{{ cfg.atualizadoPor }}</strong> em {{ cfg.atualizadoEm | date:'dd/MM/yyyy HH:mm' }}</span>
                  }
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    (click)="resetarDadosDemo()"
                    [disabled]="salvandoDemo() || resetandoDemo()"
                    class="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer inline-flex items-center gap-2 disabled:opacity-60">
                    <i [class]="resetandoDemo() ? 'pi pi-spin pi-spinner text-xs' : 'pi pi-refresh text-xs'" aria-hidden="true"></i>
                    <span>{{ resetandoDemo() ? 'Resetando...' : 'Resetar dados agora' }}</span>
                  </button>
                  <button
                    type="button"
                    (click)="salvarConfiguracaoDemo()"
                    [disabled]="salvandoDemo() || resetandoDemo()"
                    class="h-10 px-5 rounded-xl bg-[#7843CD] hover:bg-[#6635b5] text-white text-sm font-semibold cursor-pointer border-0 disabled:opacity-60">
                    {{ salvandoDemo() ? 'Salvando...' : 'Salvar configurações' }}
                  </button>
                </div>
              </div>
            </div>

            <!-- Card 2: Pool de Chaves de IA com Fallback Automático -->
            <div class="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col gap-5">
              <div class="pb-4 border-b border-slate-100">
                <h2 class="text-base font-bold text-slate-900 m-0">Chaves de IA da Demonstração (Fallback Automático)</h2>
                <p class="text-xs text-slate-500 mt-1 mb-0">
                  Adicione uma ou mais chaves (criptografadas com AES-256-GCM e usadas <strong>exclusivamente</strong> na conta demo). Se a cota da chave #1 acabar, o sistema tenta automaticamente a próxima chave ativa da fila.
                </p>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div class="md:col-span-3 flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Provedor</label>
                  <select
                    [(ngModel)]="novaChaveDemo.provedor"
                    class="h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white">
                    <option value="GEMINI">Gemini (Google)</option>
                    <option value="GROQ">Groq</option>
                    <option value="OPENAI">OpenAI</option>
                    <option value="CLAUDE">Claude (Anthropic)</option>
                    <option value="DEEPSEEK">DeepSeek</option>
                  </select>
                </div>

                <div class="md:col-span-3 flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Apelido (opcional)</label>
                  <input
                    type="text"
                    [(ngModel)]="novaChaveDemo.apelido"
                    placeholder="Ex.: Gemini Conta 1"
                    class="h-10 px-3.5 rounded-xl border border-slate-200 text-sm bg-white" />
                </div>

                <div class="md:col-span-4 flex flex-col gap-1.5">
                  <label class="text-xs font-semibold text-slate-700">Chave de API</label>
                  <input
                    type="password"
                    [(ngModel)]="novaChaveDemo.apiKey"
                    autocomplete="off"
                    placeholder="Cole a chave de API..."
                    class="h-10 px-3.5 rounded-xl border border-slate-200 text-sm bg-white" />
                </div>

                <div class="md:col-span-2">
                  <button
                    type="button"
                    (click)="adicionarChaveDemo()"
                    [disabled]="salvandoDemo() || !novaChaveDemo.apiKey.trim()"
                    class="w-full h-10 px-4 rounded-xl bg-[#7843CD] hover:bg-[#6635b5] text-white text-sm font-semibold cursor-pointer border-0 disabled:opacity-50">
                    Adicionar
                  </button>
                </div>
              </div>

              @if (cfg.chaves.length > 0) {
                <div class="border border-slate-200 rounded-xl overflow-hidden">
                  <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th class="py-2.5 px-4 font-semibold w-16">Ordem</th>
                          <th class="py-2.5 px-4 font-semibold">Apelido</th>
                          <th class="py-2.5 px-4 font-semibold">Provedor</th>
                          <th class="py-2.5 px-4 font-semibold">Chave</th>
                          <th class="py-2.5 px-4 font-semibold">Status</th>
                          <th class="py-2.5 px-4 font-semibold text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        @for (chave of cfg.chaves; track chave.id; let idx = $index) {
                          <tr class="hover:bg-slate-50/70">
                            <td class="py-2.5 px-4 font-bold text-slate-500">#{{ idx + 1 }}</td>
                            <td class="py-2.5 px-4 font-semibold text-slate-800">{{ chave.apelido }}</td>
                            <td class="py-2.5 px-4">
                              <span class="px-2 py-0.5 rounded-md bg-purple-50 text-[#7843CD] text-xs font-semibold">{{ chave.provedor }}</span>
                            </td>
                            <td class="py-2.5 px-4 font-mono text-xs text-slate-600">{{ chave.chaveMascarada }}</td>
                            <td class="py-2.5 px-4">
                              <span
                                class="px-2 py-0.5 rounded-full text-xs font-semibold"
                                [class.bg-emerald-50]="chave.ativa"
                                [class.text-emerald-700]="chave.ativa"
                                [class.bg-slate-100]="!chave.ativa"
                                [class.text-slate-500]="!chave.ativa">
                                {{ chave.ativa ? 'Ativa' : 'Pausada' }}
                              </span>
                            </td>
                            <td class="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                (click)="alternarChaveDemo(chave.id)"
                                [disabled]="salvandoDemo()"
                                class="text-xs font-semibold text-[#7843CD] hover:underline bg-transparent border-0 cursor-pointer mr-3">
                                {{ chave.ativa ? 'Pausar' : 'Ativar' }}
                              </button>
                              <button
                                type="button"
                                (click)="removerChavePoolDemo(chave.id)"
                                [disabled]="salvandoDemo()"
                                class="text-xs font-semibold text-rose-600 hover:underline bg-transparent border-0 cursor-pointer">
                                Remover
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              } @else {
                <div class="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-slate-600 leading-relaxed">
                  Nenhuma chave cadastrada na fila ainda. Mesmo sem chaves, as <strong>4 perguntas sugeridas</strong> no Grafith continuam respondendo instantaneamente pelo cache (0 gasto de cota).
                </div>
              }
            </div>
          </div>
        } @else {
          <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Carregando configurações da demonstração...
          </div>
        }
      }
    </div>
  `,
})
export class AdminCatalogosComponent implements OnInit {
  private readonly adminApi = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);

  readonly aba = signal<'categorias' | 'conquistas' | 'ia' | 'demo'>('categorias');
  readonly categorias = signal<AdminCategoriaResumo[]>([]);
  readonly conquistas = signal<AdminConquistaResumo[]>([]);
  readonly painelIa = signal<AdminIaPainel | null>(null);
  readonly demoConfig = signal<AdminDemoConfig | null>(null);
  readonly salvandoDemo = signal(false);
  readonly resetandoDemo = signal(false);
  readonly modelosDisponiveis = signal<Record<string, AdminModeloDisponivel[]>>({});
  readonly buscandoModelos = signal<Record<string, boolean>>({});
  readonly salvandoModelo = signal<Record<string, boolean>>({});
  readonly feedback = signal<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);

  formDemo = {
    habilitada: true,
    limitePerguntasLivresPorIp: 3,
    limiteDiarioGlobal: 150,
    intervaloResetHoras: 6,
  };

  novaChaveDemo = {
    provedor: 'GEMINI',
    apelido: '',
    apiKey: '',
  };

  rascunhoModelo: Record<string, string> = {};
  chaveConsulta: Record<string, string> = {};

  novaCategoriaNome = '';
  readonly editandoCatId = signal<number | null>(null);
  readonly confirmandoExclusaoCatId = signal<number | null>(null);
  editandoCatNome = '';

  readonly editandoConquista = signal(false);
  formConquista: {
    id: string;
    titulo: string;
    descricao: string;
    icone: string;
    pontosXp: number;
    categoria: CategoriaConquista;
  } = { id: '', titulo: '', descricao: '', icone: 'pi-trophy', pontosXp: 50, categoria: 'DISCIPLINA' };

  ngOnInit(): void {
    const abaParam = this.route.snapshot.queryParamMap.get('aba');
    if (abaParam === 'ia' || abaParam === 'conquistas' || abaParam === 'categorias' || abaParam === 'demo') {
      this.aba.set(abaParam);
    }
    this.carregarCategorias();
    this.carregarConquistas();
    this.carregarPainelIa();
    this.carregarConfiguracaoDemo();
  }

  carregarConfiguracaoDemo(): void {
    this.adminApi.obterConfiguracaoDemo().subscribe({
      next: (cfg) => {
        this.demoConfig.set(cfg);
        this.formDemo = {
          habilitada: cfg.habilitada,
          limitePerguntasLivresPorIp: cfg.limitePerguntasLivresPorIp,
          limiteDiarioGlobal: cfg.limiteDiarioGlobal,
          intervaloResetHoras: cfg.intervaloResetHoras ?? 6,
        };
      },
      error: () => {},
    });
  }

  salvarConfiguracaoDemo(): void {
    this.feedback.set(null);
    this.salvandoDemo.set(true);
    this.adminApi
      .atualizarConfiguracaoDemo({
        habilitada: this.formDemo.habilitada,
        limitePerguntasLivresPorIp: Number(this.formDemo.limitePerguntasLivresPorIp),
        limiteDiarioGlobal: Number(this.formDemo.limiteDiarioGlobal),
        intervaloResetHoras: Number(this.formDemo.intervaloResetHoras),
      })
      .subscribe({
        next: (cfg) => {
          this.salvandoDemo.set(false);
          this.demoConfig.set(cfg);
          this.feedback.set({ tipo: 'ok', texto: 'Configurações do Modo Demonstração salvas com sucesso.' });
        },
        error: (err) => {
          this.salvandoDemo.set(false);
          this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao salvar configurações da demonstração.') });
        },
      });
  }

  adicionarChaveDemo(): void {
    const apiKey = this.novaChaveDemo.apiKey.trim();
    if (!apiKey) return;
    this.feedback.set(null);
    this.salvandoDemo.set(true);
    this.adminApi
      .adicionarChaveDemo({
        provedor: this.novaChaveDemo.provedor,
        apelido: this.novaChaveDemo.apelido.trim() || undefined,
        apiKey,
      })
      .subscribe({
        next: (cfg) => {
          this.salvandoDemo.set(false);
          this.demoConfig.set(cfg);
          this.novaChaveDemo = { provedor: this.novaChaveDemo.provedor, apelido: '', apiKey: '' };
          this.feedback.set({ tipo: 'ok', texto: 'Chave adicionada à fila de fallback da demonstração.' });
        },
        error: (err) => {
          this.salvandoDemo.set(false);
          this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao adicionar chave de demonstração.') });
        },
      });
  }

  alternarChaveDemo(id: number): void {
    this.feedback.set(null);
    this.salvandoDemo.set(true);
    this.adminApi.alternarChaveDemo(id).subscribe({
      next: (cfg) => {
        this.salvandoDemo.set(false);
        this.demoConfig.set(cfg);
      },
      error: (err) => {
        this.salvandoDemo.set(false);
        this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao alterar status da chave.') });
      },
    });
  }

  removerChavePoolDemo(id: number): void {
    this.feedback.set(null);
    this.salvandoDemo.set(true);
    this.adminApi.removerChaveDemo(id).subscribe({
      next: (cfg) => {
        this.salvandoDemo.set(false);
        this.demoConfig.set(cfg);
        this.feedback.set({ tipo: 'ok', texto: 'Chave removida da fila de fallback.' });
      },
      error: (err) => {
        this.salvandoDemo.set(false);
        this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao remover chave.') });
      },
    });
  }

  resetarDadosDemo(): void {
    this.feedback.set(null);
    this.resetandoDemo.set(true);
    this.adminApi.resetarDadosDemo().subscribe({
      next: (cfg) => {
        this.resetandoDemo.set(false);
        this.demoConfig.set(cfg);
        this.feedback.set({ tipo: 'ok', texto: 'Dados financeiros da conta demonstração resetados com sucesso!' });
      },
      error: (err) => {
        this.resetandoDemo.set(false);
        this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao resetar dados da demonstração.') });
      },
    });
  }

  carregarPainelIa(): void {
    this.adminApi.obterConfiguracoesIa(30).subscribe({
      next: (painel) => {
        this.painelIa.set(painel);
        const mapaModelos: Record<string, AdminModeloDisponivel[]> = { ...this.modelosDisponiveis() };
        for (const p of painel.provedores) {
          this.rascunhoModelo[p.provedor] = p.modeloAtivo;
          if (p.modelosDisponiveis && p.modelosDisponiveis.length > 0) {
            mapaModelos[p.provedor] = p.modelosDisponiveis;
          }
        }
        this.modelosDisponiveis.set(mapaModelos);
      },
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao carregar configurações de IA.') }),
    });
  }

  buscarModelosProvedor(p: AdminProvedorIaConfig): void {
    this.feedback.set(null);
    this.buscandoModelos.update((m) => ({ ...m, [p.provedor]: true }));
    this.adminApi.listarModelosDisponiveisIa(p.provedor, this.chaveConsulta[p.provedor]).subscribe({
      next: (lista) => {
        this.buscandoModelos.update((m) => ({ ...m, [p.provedor]: false }));
        this.modelosDisponiveis.update((m) => ({ ...m, [p.provedor]: lista }));
        if (lista.length > 0 && !lista.some((x) => x.id === this.rascunhoModelo[p.provedor])) {
          this.rascunhoModelo[p.provedor] = lista[0].id;
        }
        this.feedback.set({
          tipo: 'ok',
          texto: `${lista.length} modelo(s) válido(s) salvo(s) direto da API (${p.nomeExibicao}).`,
        });
        this.carregarPainelIa();
      },
      error: (err) => {
        this.buscandoModelos.update((m) => ({ ...m, [p.provedor]: false }));
        this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, `Erro ao consultar modelos de ${p.nomeExibicao}.`) });
      },
    });
  }

  salvarModeloProvedor(p: AdminProvedorIaConfig): void {
    const novoModelo = (this.rascunhoModelo[p.provedor] || '').trim();
    if (!novoModelo) return;
    this.feedback.set(null);
    this.salvandoModelo.update((m) => ({ ...m, [p.provedor]: true }));
    this.adminApi.atualizarModeloIa(p.provedor, novoModelo).subscribe({
      next: () => {
        this.salvandoModelo.update((m) => ({ ...m, [p.provedor]: false }));
        this.feedback.set({ tipo: 'ok', texto: `Modelo de ${p.nomeExibicao} atualizado para "${novoModelo}" (efeito imediato).` });
        this.carregarPainelIa();
      },
      error: (err) => {
        this.salvandoModelo.update((m) => ({ ...m, [p.provedor]: false }));
        this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, `Erro ao salvar modelo de ${p.nomeExibicao}.`) });
      },
    });
  }

  carregarCategorias(): void {
    this.adminApi.listarCategorias().subscribe({
      next: (list) => this.categorias.set(list),
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao carregar categorias.') }),
    });
  }

  carregarConquistas(): void {
    this.adminApi.listarConquistas().subscribe({
      next: (list) => this.conquistas.set(list),
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao carregar conquistas.') }),
    });
  }

  iconeClasse(icone: string | null | undefined): string {
    const limpo = (icone ?? '').trim();
    if (!limpo) return 'pi pi-trophy';
    return limpo.startsWith('pi ') ? limpo : `pi ${limpo}`;
  }

  criarCategoria(): void {
    if (!this.novaCategoriaNome.trim()) return;
    this.adminApi.criarCategoria(this.novaCategoriaNome.trim()).subscribe({
      next: () => {
        this.novaCategoriaNome = '';
        this.feedback.set({ tipo: 'ok', texto: 'Categoria criada com sucesso.' });
        this.carregarCategorias();
      },
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao criar categoria.') }),
    });
  }

  iniciarEdicaoCategoria(c: AdminCategoriaResumo): void {
    this.editandoCatId.set(c.id);
    this.editandoCatNome = c.nome;
  }

  salvarEdicaoCategoria(id: number): void {
    if (!this.editandoCatNome.trim()) return;
    this.adminApi.atualizarCategoria(id, this.editandoCatNome.trim()).subscribe({
      next: () => {
        this.editandoCatId.set(null);
        this.feedback.set({ tipo: 'ok', texto: 'Categoria atualizada.' });
        this.carregarCategorias();
      },
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao atualizar categoria.') }),
    });
  }

  excluirCategoria(c: AdminCategoriaResumo): void {
    this.confirmandoExclusaoCatId.set(null);
    this.adminApi.excluirCategoria(c.id).subscribe({
      next: () => {
        this.feedback.set({ tipo: 'ok', texto: `Categoria "${c.nome}" excluída.` });
        this.carregarCategorias();
      },
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao excluir categoria.') }),
    });
  }

  selecionarConquista(c: AdminConquistaResumo): void {
    this.editandoConquista.set(true);
    this.formConquista = {
      id: c.id,
      titulo: c.titulo,
      descricao: c.descricao,
      icone: c.icone,
      pontosXp: c.pontosXp,
      categoria: c.categoria,
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  limparFormConquista(): void {
    this.editandoConquista.set(false);
    this.formConquista = { id: '', titulo: '', descricao: '', icone: 'pi-trophy', pontosXp: 50, categoria: 'DISCIPLINA' };
  }

  salvarConquista(): void {
    const req$ = this.editandoConquista()
      ? this.adminApi.atualizarConquista(this.formConquista.id, this.formConquista)
      : this.adminApi.criarConquista(this.formConquista);

    req$.subscribe({
      next: () => {
        this.feedback.set({ tipo: 'ok', texto: this.editandoConquista() ? 'Conquista atualizada.' : 'Conquista criada.' });
        this.limparFormConquista();
        this.carregarConquistas();
      },
      error: (err) => this.feedback.set({ tipo: 'erro', texto: extrairMensagemErroAdmin(err, 'Erro ao salvar conquista.') }),
    });
  }
}
