package com.npl.na_ponta_do_lapis.entity;

import com.npl.na_ponta_do_lapis.web.dto.UsuarioResponseDTO;
import jakarta.persistence.*;

import java.util.List;
import java.util.Objects;

@Entity
@Table(name = "familia")
public class Familia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nome", length = 100, nullable = false)
    private String nome;

    @OneToMany(mappedBy = "familia")
    private List<Usuario> membros;

    @Column(name = "fotoFamilia", columnDefinition = "TEXT", nullable = true)
    private String fotoFamilia;

    /** Quem criou a família. Nunca pode ser removido por ninguém. Nulo em famílias legadas. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "criador_id")
    private Usuario criador;

    /** Código curto compartilhável para convite por link (/signup?convite=CODIGO). */
    @Column(name = "codigo_convite", length = 16, unique = true)
    private String codigoConvite;

    public String getCodigoConvite() {
        return codigoConvite;
    }

    public void setCodigoConvite(String codigoConvite) {
        this.codigoConvite = codigoConvite;
    }

    public Usuario getCriador() {
        return criador;
    }

    public void setCriador(Usuario criador) {
        this.criador = criador;
    }

    public Long resolverCriadorId() {
        if (criador != null) {
            return criador.getId();
        }
        if (membros == null) {
            return null;
        }
        return membros.stream()
                .filter(Usuario::isAdminFamilia)
                .map(Usuario::getId)
                .min(Long::compareTo)
                .orElse(null);
    }

    public List<Usuario> getMembros() {
        return membros;
    }
    public void setMembros(List<Usuario> membros) {
        this.membros = membros;
    }

    @Override
    public boolean equals(Object o) {
        if (o == null || getClass() != o.getClass()) return false;
        Familia familia = (Familia) o;
        return Objects.equals(id, familia.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getFotoFamilia() {
        return fotoFamilia;
    }

    public void setFotoFamilia(String fotoFamilia) {
        this.fotoFamilia = fotoFamilia;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

}