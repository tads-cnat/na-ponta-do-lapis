package com.npl.na_ponta_do_lapis.service.auth;

import com.npl.na_ponta_do_lapis.service.UsuarioService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Component
public class LimpezaContasPendentesScheduler {

    private static final Logger log = LoggerFactory.getLogger(LimpezaContasPendentesScheduler.class);

    private final UsuarioService usuarioService;

    @Value("${app.auth.unverified-cleanup-hours:48}")
    private long retencaoHoras;

    public LimpezaContasPendentesScheduler(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @Scheduled(cron = "${app.auth.unverified-cleanup-cron:0 30 4 * * *}", zone = "America/Sao_Paulo")
    @SchedulerLock(name = "limparContasNaoVerificadasExpiradas", lockAtLeastFor = "PT5M", lockAtMostFor = "PT30M")
    public void limparContasNaoVerificadasExpiradas() {
        long horas = Math.max(24L, retencaoHoras);
        int removidas = usuarioService.limparContasNaoVerificadasExpiradas(Duration.ofHours(horas));
        if (removidas > 0) {
            log.info("[LimpezaContasPendentes] {} conta(s) não verificada(s) e expirada(s) removida(s).", removidas);
        }
    }
}

