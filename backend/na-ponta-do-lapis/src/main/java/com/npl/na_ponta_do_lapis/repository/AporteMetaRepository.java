package com.npl.na_ponta_do_lapis.repository;

import com.npl.na_ponta_do_lapis.entity.AporteMeta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AporteMetaRepository extends JpaRepository<AporteMeta, Long> {
    @Query("SELECT a FROM AporteMeta a JOIN FETCH a.usuario LEFT JOIN FETCH a.contaOrigem WHERE a.meta.id = :metaId ORDER BY a.dataAporte DESC")
    List<AporteMeta> findByMetaIdOrderByDataAporteDesc(@Param("metaId") Long metaId);

    long countByUsuarioId(Long usuarioId);
}

