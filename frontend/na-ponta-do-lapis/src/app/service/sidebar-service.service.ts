import { Injectable, signal } from '@angular/core';

const SIDEBAR_STORAGE_KEY = 'npl_sidebar_aberta';

@Injectable({
  providedIn: 'root'
})
export class SidebarService {
  aberto = signal(this.carregarEstadoInicial());

  private carregarEstadoInicial(): boolean {
    if (typeof window === 'undefined') return true;
    if (window.innerWidth < 769) return false;
    try {
      const salvo = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (salvo === 'false') return false;
      if (salvo === 'true') return true;
    } catch {}
    return true;
  }

  toggleSidebar() {
    this.aberto.update(valor => {
      const proximo = !valor;
      if (typeof window !== 'undefined' && window.innerWidth >= 769) {
        try {
          localStorage.setItem(SIDEBAR_STORAGE_KEY, String(proximo));
        } catch {}
      }
      return proximo;
    });
  }

  fecharSidebar() {
    this.aberto.set(false);
  }
}
