export interface UsuarioResume {
    id:number,
    nome:string
}

export interface Usuario {
    id:number,
    nome:string,
    email:string,
    emailPendente?: string | null,
    username:string,
    fotoPerfil:string,
    papel:string,
    adminFamilia?: boolean,
    idFamilia?: number | null,
    moedaPadrao?: string | null,
    onboardingConcluido?: boolean,
} 