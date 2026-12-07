package com.npl.na_ponta_do_lapis.service;

import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.repository.UsuarioRepository;
import com.npl.na_ponta_do_lapis.security.UsuarioAuthCacheService;
import com.npl.na_ponta_do_lapis.security.jwt.JwtAuthFilter;
import com.npl.na_ponta_do_lapis.service.auth.AuthRateLimitService;
import com.npl.na_ponta_do_lapis.service.email.EmailSenderService;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioDTO;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioUpdateDTO;
import com.npl.na_ponta_do_lapis.web.exception.BusinessException;
import com.npl.na_ponta_do_lapis.web.exception.UsuarioIdNaoExisteException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.Principal;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

@Service
public class UsuarioService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Duration EMAIL_CHANGE_TOKEN_DURATION = Duration.ofHours(24);

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final UsuarioAuthCacheService usuarioAuthCacheService;

    @Autowired(required = false)
    private EmailSenderService emailSenderService;

    @Autowired(required = false)
    private AuthRateLimitService authRateLimitService;

    @Value("${app.web.url:http://localhost:4200}")
    private String appWebUrl = "http://localhost:4200";

    @PersistenceContext
    private EntityManager entityManager;

    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            UsuarioAuthCacheService usuarioAuthCacheService
    ) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.usuarioAuthCacheService = usuarioAuthCacheService;
    }

    public List<Usuario> listarUsuarios(){
        return usuarioRepository.findAll();
    }

    public Usuario buscarUsuarioPorId(Long id) {
        return usuarioRepository.findById(id).orElseThrow(
                        () -> new UsuarioIdNaoExisteException("Usuário de ID " + id + " não existe!")
                );
    }

    public Usuario buscarUsuarioPorUsername(String username) {
        if (username == null || username.isBlank()) {
            return null;
        }
        String limpo = username.trim().replaceAll("^@+", "");
        return usuarioRepository.findByUsernameIgnoreCase(limpo)
                .or(() -> usuarioRepository.findByEmailIgnoreCase(limpo))
                .orElseGet(() -> usuarioRepository.findByUsername(limpo));
    }

    public Usuario buscarUsuarioLogado(){
        String email = JwtAuthFilter.getEmailUsuarioLogado();
        return buscarUsuarioPorEmail(email);
    }

    @Transactional
    public Usuario cadastrarUsuario(Usuario usuario){
        return usuarioRepository.save(usuario);
    }

    
    @Transactional
    public Usuario atualizarUsuarioLogado(UsuarioUpdateDTO dto) {
        Usuario usuario = buscarUsuarioLogado();
        String emailAnterior = usuario.getEmail();
        String usernameAnterior = usuario.getUsername();

        if (dto.nome() != null && !dto.nome().trim().isEmpty()) {
            usuario.setNome(dto.nome().trim());
        }

        if (dto.username() != null && !dto.username().trim().isEmpty()) {
            String novoUsername = dto.username().trim();
            if (!novoUsername.equals(usernameAnterior)) {
                if (novoUsername.length() < 4 || novoUsername.length() > 30) {
                    throw new BusinessException("O nome de usuário deve ter entre 4 e 30 caracteres.");
                }
                if (!novoUsername.matches("^[a-zA-Z0-9._-]+$")) {
                    throw new BusinessException("O nome de usuário deve conter apenas letras, números, ponto (.), underline (_) ou hífen (-), sem espaços.");
                }
                usuarioRepository.findByUsernameIgnoreCase(novoUsername)
                        .filter(existente -> !existente.getId().equals(usuario.getId()))
                        .ifPresent(existente -> {
                            throw new BusinessException("Este nome de usuário já está em uso.");
                        });
                usuario.setUsername(novoUsername);
            }
        }

        if (dto.email() != null && !dto.email().trim().isEmpty()) {
            String novoEmail = dto.email().trim();
            if (!novoEmail.equalsIgnoreCase(emailAnterior)) {
                if (dto.senhaAtual() == null || dto.senhaAtual().trim().isEmpty()
                        || !passwordEncoder.matches(dto.senhaAtual(), usuario.getPassword())) {
                    throw new BusinessException("Informe sua senha atual correta para alterar o e-mail.");
                }
                usuarioRepository.findByEmailIgnoreCase(novoEmail)
                        .filter(existente -> !existente.getId().equals(usuario.getId()))
                        .ifPresent(existente -> {
                            throw new com.npl.na_ponta_do_lapis.web.exception.EmailJaCadastradoException("Este e-mail já está em uso por outra conta.");
                        });
                usuarioRepository.findByEmailPendenteIgnoreCase(novoEmail)
                        .filter(existente -> !existente.getId().equals(usuario.getId()))
                        .ifPresent(existente -> {
                            throw new com.npl.na_ponta_do_lapis.web.exception.EmailJaCadastradoException("Este e-mail já está em processo de confirmação por outra conta.");
                        });

                if (emailSenderService == null || !emailSenderService.isEnabled()) {
                    throw new BusinessException("O envio de e-mail não está configurado no servidor no momento. Não é possível alterar o e-mail agora.");
                }

                if (authRateLimitService != null) {
                    long backoff = authRateLimitService.tryConsumeEmailSend("change-email", novoEmail);
                    if (backoff > 0) {
                        throw new BusinessException("Aguarde " + backoff + "s antes de solicitar uma nova confirmação para este e-mail.");
                    }
                }
                String rawToken = gerarTokenAleatorio();
                usuario.setEmailPendente(novoEmail);
                usuario.setEmailPendenteTokenHash(sha256Hex(rawToken));
                usuario.setEmailPendenteExpiraEm(Instant.now().plus(EMAIL_CHANGE_TOKEN_DURATION));

                String baseUrl = (appWebUrl == null || appWebUrl.isBlank())
                        ? "http://localhost:4200"
                        : appWebUrl.strip().replaceAll("/+$", "");
                String verificationLink = baseUrl + "/confirmar-email?token="
                        + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
                String nomeExibicao = (usuario.getNome() != null && !usuario.getNome().isBlank())
                        ? usuario.getNome()
                        : usuario.getUsername();
                emailSenderService.sendEmailVerificationEmail(novoEmail, nomeExibicao, verificationLink);
            }
        }

        if (dto.senha() != null && !dto.senha().trim().isEmpty()) {
            if (dto.senhaAtual() == null || dto.senhaAtual().trim().isEmpty()
                    || !passwordEncoder.matches(dto.senhaAtual(), usuario.getPassword())) {
                throw new BusinessException("A senha atual está incorreta.");
            }

            String senhaCriptografada = passwordEncoder.encode(dto.senha());
            usuario.setSenha(senhaCriptografada);
        }

        if (dto.moedaPadrao() != null) {
            usuario.setMoedaPadrao(dto.moedaPadrao());
            if (entityManager != null) {
                entityManager.createQuery("UPDATE ContaFinanceira c SET c.moeda = :moeda WHERE c.usuario.id = :uid")
                        .setParameter("moeda", dto.moedaPadrao())
                        .setParameter("uid", usuario.getId())
                        .executeUpdate();
            }
        }

        if (dto.onboardingConcluido() != null) {
            usuario.setOnboardingConcluido(dto.onboardingConcluido());
        }

        Usuario salvo = usuarioRepository.save(usuario);
        usuarioAuthCacheService.evict(emailAnterior, usernameAnterior, salvo.getEmail(), salvo.getUsername());
        return salvo;
    }

    @Transactional
    public Usuario atualizarFotoPerfil(String fotoPerfil) {
        Usuario usuario = buscarUsuarioLogado();
        usuario.setFotoPerfil(fotoPerfil);
        Usuario salvo = usuarioRepository.save(usuario);
        usuarioAuthCacheService.evictPorUsuario(salvo);
        return salvo;
    }

    @Transactional
    public Usuario cancelarEmailPendente() {
        Usuario usuario = buscarUsuarioLogado();
        usuario.setEmailPendente(null);
        usuario.setEmailPendenteTokenHash(null);
        usuario.setEmailPendenteExpiraEm(null);
        return usuarioRepository.save(usuario);
    }

    private String gerarTokenAleatorio() {
        byte[] randomBytes = new byte[32];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo SHA-256 indisponível.", e);
        }
    }

    @Transactional
    public void excluirUsuario(Long id){
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new UsuarioIdNaoExisteException("Usuário de ID " + id + " não existe!"));
        excluirUsuarioEDependencias(usuario);
    }

    /**
     * Exclui definitivamente a conta do usuário autenticado e todos os seus dados pessoais/financeiros (LGPD Art. 18, VI).
     */
    @Transactional
    public void excluirContaLogada() {
        Usuario usuario = buscarUsuarioLogado();
        excluirUsuarioEDependencias(usuario);
    }

    @Transactional
    public int limparContasNaoVerificadasExpiradas(java.time.Duration retencao) {
        java.time.LocalDateTime limiteCriacao = java.time.LocalDateTime.now().minus(retencao);
        java.time.Instant agora = java.time.Instant.now();
        List<Usuario> expirados = usuarioRepository.listarNaoVerificadosExpirados(limiteCriacao, agora);
        for (Usuario usuario : expirados) {
            excluirUsuarioEDependencias(usuario);
        }
        return expirados.size();
    }

    private void excluirUsuarioEDependencias(Usuario usuario) {
        Long uid = usuario.getId();
        Long familiaId = usuario.getFamilia() != null ? usuario.getFamilia().getId() : null;

        if (entityManager != null) {
            entityManager.createQuery(
                    "DELETE FROM AporteMeta a WHERE a.usuario.id = :uid OR a.meta.usuario.id = :uid OR a.contaOrigem.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Transacao t WHERE t.contaFinanceira.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Meta m WHERE m.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM AssinaturaRecorrente a WHERE a.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM ConsultorFeedback f WHERE f.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM ContaFinanceira c WHERE c.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM ChaveIaUsuario c WHERE c.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM UsuarioPluggyIntegracao p WHERE p.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM UsuarioConquista uc WHERE uc.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Notificacao n WHERE n.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Convite c WHERE c.destinatario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Marcador m WHERE m.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Post p WHERE p.usuario.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();

            if (familiaId != null) {
                boolean eraAdminFamilia = usuario.isAdminFamilia();
                usuario.setFamilia(null);
                usuario.setAdminFamilia(false);
                usuarioRepository.saveAndFlush(usuario);
                Long restantes = entityManager.createQuery(
                        "SELECT COUNT(u) FROM Usuario u WHERE u.familia.id = :fid", Long.class)
                        .setParameter("fid", familiaId)
                        .getSingleResult();
                if (restantes != null && restantes == 0L) {
                    entityManager.createQuery("DELETE FROM Convite c WHERE c.familia.id = :fid")
                            .setParameter("fid", familiaId)
                            .executeUpdate();
                    entityManager.createQuery("DELETE FROM Familia f WHERE f.id = :fid")
                            .setParameter("fid", familiaId)
                            .executeUpdate();
                } else if (eraAdminFamilia) {
                    Long adminsRestantes = entityManager.createQuery(
                            "SELECT COUNT(u) FROM Usuario u WHERE u.familia.id = :fid AND u.adminFamilia = true", Long.class)
                            .setParameter("fid", familiaId)
                            .getSingleResult();
                    if (adminsRestantes == null || adminsRestantes == 0L) {
                        List<Usuario> membrosRestantes = entityManager.createQuery(
                                "SELECT u FROM Usuario u WHERE u.familia.id = :fid ORDER BY u.id ASC", Usuario.class)
                                .setParameter("fid", familiaId)
                                .setMaxResults(1)
                                .getResultList();
                        if (!membrosRestantes.isEmpty()) {
                            Usuario sucessor = membrosRestantes.get(0);
                            sucessor.setAdminFamilia(true);
                            usuarioRepository.save(sucessor);
                            usuarioAuthCacheService.evictPorUsuario(sucessor);
                        }
                    }
                }
            }

            entityManager.createQuery("UPDATE Familia f SET f.criador = null WHERE f.criador.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
            entityManager.createQuery("DELETE FROM Usuario u WHERE u.id = :uid")
                    .setParameter("uid", uid)
                    .executeUpdate();
        } else {
            usuarioRepository.delete(usuario);
        }

        usuarioAuthCacheService.evictPorUsuario(usuario);
    }

    public Usuario buscarUsuarioPorEmail(String email){
        return usuarioRepository.findByEmail(email).orElseThrow(
                () -> new RuntimeException("Usuário de email " + email + " não encontrado!")
        );
    }

    @Transactional
    public void tornarAdminFamilia(Long id){}

//    public Usuario buscarUsuarioAutenticado(Principal principal) {
//        return buscarUsuarioAutenticado(principal, null);
//    }

    public Usuario buscarUsuarioAutenticado(Principal principal, String usernameFallback) {
        if (principal != null && principal.getName() != null && !principal.getName().isBlank()) {
            Usuario usuarioAutenticado = usuarioRepository.findByUsername(principal.getName());
            if (usuarioAutenticado == null) {
                throw new RuntimeException("Usuário autenticado não encontrado");
            }
            return usuarioAutenticado;
        }

        // Temporario: permite operar sem autenticacao formal enquanto o fluxo de login nao existe.
        if (usernameFallback == null || usernameFallback.isBlank()) {
            throw new RuntimeException("Usuário não autenticado. Informe o parâmetro 'username' temporariamente.");
        }

        Usuario usuarioFallback = usuarioRepository.findByUsername(usernameFallback);
        if (usuarioFallback == null) {
            throw new RuntimeException("Usuário informado não encontrado");
        }
        return usuarioFallback;
    }
}