package com.npl.na_ponta_do_lapis.repository;

import com.npl.na_ponta_do_lapis.entity.ChaveIaDemo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChaveIaDemoRepository extends JpaRepository<ChaveIaDemo, Long> {
    List<ChaveIaDemo> findAllByOrderByOrdemAscIdAsc();
    List<ChaveIaDemo> findByAtivaTrueOrderByOrdemAscIdAsc();
}

