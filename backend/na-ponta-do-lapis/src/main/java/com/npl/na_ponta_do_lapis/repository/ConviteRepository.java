package com.npl.na_ponta_do_lapis.repository;

import com.npl.na_ponta_do_lapis.entity.Convite;
import com.npl.na_ponta_do_lapis.entity.Familia;
import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.enums.StatusConvite;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ConviteRepository extends JpaRepository<Convite,Long> {
    @Query("SELECT DISTINCT c FROM Convite c JOIN FETCH c.destinatario JOIN FETCH c.familia f LEFT JOIN FETCH f.membros WHERE c.destinatario = :user AND c.status = :status")
    List<Convite> findByDestinatarioAndStatus(@Param("user") Usuario user, @Param("status") StatusConvite status);

    @Query("SELECT DISTINCT c FROM Convite c JOIN FETCH c.destinatario JOIN FETCH c.familia f LEFT JOIN FETCH f.membros WHERE f.id = :familiaId AND c.status = :status ORDER BY c.id DESC")
    List<Convite> findByFamiliaIdAndStatus(@Param("familiaId") Long familiaId, @Param("status") StatusConvite status);

    boolean existsByDestinatarioAndFamiliaAndStatus(Usuario destinatario, Familia familia, StatusConvite status);
}
