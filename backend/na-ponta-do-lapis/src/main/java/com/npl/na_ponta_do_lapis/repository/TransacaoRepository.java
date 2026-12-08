package com.npl.na_ponta_do_lapis.repository;

import com.npl.na_ponta_do_lapis.entity.Transacao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TransacaoRepository extends JpaRepository<Transacao, Long> {

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE c.usuario.email = :email ORDER BY t.dataHora DESC")
    List<Transacao> buscarTransacoesUsuarioLogado(@Param("email") String email);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE c.usuario.email = :email " +
            "AND LOWER(t.descricao) LIKE LOWER(CONCAT('%', :descricao, '%')) " +
            "ORDER BY t.dataHora DESC")
    List<Transacao> buscarPorDescricao(@Param("email") String email, @Param("descricao") String descricao);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario u " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE u.familia.id = :familiaId ORDER BY t.dataHora DESC")
    List<Transacao> buscarTransacoesDaFamilia(@Param("familiaId") Long familiaId);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario u " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE u.familia.id = :familiaId " +
            "AND LOWER(t.descricao) LIKE LOWER(CONCAT('%', :descricao, '%')) " +
            "ORDER BY t.dataHora DESC")
    List<Transacao> buscarTransacoesDaFamiliaPorDescricao(@Param("familiaId") Long familiaId, @Param("descricao") String descricao);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE t.grupoParcelamento = :grupoParcelamento ORDER BY t.numeroParcela ASC")
    List<Transacao> findByGrupoParcelamentoOrderByNumeroParcelaAsc(@Param("grupoParcelamento") String grupoParcelamento);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE c.usuario.email = :email AND t.grupoParcelamento IS NOT NULL ORDER BY t.dataHora DESC")
    List<Transacao> buscarParcelamentosUsuarioLogado(@Param("email") String email);

    @Query("SELECT t FROM Transacao t " +
            "JOIN FETCH t.categoria " +
            "JOIN FETCH t.contaFinanceira c " +
            "JOIN FETCH c.usuario " +
            "LEFT JOIN FETCH t.marcador " +
            "WHERE t.id IN :ids")
    List<Transacao> buscarPorIdsComContaEUsuario(@Param("ids") java.util.Collection<Long> ids);

    boolean existsByPluggyTransactionId(String pluggyTransactionId);

    java.util.Optional<Transacao> findByPluggyTransactionId(String pluggyTransactionId);

    @Query("SELECT t FROM Transacao t JOIN FETCH t.contaFinanceira WHERE t.pluggyTransactionId IN :ids")
    List<Transacao> findAllByPluggyTransactionIdIn(@Param("ids") java.util.Collection<String> ids);

    @Query("""
        SELECT COALESCE(SUM(t.valor), 0) FROM Transacao t
        WHERE t.tipo = com.npl.na_ponta_do_lapis.entity.enums.TipoTransacao.DESPESA
        AND (t.descricao IS NULL OR t.descricao NOT LIKE 'Aporte na meta:%')
        AND (:usuarioId IS NULL OR t.contaFinanceira.usuario.id = :usuarioId)
        AND (:familiaId IS NULL OR t.contaFinanceira.usuario.familia.id = :familiaId)
        AND (:contaId IS NULL OR t.contaFinanceira.id = :contaId)
        AND (:categoriaId IS NULL OR t.categoria.id = :categoriaId)
        AND t.dataHora >= :inicio
        AND t.dataHora <= :fim
    """)
    java.math.BigDecimal calcularTotalDespesas(
            @Param("usuarioId") Long usuarioId,
            @Param("familiaId") Long familiaId,
            @Param("contaId") Long contaId,
            @Param("categoriaId") Long categoriaId,
            @Param("inicio") java.time.LocalDateTime inicio,
            @Param("fim") java.time.LocalDateTime fim
    );
}
