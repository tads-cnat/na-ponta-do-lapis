package com.npl.na_ponta_do_lapis.entity;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "configuracao_demo")
public class ConfiguracaoDemo {

    public static final Long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    @Column(nullable = false)
    private boolean habilitada = true;

    @Column(name = "limite_perguntas_livres_por_ip", nullable = false)
    private int limitePerguntasLivresPorIp = 3;

    @Column(name = "limite_diario_global", nullable = false)
    private int limiteDiarioGlobal = 150;

    @Column(name = "intervalo_reset_horas", nullable = false)
    private int intervaloResetHoras = 6;

    @Column(name = "ultimo_reset_em")
    private LocalDateTime ultimoResetEm;

    @Column(name = "atualizado_em")
    private LocalDateTime atualizadoEm;

    @Column(name = "atualizado_por", length = 254)
    private String atualizadoPor;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public boolean isHabilitada() { return habilitada; }
    public void setHabilitada(boolean habilitada) { this.habilitada = habilitada; }

    public int getLimitePerguntasLivresPorIp() { return limitePerguntasLivresPorIp; }
    public void setLimitePerguntasLivresPorIp(int limitePerguntasLivresPorIp) { this.limitePerguntasLivresPorIp = limitePerguntasLivresPorIp; }

    public int getLimiteDiarioGlobal() { return limiteDiarioGlobal; }
    public void setLimiteDiarioGlobal(int limiteDiarioGlobal) { this.limiteDiarioGlobal = limiteDiarioGlobal; }

    public int getIntervaloResetHoras() { return intervaloResetHoras; }
    public void setIntervaloResetHoras(int intervaloResetHoras) { this.intervaloResetHoras = intervaloResetHoras; }

    public LocalDateTime getUltimoResetEm() { return ultimoResetEm; }
    public void setUltimoResetEm(LocalDateTime ultimoResetEm) { this.ultimoResetEm = ultimoResetEm; }

    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(LocalDateTime atualizadoEm) { this.atualizadoEm = atualizadoEm; }

    public String getAtualizadoPor() { return atualizadoPor; }
    public void setAtualizadoPor(String atualizadoPor) { this.atualizadoPor = atualizadoPor; }
}
