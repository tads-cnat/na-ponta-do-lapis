import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { UsuarioService } from '../../service/perfil.services';
import { ConquistaService } from '../../../../shared/service/conquista.service';
import { Usuario } from '../../../../model/IUsuario.models';
import { PerfilGamificado } from '../../../../model/IConquista.models';
import { ChangeDetectorRef } from '@angular/core';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-perfil-resumo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './perfil-resumo-component.component.html',
  styleUrl: './perfil-resumo-component.component.css'
})
export class PerfilResumoComponent implements OnInit {

  constructor(
    private usuarioService: UsuarioService,
    private conquistaService: ConquistaService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService
  ) {}

  public usuarioLogado: Usuario | null = null;
  public perfilGamificado: PerfilGamificado | null = null;
  public enviandoFoto = false;

  ngOnInit(): void {
    this.carregarResumoPerfil();
    this.carregarGamificacao();
  }

  private carregarGamificacao(): void {
    this.conquistaService.carregarPerfilGamificado().subscribe({
      next: (pg) => {
        this.perfilGamificado = pg;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  private carregarResumoPerfil(): void {
    this.usuarioService.obterPerfilCompleto().subscribe({
      next: (res: Usuario) => {
        this.usuarioLogado = res;
        this.cdr.detectChanges(); // Força a atualização da view após a mudança de estado
      },
      error: (err: Error) => {
        console.error('Erro ao carregar resumo do perfil:', err);
      }
    });
  }

  public usarFotoPadrao(event: any): void {
    event.target.src = 'user_anonimo.png';
  }

  public alterarFotoPerfil(event: Event): void {
    const input = event.target as HTMLInputElement;
    const foto = input.files?.[0];
    input.value = '';

    if (!foto || this.enviandoFoto) return;

    if (!foto.type.startsWith('image/')) {
      this.messageService.add({
        severity: 'error',
        summary: 'Arquivo inválido',
        detail: 'Selecione um arquivo de imagem.',
        life: 3500
      });
      return;
    }

    this.enviandoFoto = true;
    this.usuarioService.atualizarFotoPerfil(foto).subscribe({
      next: (usuario) => {
        this.usuarioLogado = usuario;
        this.enviandoFoto = false;
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'success',
          summary: 'Foto atualizada',
          detail: 'Sua foto de perfil foi alterada com sucesso.',
          life: 3000
        });
      },
      error: (err: HttpErrorResponse) => {
        this.enviandoFoto = false;
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'error',
          summary: 'Erro ao atualizar foto',
          detail: typeof err.error === 'string'
            ? err.error
            : err.error?.message || 'Não foi possível atualizar sua foto de perfil.',
          life: 4000
        });
      }
    });
  }

  public obterPapelFormatado(): string {
    const papel = this.usuarioLogado?.papel?.toUpperCase();
    if (papel === 'ADMIN_SITE' || papel === 'ADMIN') return 'Admin do Sistema';
    if (this.usuarioLogado?.adminFamilia) return 'Admin da Família';
    if (papel === 'RESPONSAVEL') return 'Responsável Familiar';
    return this.usuarioLogado?.idFamilia ? 'Membro' : 'Usuário';
  }

  public obterMoedaFormatada(): string {
    const moeda = this.usuarioLogado?.moedaPadrao?.toUpperCase() || 'BRL';
    if (moeda === 'USD') return '🇺🇸 USD ($)';
    if (moeda === 'EUR') return '🇪🇺 EUR (€)';
    return '🇧🇷 BRL (R$)';
  }
}