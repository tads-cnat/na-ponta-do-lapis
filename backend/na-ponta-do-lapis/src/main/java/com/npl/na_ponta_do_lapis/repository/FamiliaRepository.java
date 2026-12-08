package com.npl.na_ponta_do_lapis.repository;

import com.npl.na_ponta_do_lapis.entity.Familia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FamiliaRepository extends JpaRepository<Familia, Long> {

    @Query("SELECT DISTINCT f FROM Familia f LEFT JOIN FETCH f.membros LEFT JOIN FETCH f.criador")
    List<Familia> findAllComMembrosECriador();

    Optional<Familia> findByCodigoConviteIgnoreCase(String codigoConvite);

    boolean existsByCodigoConviteIgnoreCase(String codigoConvite);
}
