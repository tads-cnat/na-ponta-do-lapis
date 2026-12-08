import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env';
import { ConviteDTO, ConviteResponse, StatusConvite } from '../../model/IConvite.model';

@Injectable({
  providedIn: 'root',
})
export class ConviteService {
  private readonly baseUrl = `${environment.apiBaseUrl}/convites`;

  constructor(private http: HttpClient) {}

  public enviarConvite(destinatarioUsername: string, familiaId?: number): Observable<ConviteResponse> {
    const payload: ConviteDTO = { destinatarioUsername, familiaId };
    return this.http.post<ConviteResponse>(this.baseUrl, payload);
  }

  public listarPendentes(): Observable<ConviteResponse[]> {
    return this.http.get<ConviteResponse[]>(`${this.baseUrl}/me`);
  }

  public listarPendentesDaFamilia(familiaId: number): Observable<ConviteResponse[]> {
    return this.http.get<ConviteResponse[]>(`${this.baseUrl}/familia/${familiaId}`);
  }

  public cancelarConvite(conviteId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${conviteId}`);
  }

  public buscarPorId(conviteId: number): Observable<ConviteResponse> {
    return this.http.get<ConviteResponse>(`${this.baseUrl}/${conviteId}`);
  }

  public responderConvite(conviteId: number, status: StatusConvite): Observable<ConviteResponse> {
    const params = new HttpParams().set('status', status);
    return this.http.patch<ConviteResponse>(`${this.baseUrl}/${conviteId}`, null, { params });
  }
}
