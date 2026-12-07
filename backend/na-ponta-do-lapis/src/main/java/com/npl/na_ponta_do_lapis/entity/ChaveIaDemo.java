package com.npl.na_ponta_do_lapis.entity;

import com.npl.na_ponta_do_lapis.service.fatura.ia.ProvedorIa;
import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "chave_ia_demo")
public class ChaveIaDemo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 80)
    private String apelido;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ProvedorIa provedor;

    @Column(name = "api_key_criptografada", nullable = false, length = 1024)
    private String apiKeyCriptografada;

    @Column(nullable = false)
    private int ordem = 1;

    @Column(nullable = false)
    private boolean ativa = true;

    @Column(name = "criado_em", updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "criado_por", length = 254)
    private String criadoPor;

    @PrePersist
    protected void onCreate() {
        if (this.criadoEm == null) {
            this.criadoEm = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getApelido() { return apelido; }
    public void setApelido(String apelido) { this.apelido = apelido; }

    public ProvedorIa getProvedor() { return provedor; }
    public void setProvedor(ProvedorIa provedor) { this.provedor = provedor; }

    public String getApiKeyCriptografada() { return apiKeyCriptografada; }
    public void setApiKeyCriptografada(String apiKeyCriptografada) { this.apiKeyCriptografada = apiKeyCriptografada; }

    public int getOrdem() { return ordem; }
    public void setOrdem(int ordem) { this.ordem = ordem; }

    public boolean isAtiva() { return ativa; }
    public void setAtiva(boolean ativa) { this.ativa = ativa; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime criadoEm) { this.criadoEm = criadoEm; }

    public String getCriadoPor() { return criadoPor; }
    public void setCriadoPor(String criadoPor) { this.criadoPor = criadoPor; }
}

