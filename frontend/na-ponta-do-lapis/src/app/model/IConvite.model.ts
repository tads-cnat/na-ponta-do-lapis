export type StatusConvite = 'PENDENTE' | 'ACEITO' | 'RECUSADO';

export interface ConviteDTO {
  destinatarioUsername: string;
  familiaId?: number;
}

export interface ConviteResponse {
  id: number;
  destinatario: {
    id: number;
    username: string;
    nome?: string;
    fotoPerfil?: string;
  };
  familia: {
    id: number;
    nome: string;
    foto?: string;
    fotoFamilia?: string;
  };
  status: StatusConvite;
}
