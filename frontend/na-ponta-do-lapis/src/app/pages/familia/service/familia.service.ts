import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { Usuario } from '../../../model/IUsuario.models';
import { ITransacoes } from '../../../model/ITransacoes.model';
import { IContas } from '../../../model/IContas.models';
import { environment } from '@env';

export interface SugestaoUsuarioConvite {
  id: number;
  username: string;
  nome?: string;
  emailMascarado?: string;
  fotoPerfil?: string;
}

@Injectable({
  providedIn: 'root',
})
export class FamiliaService {
  private BASE_URL: string = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  sugerirUsuariosParaConvite(termo: string): Observable<SugestaoUsuarioConvite[]> {
    const q = (termo || '').trim();
    if (!q) {
      return of([]);
    }
    return this.http
      .get<SugestaoUsuarioConvite[]>(`${this.BASE_URL}/familias/sugestoes-usuarios`, {
        params: { q },
      })
      .pipe(catchError(() => of([])));
  }

  verificarUsuarioExistente(identificador: string): Observable<boolean> {
    const limpo = encodeURIComponent((identificador || '').trim());
    return this.http.get<any>(`${this.BASE_URL}/usuario/username/${limpo}`).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  criarFamilia(nomeFamilia: string, foto?: string): Observable<any> {
    return this.http.post<any>(`${this.BASE_URL}/familias`, {
      foto: foto,
      nome: nomeFamilia,
    });
  }

  editarFamilia(familiaId: number, nomeFamilia: string, foto?: string): Observable<any> {
    return this.http.put<any>(`${this.BASE_URL}/familias/${familiaId}`, {
      nome: nomeFamilia,
      foto: foto ?? null,
    });
  }

  sairDaFamilia(familiaId: number): Observable<void> {
    return this.http.post<void>(`${this.BASE_URL}/familias/${familiaId}/sair`, {});
  }

  usuarioTemFamilia(identificador: string): Observable<boolean> {
    const limpo = encodeURIComponent((identificador || '').trim());
    return this.http.get<any>(`${this.BASE_URL}/usuario/username/${limpo}`).pipe(
      map((user: any) => user.idFamilia != null),
      catchError(() => of(false))
    );
  }

  vincularUsuarioAFamilia(nickname: string, familiaId: number): Observable<Usuario> {
    return this.http.post<any>(
      `${this.BASE_URL}/familias/${familiaId}/membros`,
      null,
      { params: { username: nickname } }
    );
  }

  removerUsuarioDaFamilia(familiaId: number, username: string): Observable<void> {
    return this.http.delete<any>(`${this.BASE_URL}/familias/${familiaId}/membros`, {
      params: { username: username },
    });
  }

  promoverParaAdmin(familiaId: number, userId: number): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.BASE_URL}/familias/${familiaId}/membros/${userId}`, {});
  }

  buscarUsuariosPorNickname(identificador: string): Observable<Usuario> {
    const limpo = encodeURIComponent((identificador || '').trim());
    return this.http.get<any>(`${this.BASE_URL}/usuario/username/${limpo}`);
  }

  buscarTransacoesPorFamilia(familiaId: number): Observable<ITransacoes[]> {
    return this.http.get<ITransacoes[]>(`${this.BASE_URL}/familias/${familiaId}/transacoes`);
  }

  buscarMembrosPorFamilia(familiaId: number): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${this.BASE_URL}/familias/${familiaId}/membros`);
  }

  buscarContasPorFamilia(familiaId: number): Observable<IContas[]> {
    return this.http.get<IContas[]>(`${this.BASE_URL}/familias/${familiaId}/contas`);
  }

  buscarFamiliaPorId(familiaId: number): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/familias/${familiaId}`);
  }

  buscarTransacoesFamiliaPorDescricao(familiaId: number, descricao: string): Observable<ITransacoes[]> {
    return this.http.get<ITransacoes[]>(`${this.BASE_URL}/familias/${familiaId}/transacoes/descricao`, {
      params: { descricao },
    });
  }
}
