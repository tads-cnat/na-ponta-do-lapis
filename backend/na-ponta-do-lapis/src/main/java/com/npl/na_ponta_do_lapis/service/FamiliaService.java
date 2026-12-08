package com.npl.na_ponta_do_lapis.service;
import com.npl.na_ponta_do_lapis.entity.Familia;
import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.ContaFinanceira;
import com.npl.na_ponta_do_lapis.entity.enums.Papel;

import com.npl.na_ponta_do_lapis.repository.FamiliaRepository;
import com.npl.na_ponta_do_lapis.repository.TransacaoRepository;
import com.npl.na_ponta_do_lapis.repository.ContaFinanceiraRepository;

import com.npl.na_ponta_do_lapis.repository.UsuarioRepository;
import com.npl.na_ponta_do_lapis.security.UsuarioAuthCacheService;
import com.npl.na_ponta_do_lapis.web.dto.FamiliaDTO;
import com.npl.na_ponta_do_lapis.web.dto.FamiliaResponseDTO;
import com.npl.na_ponta_do_lapis.web.dto.TransacaoFamiliaDTO;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioResponseDTO;
import com.npl.na_ponta_do_lapis.web.dto.ContaFinanceiraFamiliaDTO;
import com.npl.na_ponta_do_lapis.web.exception.BusinessException;
import com.npl.na_ponta_do_lapis.web.exception.NaoEAdminFamiliaException;
import com.npl.na_ponta_do_lapis.web.exception.NaoEdaMesmaFamiliaException;
import com.npl.na_ponta_do_lapis.web.exception.NotFoundException;
import com.npl.na_ponta_do_lapis.web.exception.UsuarioIdNaoExisteException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.transaction.Transactional;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;

@Service
public class FamiliaService {

    public record SugestaoUsuarioConviteDTO(
            Long id,
            String username,
            String nome,
            String emailMascarado,
            String fotoPerfil
    ) {}

    private final FamiliaRepository familiaRepository;
    private final UsuarioRepository usuarioRepository;
    private final TransacaoRepository transacaoRepository;
    private final UsuarioService usuarioService;
    private final ContaFinanceiraRepository contaFinanceiraRepository;
    private final UsuarioAuthCacheService usuarioAuthCacheService;

    @PersistenceContext
    private EntityManager entityManager;

    public FamiliaService(
            FamiliaRepository familiaRepository,
            UsuarioRepository usuarioRepository,
            ContaFinanceiraRepository contaFinanceiraRepository,
            TransacaoRepository transacaoRepository,
            UsuarioService usuarioService,
            UsuarioAuthCacheService usuarioAuthCacheService
    ) {
        this.familiaRepository = familiaRepository;
        this.usuarioRepository = usuarioRepository;
        this.contaFinanceiraRepository = contaFinanceiraRepository;
        this.transacaoRepository = transacaoRepository;
        this.usuarioService = usuarioService;
        this.usuarioAuthCacheService = usuarioAuthCacheService;
    }

    @Transactional
    public FamiliaResponseDTO criarFamilia(FamiliaDTO familiaDTO) {
        Usuario criador = usuarioService.buscarUsuarioLogado();
        if (criador.getFamilia() != null) {
            throw new BusinessException("Você já pertence a uma família. Saia dela antes de criar outra.");
        }

        Familia familia = familiaDTO.toEntity();
        familia.setCriador(criador);
        familia.setCodigoConvite(gerarCodigoConviteUnico());
        familiaRepository.save(familia);

        criador.setFamilia(familia);
        criador.setAdminFamilia(true);
        usuarioRepository.save(criador);
        usuarioAuthCacheService.evictPorUsuario(criador);

        return new FamiliaResponseDTO(familia);
    }

