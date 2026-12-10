import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { UsuarioService } from '../../service/perfil.services';
import { ConquistaService } from '../../../../shared/service/conquista.service';
import { Usuario } from '../../../../model/IUsuario.models';
import { PerfilGamificado } from '../../../../model/IConquista.models';
import { ChangeDetectorRef } from '@angular/core';
import { MessageService } from 'primeng/api';
import {
  AvatarLightboxBadge,
  AvatarLightboxComponent,
  AvatarLightboxData
} from '../../../../shared/components/avatar-lightbox/avatar-lightbox.component';

@Component({
  selector: 'app-perfil-resumo',
  standalone: true,
  imports: [CommonModule, AvatarLightboxComponent],
  templateUrl: './perfil-resumo-component.component.html',
  styleUrl: './perfil-resumo-component.component.css'
})
export class PerfilResumoComponent implements OnInit {
  @ViewChild('fotoInput') fotoInputRef?: ElementRef<HTMLInputElement>;

  constructor(
    private usuarioService: UsuarioService,
    private conquistaService: ConquistaService,
    private cdr: ChangeDetectorRef,
    private messageService: MessageService
  ) {}

  public usuarioLogado: Usuario | null = null;
  public perfilGamificado: PerfilGamificado | null = null;
  public enviandoFoto = false;
  public lightboxAberto = false;
  public lightboxDados: AvatarLightboxData | null = null;
  private readonly FOTO_MAX_BYTES = 5 * 1024 * 1024;
  private readonly FOTO_MAX_LADO = 512;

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

  public get ehContaDemo(): boolean {
    return (this.usuarioLogado?.email || '').trim().toLowerCase() === 'demo@napontadolapis.app';
  }

  public abrirPreviewFoto(): void {
    if (!this.usuarioLogado) return;
    const badges: AvatarLightboxBadge[] = [
      { label: this.obterPapelFormatado(), icon: 'pi-user', tone: 'purple' }
    ];
    if (this.perfilGamificado) {
      badges.push({
        label: `Nv. ${this.perfilGamificado.nivel} • ${this.perfilGamificado.tituloNivel}`,
        icon: 'pi-trophy',
        tone: 'gold'
      });
    }
    if (this.ehContaDemo) {
      badges.push({ label: 'Conta Demonstração', icon: 'pi-info-circle', tone: 'neutral' });
    }

    this.lightboxDados = {
      imagemUrl: this.usuarioLogado.fotoPerfil || 'user_anonimo.png',
      fallbackIcon: 'pi-user',
      formato: 'circle',
      titulo: this.usuarioLogado.nome || this.usuarioLogado.username,
      subtitulo: `@${this.usuarioLogado.username}`,
      descricao: this.usuarioLogado.email,
      badges,
      acaoPrimaria: !this.ehContaDemo && !this.enviandoFoto
        ? { label: 'Alterar foto', icon: 'pi-camera' }
        : undefined
    };
    this.lightboxAberto = true;
  }

  public fecharPreviewFoto(): void {
    this.lightboxAberto = false;
  }

  public acionarTrocaFotoPeloLightbox(): void {
    this.lightboxAberto = false;
    if (!this.ehContaDemo && !this.enviandoFoto) {
      this.fotoInputRef?.nativeElement?.click();
    }
  }

  public alterarFotoPerfil(event: Event): void {
    const input = event.target as HTMLInputElement;
    const foto = input.files?.[0];
    input.value = '';

    if (!foto || this.enviandoFoto || this.ehContaDemo) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(foto.type)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Formato não suportado',
        detail: 'Use uma imagem PNG, JPG ou WebP.',
        life: 3500
      });
      return;
    }

    if (foto.size > this.FOTO_MAX_BYTES) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Imagem muito grande',
        detail: 'A imagem deve ter no máximo 5 MB.',
        life: 3500
      });
      return;
    }

    this.enviandoFoto = true;
    this.cdr.detectChanges();

    this.prepararFotoPerfil(foto)
      .then((arquivoOtimizado) => {
        this.usuarioService.atualizarFotoPerfil(arquivoOtimizado).subscribe({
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
      })
      .catch(() => {
        this.enviandoFoto = false;
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'error',
          summary: 'Erro ao processar imagem',
          detail: 'Não foi possível carregar a imagem selecionada.',
          life: 3500
        });
      });
  }

  /** Recorta no centro (quadrado), reduz para até 512px e converte para JPEG leve antes do upload. */
  private prepararFotoPerfil(arquivo: File): Promise<File> {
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
          resolve(arquivo);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, alvo, alvo);
        ctx.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, alvo, alvo);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(arquivo);
              return;
            }
            resolve(new File([blob], 'foto-perfil.jpg', { type: 'image/jpeg' }));
          },
          'image/jpeg',
          0.85
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('imagem inválida'));
      };
      img.src = url;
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