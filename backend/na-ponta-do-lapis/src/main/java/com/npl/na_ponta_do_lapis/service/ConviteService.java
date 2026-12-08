package com.npl.na_ponta_do_lapis.service;

import com.npl.na_ponta_do_lapis.entity.Convite;
import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.enums.Papel;
import com.npl.na_ponta_do_lapis.entity.enums.StatusConvite;
import com.npl.na_ponta_do_lapis.entity.enums.TipoNotificacao;
import com.npl.na_ponta_do_lapis.repository.ConviteRepository;
import com.npl.na_ponta_do_lapis.repository.UsuarioRepository;
import com.npl.na_ponta_do_lapis.security.UsuarioAuthCacheService;
import com.npl.na_ponta_do_lapis.web.dto.ConviteDTO;
import com.npl.na_ponta_do_lapis.web.dto.ConviteResponseDTO;
import com.npl.na_ponta_do_lapis.web.exception.BusinessException;
import com.npl.na_ponta_do_lapis.web.exception.NotFoundException;
import jakarta.transaction.Transactional;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

@Service
public class ConviteService {

    private final ConviteRepository conviteRepository;
    private final UsuarioRepository usuarioRepository;
    private final UsuarioAuthCacheService usuarioAuthCacheService;
    private final NotificacaoService notificacaoService;

    public ConviteService(
            ConviteRepository conviteRepository,
            UsuarioRepository usuarioRepository,
            UsuarioAuthCacheService usuarioAuthCacheService,
            NotificacaoService notificacaoService
    ) {
        this.conviteRepository = conviteRepository;
        this.usuarioRepository = usuarioRepository;
        this.usuarioAuthCacheService = usuarioAuthCacheService;
        this.notificacaoService = notificacaoService;
    }

    @Transactional
    public ConviteResponseDTO enviarConvite(ConviteDTO conviteDTO, Usuario solicitante) {
        if (!solicitante.isAdminFamilia()) {
            throw new AccessDeniedException("Apenas administradores da família podem enviar convites.");
        }

        if (solicitante.getFamilia() == null) {
            throw new BusinessException("Você precisa pertencer a uma família para enviar convites.");
        }

        if (conviteDTO == null || conviteDTO.destinatarioUsername() == null || conviteDTO.destinatarioUsername().isBlank()) {
            throw new BusinessException("Username do destinatário é obrigatório.");
        }

        if (conviteDTO.familiaId() != null && !Objects.equals(conviteDTO.familiaId(), solicitante.getFamilia().getId())) {
            throw new AccessDeniedException("Família do convite não corresponde à família do solicitante.");
        }

        String identificador = conviteDTO.destinatarioUsername().trim().replaceAll("^@+", "");
        Usuario destinatario = usuarioRepository.findByUsernameIgnoreCase(identificador)
                .or(() -> usuarioRepository.findByEmailIgnoreCase(identificador))
                .orElseGet(() -> usuarioRepository.findByUsername(identificador));
        if (destinatario == null) {
            throw new NotFoundException("Usuário destinatário não encontrado.");
        }

        if (destinatario.equals(solicitante)) {
            throw new BusinessException("Não é possível convidar a si mesmo.");
        }

        if (destinatario.getFamilia() != null) {
            throw new BusinessException("Este usuário já pertence a uma família.");
        }

        if (conviteRepository.existsByDestinatarioAndFamiliaAndStatus(destinatario, solicitante.getFamilia(), StatusConvite.PENDENTE)) {
            throw new BusinessException("Já existe um convite pendente para este usuário nesta família.");
        }

        Convite convite = new Convite();
        convite.setDestinatario(destinatario);
        convite.setFamilia(solicitante.getFamilia());
        convite.setStatus(StatusConvite.PENDENTE);

        convite = conviteRepository.save(convite);

        String remetenteNome = (solicitante.getNome() != null && !solicitante.getNome().isBlank())
                ? solicitante.getNome()
                : solicitante.getUsername();
        String nomeFamilia = solicitante.getFamilia().getNome();
        String mensagem = String.format("%s convidou você para participar da família '%s'.", remetenteNome, nomeFamilia);

        notificacaoService.criarNotificacao(
                destinatario,
                "Convite de Família",
                mensagem,
                TipoNotificacao.FAMILIA_CONVITE,
                "/convites/" + convite.getId()
        );

        return new ConviteResponseDTO(convite);
    }

    @Transactional
    public ConviteResponseDTO aceitarConvite(Long conviteId, Usuario usuario) {
        Convite convite = conviteRepository.findById(conviteId)
                .orElseThrow(() -> new NotFoundException("Convite não encontrado."));

        if (!convite.getDestinatario().equals(usuario)) {
            throw new AccessDeniedException("Você não tem permissão para responder a este convite.");
        }

        if (usuario.getFamilia() != null) {
            throw new BusinessException("Você já pertence a uma família.");
        }

        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new BusinessException("Este convite não está mais pendente.");
        }
        usuario.setFamilia(convite.getFamilia());

        convite.setStatus(StatusConvite.ACEITO);

        usuarioRepository.save(usuario);
        conviteRepository.save(convite);
        usuarioAuthCacheService.evictPorUsuario(usuario);

        notificacaoService.atualizarStatusConviteNotificacao(usuario.getId(), conviteId, "ACEITO", convite.getFamilia().getNome());