    @Transactional
    public void excluirFamilia(Long id){
        validarAdminDaFamiliaOuAdminSite(id);
        Familia familia = familiaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));
        if (familia.getMembros() != null) {
            for (Usuario membro : familia.getMembros()) {
                membro.setFamilia(null);
                membro.setAdminFamilia(false);
                usuarioRepository.save(membro);
                usuarioAuthCacheService.evictPorUsuario(membro);
            }
        }
        limparReferenciasFamiliaParaExclusao(id);
        familiaRepository.deleteById(id);
    }

    @Transactional
    public void sairDaFamilia(Long familiaId) {
        Usuario logado = usuarioService.buscarUsuarioLogado();
        if (logado.getFamilia() == null || !Objects.equals(logado.getFamilia().getId(), familiaId)) {
            throw new AccessDeniedException("Você não pertence a esta família.");
        }

        Familia familia = familiaRepository.findById(familiaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));

        List<Usuario> restantes = familia.getMembros() == null
                ? List.of()
                : familia.getMembros().stream()
                        .filter(m -> !Objects.equals(m.getId(), logado.getId()))
                        .toList();

        boolean eraCriador = Objects.equals(familia.resolverCriadorId(), logado.getId());

        logado.setFamilia(null);
        logado.setAdminFamilia(false);
        usuarioRepository.save(logado);
        usuarioAuthCacheService.evictPorUsuario(logado);

        if (restantes.isEmpty()) {
            familia.setCriador(null);
            familiaRepository.save(familia);
            limparReferenciasFamiliaParaExclusao(familiaId);
            familiaRepository.deleteById(familiaId);
            return;
        }

        boolean temOutroAdmin = restantes.stream().anyMatch(Usuario::isAdminFamilia);
        Usuario novoResponsavel = restantes.stream()
                .filter(Usuario::isAdminFamilia)
                .min(Comparator.comparing(Usuario::getId))
                .orElseGet(() -> restantes.stream()
                        .min(Comparator.comparing(Usuario::getId))
                        .orElse(restantes.get(0)));

        if (!temOutroAdmin) {
            novoResponsavel.setAdminFamilia(true);
            usuarioRepository.save(novoResponsavel);
            usuarioAuthCacheService.evictPorUsuario(novoResponsavel);
        }

        if (eraCriador || familia.getCriador() == null) {
            familia.setCriador(novoResponsavel);
            familiaRepository.save(familia);
        }
    }

    public List<SugestaoUsuarioConviteDTO> buscarSugestoesUsuariosParaConvite(String termo) {
        if (termo == null) {
            return List.of();
        }
        String limpo = termo.trim().replaceAll("^@+", "");
        if (limpo.isEmpty()) {
            return List.of();
        }
        Usuario logado = tentarObterUsuarioLogado();
        Long excluirId = logado != null ? logado.getId() : null;
        return usuarioRepository.buscarSugestoesParaConvite(limpo, excluirId, PageRequest.of(0, 5))
                .stream()
                .map(u -> new SugestaoUsuarioConviteDTO(
                        u.getId(),
                        u.getUsername(),
                        u.getNome(),
                        mascararEmail(u.getEmail()),
                        u.getFotoPerfil()
                ))
                .toList();
    }

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void corrigirFamiliasSemAdminNoStartup() {
        try {
            for (Familia familia : familiaRepository.findAllComMembrosECriador()) {
                garantirAdminNaFamilia(familia);
                if (familia.getCodigoConvite() == null || familia.getCodigoConvite().isBlank()) {
                    familia.setCodigoConvite(gerarCodigoConviteUnico());
                    familiaRepository.save(familia);
                }
            }
        } catch (Exception ignored) {
            // Não impede o boot da aplicação
        }
    }

    private String gerarCodigoConviteUnico() {
        final String alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        java.security.SecureRandom random = new java.security.SecureRandom();
        for (int tentativa = 0; tentativa < 20; tentativa++) {
            StringBuilder sb = new StringBuilder(8);
            for (int i = 0; i < 8; i++) {
                sb.append(alfabeto.charAt(random.nextInt(alfabeto.length())));
            }
            String candidato = sb.toString();
            if (!familiaRepository.existsByCodigoConviteIgnoreCase(candidato)) {
                return candidato;
            }
        }
        return java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
    }

    private void garantirAdminNaFamilia(Familia familia) {
        if (familia == null || familia.getMembros() == null || familia.getMembros().isEmpty()) {
            return;
        }
        boolean temAdmin = familia.getMembros().stream().anyMatch(Usuario::isAdminFamilia);
        if (temAdmin) {
            return;
        }
        Usuario escolhido = null;
        if (familia.getCriador() != null) {
            Long cid = familia.getCriador().getId();
            escolhido = familia.getMembros().stream()
                    .filter(m -> Objects.equals(m.getId(), cid))
                    .findFirst()
                    .orElse(null);
        }
        if (escolhido == null) {
            escolhido = familia.getMembros().stream()
                    .min(Comparator.comparing(Usuario::getId))
                    .orElse(familia.getMembros().get(0));
        }
        escolhido.setAdminFamilia(true);
        usuarioRepository.save(escolhido);
        if (familia.getCriador() == null) {
            familia.setCriador(escolhido);
            familiaRepository.save(familia);
        }
        usuarioAuthCacheService.evictPorUsuario(escolhido);
    }

    private void limparReferenciasFamiliaParaExclusao(Long familiaId) {
        if (entityManager == null) {
            return;
        }
        entityManager.createQuery("DELETE FROM Convite c WHERE c.familia.id = :fid")
                .setParameter("fid", familiaId)
                .executeUpdate();
        entityManager.createQuery("UPDATE Meta m SET m.familia = NULL WHERE m.familia.id = :fid")
                .setParameter("fid", familiaId)
                .executeUpdate();
        entityManager.flush();
    }

    private String mascararEmail(String email) {
        if (email == null || !email.contains("@")) {
            return "";
        }
        int at = email.indexOf('@');
        String local = email.substring(0, at);
        String dominio = email.substring(at);
        if (local.length() <= 2) {
            return local.charAt(0) + "***" + dominio;
        }
        return local.substring(0, 2) + "***" + dominio;
    }

    @Transactional
    public FamiliaResponseDTO editarFamilia(Long id, FamiliaDTO familiaDTO){
        validarAdminDaFamiliaOuAdminSite(id);
        Familia familia = familiaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));
        if (familiaDTO.nome() != null){
            if (familiaDTO.nome().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nome da família não pode ser vazio.");
            }
            familia.setNome(familiaDTO.nome());
        }
        if (familiaDTO.foto() != null){
            familia.setFotoFamilia(familiaDTO.foto());
        }
        familiaRepository.save(familia);
        if (familia.getMembros() != null) {
            familia.getMembros().forEach(usuarioAuthCacheService::evictPorUsuario);
        }
        return new FamiliaResponseDTO(familia);
    }

    @Transactional
    public FamiliaResponseDTO adicionarUsuarioNaFamilia(String username, Long id_familia){
        validarAdminDaFamiliaOuAdminSite(id_familia);
        Familia familia = familiaRepository.findById(id_familia)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));
        String limpo = username == null ? "" : username.trim().replaceAll("^@+", "");
        Usuario usuario = usuarioRepository.findByUsernameIgnoreCase(limpo)
                .or(() -> usuarioRepository.findByEmailIgnoreCase(limpo))
                .orElseGet(() -> usuarioRepository.findByUsername(limpo));
        if (usuario == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não foi encontrado.");
        }
        if (usuario.getFamilia() != null){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Usuário já pertence a uma família.");
        }
        usuario.setFamilia(familia);
        usuarioRepository.save(usuario);
        usuarioAuthCacheService.evictPorUsuario(usuario);
        return new FamiliaResponseDTO(familia);
    }

    @Transactional
    public FamiliaResponseDTO removerUsuarioNaFamilia(String username, Long id_familia){
        validarAdminDaFamiliaOuAdminSite(id_familia);
        Familia familia = familiaRepository.findById(id_familia)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));
        String limpo = username == null ? "" : username.trim().replaceAll("^@+", "");
        Usuario usuario = usuarioRepository.findByUsernameIgnoreCase(limpo)
                .or(() -> usuarioRepository.findByEmailIgnoreCase(limpo))
                .orElseGet(() -> usuarioRepository.findByUsername(limpo));
        if (usuario == null){
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não foi encontrado.");
        }
        if (usuario.getFamilia() == null || !usuario.getFamilia().equals(familia)){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Usuário não pertence a essa família.");
        }
        if (Objects.equals(familia.resolverCriadorId(), usuario.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "O criador da família não pode ser removido.");
        }
        boolean eraAdmin = usuario.isAdminFamilia();
        usuario.setFamilia(null);
        usuario.setAdminFamilia(false);
        usuarioRepository.save(usuario);
        usuarioAuthCacheService.evictPorUsuario(usuario);

        if (eraAdmin && familia.getMembros() != null) {
            List<Usuario> restantes = familia.getMembros().stream()
                    .filter(m -> !Objects.equals(m.getId(), usuario.getId()))
                    .toList();
            boolean temOutroAdmin = restantes.stream().anyMatch(Usuario::isAdminFamilia);
            if (!temOutroAdmin && !restantes.isEmpty()) {
                Usuario sucessor = restantes.stream()
                        .min(Comparator.comparing(Usuario::getId))
                        .orElse(restantes.get(0));
                sucessor.setAdminFamilia(true);
                usuarioRepository.save(sucessor);
                usuarioAuthCacheService.evictPorUsuario(sucessor);
            }
        }
        return new FamiliaResponseDTO(familia);
    }

    @Transactional
    public UsuarioResponseDTO promoverParaAdminFamilia(Long userId, Long solicitanteId) {
        Usuario novoAdmin = usuarioRepository.findById(userId)
                .orElseThrow(() -> new UsuarioIdNaoExisteException("Usuário não encontrado"));

        Usuario solicitante = usuarioRepository.findById(solicitanteId)
                .orElseThrow(() -> new UsuarioIdNaoExisteException("Solicitante não encontrado"));

        if (!solicitante.isAdminFamilia()){
            throw new NaoEAdminFamiliaException("Apenas administradores da família podem promover outros membros.");
        }

        if (novoAdmin.getFamilia() == null || !novoAdmin.getFamilia().equals(solicitante.getFamilia())){
            throw new NaoEdaMesmaFamiliaException("Você só pode promover membros da sua própria família.");
        }

        novoAdmin.setAdminFamilia(true);
        usuarioRepository.save(novoAdmin);
        usuarioAuthCacheService.evictPorUsuario(novoAdmin);
        return new UsuarioResponseDTO(novoAdmin);
    }

    public List<FamiliaResponseDTO> listarFamilias(){
        return familiaRepository.findAllComMembrosECriador()
                .stream()
                .map(FamiliaResponseDTO::new)
                .toList();
    }

    @Transactional
    public FamiliaResponseDTO buscarFamiliaPorID(Long id){
        validarMembroOuAdminSite(id);
        Familia familia = familiaRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Família de ID " + id + " não existe!"));
        garantirAdminNaFamilia(familia);
        return new FamiliaResponseDTO(familia);
    }

    @Transactional
    public List<UsuarioResponseDTO> listarMembrosDaFamilia(Long familiaId) {
        validarMembroOuAdminSite(familiaId);
        Familia familia = familiaRepository.findById(familiaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Família não foi encontrada."));

        garantirAdminNaFamilia(familia);

        if (familia.getMembros() == null) {
            return List.of();
        }

        return familia.getMembros().stream()
                .map(UsuarioResponseDTO::new)
                .toList();
    }
    public List<TransacaoFamiliaDTO> listarTransacoesDaFamilia(Long familiaId) {
        validarMembroOuAdminSite(familiaId);
        return transacaoRepository.buscarTransacoesDaFamilia(familiaId)
                .stream()
                .map(TransacaoFamiliaDTO::new)
                .toList();
    }
    public List<ContaFinanceiraFamiliaDTO> listarContasDaFamilia(Long familiaId) {
        validarMembroOuAdminSite(familiaId);
        return contaFinanceiraRepository.findByFamilia(familiaId)
                .stream()
                .map(ContaFinanceiraFamiliaDTO::new)
                .toList();
    }
    public List<TransacaoFamiliaDTO> listarTransacoesDaFamiliaPorDescricao(Long familiaId, String descricao) {
        validarMembroOuAdminSite(familiaId);
        return transacaoRepository.buscarTransacoesDaFamiliaPorDescricao(familiaId, descricao)
                .stream()
                .map(TransacaoFamiliaDTO::new)
                .toList();
    }

    private void validarMembroOuAdminSite(Long familiaId) {
        Usuario logado = tentarObterUsuarioLogado();
        if (logado == null || logado.getPapel() == Papel.ADMIN_SITE) {
            return;
        }
        Long minhaFamiliaId = logado.getFamilia() != null ? logado.getFamilia().getId() : null;
        if (!Objects.equals(minhaFamiliaId, familiaId)) {
            throw new AccessDeniedException("Você não pertence a esta família.");
        }
    }

    private void validarAdminDaFamiliaOuAdminSite(Long familiaId) {
        Usuario logado = tentarObterUsuarioLogado();
        if (logado == null || logado.getPapel() == Papel.ADMIN_SITE) {
            return;
        }
        Long minhaFamiliaId = logado.getFamilia() != null ? logado.getFamilia().getId() : null;
        if (!Objects.equals(minhaFamiliaId, familiaId) || !logado.isAdminFamilia()) {
            throw new AccessDeniedException("Apenas administradores desta família podem realizar esta ação.");
        }
    }

    private Usuario tentarObterUsuarioLogado() {
        try {
            return usuarioService.buscarUsuarioLogado();
        } catch (Exception e) {
            return null;
        }
    }
}