        // Atualiza a notificação do próprio convidado para refletir o aceite sem exibir botões
        notificacaoService.atualizarStatusConviteNotificacao(usuario.getId(), conviteId, "ACEITO", convite.getFamilia().getNome());

        String usuarioNome = (usuario.getNome() != null && !usuario.getNome().isBlank())
                ? usuario.getNome()
                : usuario.getUsername();
        if (convite.getFamilia().getMembros() != null) {
            convite.getFamilia().getMembros().stream()
                    .filter(m -> m.isAdminFamilia() && !m.equals(usuario))
                    .forEach(admin -> notificacaoService.criarNotificacao(
                            admin,
                            "Novo Membro na Família",
                            String.format("%s aceitou o convite e agora faz parte da família '%s'!", usuarioNome, convite.getFamilia().getNome()),
                            TipoNotificacao.FAMILIA_CONVITE,
                            "/app/familia"
                    ));
        }

        return new ConviteResponseDTO(convite);
    }

    @Transactional
    public ConviteResponseDTO recusarConvite(Long conviteId, Usuario usuario) {
        Convite convite = conviteRepository.findById(conviteId)
                .orElseThrow(() -> new NotFoundException("Convite não encontrado."));

        if (!usuario.equals(convite.getDestinatario())) {
            throw new AccessDeniedException("Você não tem permissão para responder a este convite.");
        }
        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new BusinessException("Este convite não está mais pendente.");
        }
        convite.setStatus(StatusConvite.RECUSADO);
        conviteRepository.save(convite);

        // Atualiza a notificação do próprio convidado para refletir a recusa sem exibir botões
        notificacaoService.atualizarStatusConviteNotificacao(usuario.getId(), conviteId, "RECUSADO", convite.getFamilia().getNome());

        String usuarioNome = (usuario.getNome() != null && !usuario.getNome().isBlank())
                ? usuario.getNome()
                : usuario.getUsername();
        if (convite.getFamilia().getMembros() != null) {
            convite.getFamilia().getMembros().stream()
                    .filter(Usuario::isAdminFamilia)
                    .forEach(admin -> notificacaoService.criarNotificacao(
                            admin,
                            "Convite Recusado",
                            String.format("%s recusou o convite para a família '%s'.", usuarioNome, convite.getFamilia().getNome()),
                            TipoNotificacao.FAMILIA_CONVITE,
                            "/app/familia"
                    ));
        }

        return new ConviteResponseDTO(convite);
    }

    public List<ConviteResponseDTO> listarPendentes(Usuario usuario) {
        return conviteRepository.findByDestinatarioAndStatus(usuario, StatusConvite.PENDENTE)
                .stream()
                .map(ConviteResponseDTO::new)
                .toList();
    }

    public List<ConviteResponseDTO> listarPendentesDaFamilia(Long familiaId, Usuario solicitante) {
        boolean ehAdminSite = solicitante.getPapel() == com.npl.na_ponta_do_lapis.entity.enums.Papel.ADMIN_SITE;
        boolean ehMembro = solicitante.getFamilia() != null && solicitante.getFamilia().getId().equals(familiaId);
        if (!ehAdminSite && !ehMembro) {
            throw new AccessDeniedException("Você não pertence a esta família.");
        }
        return conviteRepository.findByFamiliaIdAndStatus(familiaId, StatusConvite.PENDENTE)
                .stream()
                .map(ConviteResponseDTO::new)
                .toList();
    }

    @Transactional
    public void cancelarConvite(Long conviteId, Usuario solicitante) {
        Convite convite = conviteRepository.findById(conviteId)
                .orElseThrow(() -> new NotFoundException("Convite não encontrado."));
        boolean ehAdminSite = solicitante.getPapel() == com.npl.na_ponta_do_lapis.entity.enums.Papel.ADMIN_SITE;
        boolean ehAdminDaFamilia = solicitante.getFamilia() != null
                && convite.getFamilia() != null
                && solicitante.getFamilia().getId().equals(convite.getFamilia().getId())
                && solicitante.isAdminFamilia();
        if (!ehAdminSite && !ehAdminDaFamilia) {
            throw new AccessDeniedException("Apenas administradores da família podem cancelar convites.");
        }
        if (convite.getStatus() != StatusConvite.PENDENTE) {
            throw new BusinessException("Este convite não está mais pendente.");
        }
        if (convite.getDestinatario() != null && convite.getFamilia() != null) {
            notificacaoService.atualizarStatusConviteNotificacao(
                    convite.getDestinatario().getId(),
                    conviteId,
                    "RECUSADO",
                    convite.getFamilia().getNome()
            );
        }
        conviteRepository.delete(convite);
    }

    public ConviteResponseDTO buscarPorId(Long conviteId, Usuario usuario) {
        Convite convite = conviteRepository.findById(conviteId)
                .orElseThrow(() -> new NotFoundException("Convite não encontrado."));

        if (!convite.getDestinatario().equals(usuario) &&
                (usuario.getFamilia() == null || !convite.getFamilia().equals(usuario.getFamilia()))) {
            throw new AccessDeniedException("Você não tem permissão para visualizar este convite.");
        }

        return new ConviteResponseDTO(convite);
    }
}
