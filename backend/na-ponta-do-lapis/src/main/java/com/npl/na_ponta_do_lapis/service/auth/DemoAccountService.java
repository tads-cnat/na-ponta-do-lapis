package com.npl.na_ponta_do_lapis.service.auth;

import com.npl.na_ponta_do_lapis.entity.AssinaturaRecorrente;
import com.npl.na_ponta_do_lapis.entity.ChaveIaDemo;
import com.npl.na_ponta_do_lapis.entity.ConfiguracaoDemo;
import com.npl.na_ponta_do_lapis.entity.ContaFinanceira;
import com.npl.na_ponta_do_lapis.entity.Familia;
import com.npl.na_ponta_do_lapis.entity.Marcador;
import com.npl.na_ponta_do_lapis.entity.Meta;
import com.npl.na_ponta_do_lapis.entity.TipoCategoria;
import com.npl.na_ponta_do_lapis.entity.Transacao;
import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.enums.EstadoTransacao;
import com.npl.na_ponta_do_lapis.entity.enums.FrequenciaRecorrencia;
import com.npl.na_ponta_do_lapis.entity.enums.Moeda;
import com.npl.na_ponta_do_lapis.entity.enums.Papel;
import com.npl.na_ponta_do_lapis.entity.enums.StatusMeta;
import com.npl.na_ponta_do_lapis.entity.enums.StatusRecorrencia;
import com.npl.na_ponta_do_lapis.entity.enums.TipoConta;
import com.npl.na_ponta_do_lapis.entity.enums.TipoMeta;
import com.npl.na_ponta_do_lapis.entity.enums.TipoTransacao;
import com.npl.na_ponta_do_lapis.repository.AssinaturaRecorrenteRepository;
import com.npl.na_ponta_do_lapis.repository.ChaveIaDemoRepository;
import com.npl.na_ponta_do_lapis.repository.ConfiguracaoDemoRepository;
import com.npl.na_ponta_do_lapis.repository.ContaFinanceiraRepository;
import com.npl.na_ponta_do_lapis.repository.FamiliaRepository;
import com.npl.na_ponta_do_lapis.repository.MarcadorRepository;
import com.npl.na_ponta_do_lapis.repository.MetaRepository;
import com.npl.na_ponta_do_lapis.repository.TipoCategoriaRepository;
import com.npl.na_ponta_do_lapis.repository.TransacaoRepository;
import com.npl.na_ponta_do_lapis.repository.UsuarioRepository;
import com.npl.na_ponta_do_lapis.security.jwt.JwtUtil;
import com.npl.na_ponta_do_lapis.service.ConquistaService;
import com.npl.na_ponta_do_lapis.service.crypto.CryptoService;
import com.npl.na_ponta_do_lapis.service.fatura.ia.ProvedorIa;
import com.npl.na_ponta_do_lapis.service.security.ApiRateLimitService;
import com.npl.na_ponta_do_lapis.web.dto.auth.TokenResponseDTO;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * Gerencia a conta demonstração pública em 1 clique, garantindo dados realistas,
 * proteção contra edição de credenciais e economia de cota de IA no Grafith.
 */
@Service
public class DemoAccountService {

    private static final Logger log = LoggerFactory.getLogger(DemoAccountService.class);

    public enum DemoLimitResult {
        PERMITIDO,
        LIMITE_IP,
        LIMITE_GLOBAL
    }

    public record CredencialDemo(ProvedorIa provedor, String apiKey, String apelido) {}

    public record AdminChaveIaDemoDTO(
            Long id,
            String apelido,
            String provedor,
            String chaveMascarada,
            int ordem,
            boolean ativa,
            LocalDateTime criadoEm,
            String criadoPor
    ) {}

    public record AdminChaveIaDemoRequestDTO(
            String apelido,
            String provedor,
            String apiKey
    ) {}

    public record AdminDemoConfigDTO(
            boolean habilitada,
            int limitePerguntasLivresPorIp,
            int limiteDiarioGlobal,
            int intervaloResetHoras,
            LocalDateTime ultimoResetEm,
            LocalDateTime atualizadoEm,
            String atualizadoPor,
            List<AdminChaveIaDemoDTO> chaves
    ) {}

    public record AdminDemoConfigRequestDTO(
            Boolean habilitada,
            Integer limitePerguntasLivresPorIp,
            Integer limiteDiarioGlobal,
            Integer intervaloResetHoras
    ) {}

    private static final String DEMO_EMAIL = "demo@napontadolapis.app";
    private static final String DEMO_PARTNER_EMAIL = "ana.demo@napontadolapis.app";
    private static final String DEMO_AVATAR_URL = "/demo-avatar.jpg";
    private static final String DEMO_PARTNER_AVATAR_URL = "/demo-parceiro-avatar.jpg";
    private static final String DEMO_FAMILIA_AVATAR_URL = "/demo-familia-avatar.jpg";
    private static final String DEMO_FAMILIA_NOME = "Família Demo";
    private static final boolean DEFAULT_ENABLED = true;
    private static final int DEFAULT_FREE_LIMIT_PER_IP = 3;
    private static final int DEFAULT_DAILY_GLOBAL_LIMIT = 150;
    private static final int DEFAULT_RESET_INTERVAL_HOURS = 6;

    private final UsuarioRepository usuarioRepository;
    private final TipoCategoriaRepository categoriaRepository;
    private final ContaFinanceiraRepository contaRepository;
    private final MarcadorRepository marcadorRepository;
    private final TransacaoRepository transacaoRepository;
    private final MetaRepository metaRepository;
    private final AssinaturaRecorrenteRepository assinaturaRepository;
    private final ConfiguracaoDemoRepository configuracaoDemoRepository;
    private final ChaveIaDemoRepository chaveIaDemoRepository;
    private final ConquistaService conquistaService;
    private final CryptoService cryptoService;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final ApiRateLimitService apiRateLimitService;

    @PersistenceContext
    private EntityManager entityManager;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private FamiliaRepository familiaRepository;

    public DemoAccountService(
            UsuarioRepository usuarioRepository,
            TipoCategoriaRepository categoriaRepository,
            ContaFinanceiraRepository contaRepository,
            MarcadorRepository marcadorRepository,
            TransacaoRepository transacaoRepository,
            MetaRepository metaRepository,
            AssinaturaRecorrenteRepository assinaturaRepository,
            ConfiguracaoDemoRepository configuracaoDemoRepository,
            ChaveIaDemoRepository chaveIaDemoRepository,
            ConquistaService conquistaService,
            CryptoService cryptoService,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            ApiRateLimitService apiRateLimitService) {
        this.usuarioRepository = usuarioRepository;
        this.categoriaRepository = categoriaRepository;
        this.contaRepository = contaRepository;
        this.marcadorRepository = marcadorRepository;
        this.transacaoRepository = transacaoRepository;
        this.metaRepository = metaRepository;
        this.assinaturaRepository = assinaturaRepository;
        this.configuracaoDemoRepository = configuracaoDemoRepository;
        this.chaveIaDemoRepository = chaveIaDemoRepository;
        this.conquistaService = conquistaService;
        this.cryptoService = cryptoService;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.apiRateLimitService = apiRateLimitService;
    }

    public boolean isEnabled() {
        return configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .map(ConfiguracaoDemo::isHabilitada)
                .orElse(DEFAULT_ENABLED);
    }

    public String getDemoEmail() {
        return DEMO_EMAIL;
    }

    public boolean isDemoUser(Usuario usuario) {
        return usuario != null && isDemoEmail(usuario.getEmail());
    }

    public boolean isDemoEmail(String email) {
        if (email == null) return false;
        String limpo = email.trim();
        return DEMO_EMAIL.equalsIgnoreCase(limpo) || DEMO_PARTNER_EMAIL.equalsIgnoreCase(limpo);
    }

    @Transactional(readOnly = true)
    public AdminDemoConfigDTO obterConfiguracaoAdmin() {
        ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .orElseGet(this::criarConfiguracaoPadraoEmMemoria);

        List<AdminChaveIaDemoDTO> chaves = chaveIaDemoRepository.findAllByOrderByOrdemAscIdAsc().stream()
                .map(c -> new AdminChaveIaDemoDTO(
                        c.getId(),
                        c.getApelido(),
                        c.getProvedor().name(),
                        mascararChave(decifrarChaveSegura(c.getApiKeyCriptografada())),
                        c.getOrdem(),
                        c.isAtiva(),
                        c.getCriadoEm(),
                        c.getCriadoPor()
                ))
                .toList();

        return new AdminDemoConfigDTO(
                cfg.isHabilitada(),
                cfg.getLimitePerguntasLivresPorIp(),
                cfg.getLimiteDiarioGlobal(),
                cfg.getIntervaloResetHoras(),
                cfg.getUltimoResetEm(),
                cfg.getAtualizadoEm(),
                cfg.getAtualizadoPor(),
                chaves
        );
    }

    @Transactional
    public AdminDemoConfigDTO atualizarConfiguracaoAdmin(AdminDemoConfigRequestDTO req, String adminEmail) {
        ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .orElseGet(this::criarConfiguracaoPadraoEmMemoria);

        if (req.habilitada() != null) {
            cfg.setHabilitada(req.habilitada());
        }
        if (req.limitePerguntasLivresPorIp() != null) {
            cfg.setLimitePerguntasLivresPorIp(Math.max(0, Math.min(50, req.limitePerguntasLivresPorIp())));
        }
        if (req.limiteDiarioGlobal() != null) {
            cfg.setLimiteDiarioGlobal(Math.max(0, Math.min(5000, req.limiteDiarioGlobal())));
        }
        if (req.intervaloResetHoras() != null) {
            cfg.setIntervaloResetHoras(Math.max(0, Math.min(168, req.intervaloResetHoras())));
        }
        cfg.setAtualizadoEm(LocalDateTime.now());
        cfg.setAtualizadoPor(adminEmail);

        configuracaoDemoRepository.save(cfg);
        return obterConfiguracaoAdmin();
    }

    @Transactional
    public AdminDemoConfigDTO adicionarChaveDemo(AdminChaveIaDemoRequestDTO req, String adminEmail) {
        if (req == null || req.apiKey() == null || req.apiKey().isBlank()) {
            throw new IllegalArgumentException("Informe uma chave de API válida.");
        }
        ProvedorIa provedor = parseProvedor(req.provedor(), ProvedorIa.GEMINI);
        List<ChaveIaDemo> existentes = chaveIaDemoRepository.findAllByOrderByOrdemAscIdAsc();
        int proximaOrdem = existentes.stream().mapToInt(ChaveIaDemo::getOrdem).max().orElse(0) + 1;

        String apelido = (req.apelido() != null && !req.apelido().isBlank())
                ? req.apelido().trim()
                : provedor.getNomeExibicao() + " #" + proximaOrdem;

        ChaveIaDemo nova = new ChaveIaDemo();
        nova.setApelido(apelido.length() > 80 ? apelido.substring(0, 80) : apelido);
        nova.setProvedor(provedor);
        nova.setApiKeyCriptografada(cryptoService.encrypt(req.apiKey().trim()));
        nova.setOrdem(proximaOrdem);
        nova.setAtiva(true);
        nova.setCriadoPor(adminEmail);
        chaveIaDemoRepository.save(nova);

        return obterConfiguracaoAdmin();
    }

    @Transactional
    public AdminDemoConfigDTO alternarChaveDemo(Long id, String adminEmail) {
        ChaveIaDemo chave = chaveIaDemoRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Chave de demonstração não encontrada."));
        chave.setAtiva(!chave.isAtiva());
        chaveIaDemoRepository.save(chave);
        return obterConfiguracaoAdmin();
    }

    @Transactional
    public AdminDemoConfigDTO removerChaveDemo(Long id, String adminEmail) {
        chaveIaDemoRepository.deleteById(id);
        return obterConfiguracaoAdmin();
    }

    /**
     * Lista todas as credenciais ativas da demo na ordem de prioridade (para fallback automático).
     */
    @Transactional(readOnly = true)
    public List<CredencialDemo> listarCredenciaisIaDemo() {
        List<CredencialDemo> credenciais = new ArrayList<>();

        for (ChaveIaDemo c : chaveIaDemoRepository.findByAtivaTrueOrderByOrdemAscIdAsc()) {
            String decifrada = decifrarChaveSegura(c.getApiKeyCriptografada());
            if (decifrada != null && !decifrada.isBlank()) {
                credenciais.add(new CredencialDemo(c.getProvedor(), decifrada, c.getApelido()));
            }
        }

        return credenciais;
    }

    @Transactional(readOnly = true)
    public Optional<CredencialDemo> obterCredencialIaDemo() {
        List<CredencialDemo> todas = listarCredenciaisIaDemo();
        return todas.isEmpty() ? Optional.empty() : Optional.of(todas.get(0));
    }

    /**
     * Zera e repopula os dados financeiros da conta demonstração preservando o usuário
     * (assim sessões JWT ativas continuam válidas).
     */
    @Transactional
    public synchronized AdminDemoConfigDTO resetarDadosDemo(String origem) {
        log.info("[DemoAccountService] Resetando dados da conta demonstração (origem: {})", origem);
        Usuario demo = usuarioRepository.findByEmailIgnoreCase(DEMO_EMAIL).orElse(null);
        if (demo == null) {
            criarEPopularContaDemo();
        } else {
            demo.setNome("Visitante Demo");
            demo.setFotoPerfil(DEMO_AVATAR_URL);
            usuarioRepository.save(demo);
            limparDadosFinanceirosUsuario(demo.getId());
            popularDadosDemo(demo);
        }

        ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .orElseGet(this::criarConfiguracaoPadraoEmMemoria);
        cfg.setUltimoResetEm(LocalDateTime.now());
        if (origem != null && !origem.isBlank()) {
            cfg.setAtualizadoPor(origem);
            cfg.setAtualizadoEm(LocalDateTime.now());
        }
        configuracaoDemoRepository.save(cfg);

        return obterConfiguracaoAdmin();
    }

    /**
     * Rotina automática que verifica a cada 30 minutos se já passou o intervalo configurado
     * para resetar a conta demonstração.
     */
    @Scheduled(fixedDelay = 30 * 60 * 1000L, initialDelay = 15 * 60 * 1000L)
    public void verificarResetAutomaticoDemo() {
        try {
            ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                    .orElseGet(this::criarConfiguracaoPadraoEmMemoria);
            if (!cfg.isHabilitada() || cfg.getIntervaloResetHoras() <= 0) {
                return;
            }
            if (usuarioRepository.findByEmailIgnoreCase(DEMO_EMAIL).isEmpty()) {
                return;
            }
            LocalDateTime ultimo = cfg.getUltimoResetEm();
            LocalDateTime agora = LocalDateTime.now();
            if (ultimo == null || ultimo.plusHours(cfg.getIntervaloResetHoras()).isBefore(agora)) {
                resetarDadosDemo("rotina-automatica");
            }
        } catch (Exception ex) {
            log.warn("[DemoAccountService] Falha na rotina de reset automático da demo: {}", ex.getMessage());
        }
    }

    private void limparDadosFinanceirosUsuario(Long uid) {
        if (entityManager == null) {
            return;
        }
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
        entityManager.createQuery("DELETE FROM ContaFinanceira c WHERE c.usuario.id = :uid")
                .setParameter("uid", uid)
                .executeUpdate();
        entityManager.createQuery("DELETE FROM UsuarioConquista uc WHERE uc.usuario.id = :uid")
                .setParameter("uid", uid)
                .executeUpdate();
        entityManager.createQuery("DELETE FROM Notificacao n WHERE n.usuario.id = :uid")
                .setParameter("uid", uid)
                .executeUpdate();
        entityManager.createQuery("DELETE FROM Marcador m WHERE m.usuario.id = :uid")
                .setParameter("uid", uid)
                .executeUpdate();
        entityManager.createQuery("DELETE FROM Convite c WHERE c.destinatario.id = :uid")
                .setParameter("uid", uid)
                .executeUpdate();
        entityManager.flush();
    }

    @Transactional
    public synchronized TokenResponseDTO autenticarDemo() {
        if (!isEnabled()) {
            throw new IllegalStateException("Modo demonstração desativado neste ambiente.");
        }

        Usuario demo = usuarioRepository.findByEmailIgnoreCase(DEMO_EMAIL)
                .orElseGet(this::criarEPopularContaDemo);

        if (!demo.isAtivo() || !demo.isEmailVerificado()) {
            demo.setAtivo(true);
            demo.setEmailVerificado(true);
        }
        if (!DEMO_AVATAR_URL.equals(demo.getFotoPerfil())) {
            demo.setFotoPerfil(DEMO_AVATAR_URL);
        }
        demo.setUltimoAcessoEm(LocalDateTime.now());
        demo = usuarioRepository.save(demo);

        if (demo.getFamilia() != null
                && DEMO_FAMILIA_NOME.equals(demo.getFamilia().getNome())
                && !DEMO_FAMILIA_AVATAR_URL.equals(demo.getFamilia().getFotoFamilia())
                && familiaRepository != null) {
            demo.getFamilia().setFotoFamilia(DEMO_FAMILIA_AVATAR_URL);
            familiaRepository.save(demo.getFamilia());
        }

        usuarioRepository.findByEmailIgnoreCase(DEMO_PARTNER_EMAIL).ifPresent(parceira -> {
            if (!DEMO_PARTNER_AVATAR_URL.equals(parceira.getFotoPerfil())) {
                parceira.setFotoPerfil(DEMO_PARTNER_AVATAR_URL);
                usuarioRepository.save(parceira);
            }
        });

        boolean precisaConfigurarFamilia = demo.getFamilia() == null
                || !DEMO_FAMILIA_NOME.equals(demo.getFamilia().getNome())
                || usuarioRepository.findByEmailIgnoreCase(DEMO_PARTNER_EMAIL).isEmpty();
        if (precisaConfigurarFamilia) {
            LocalDate hoje = LocalDate.now();
            garantirFamiliaDemo(
                    demo,
                    buscarCategoria("Alimentação"),
                    buscarCategoria("Saúde"),
                    buscarCategoria("Lazer"),
                    buscarCategoria("Outros"),
                    hoje,
                    hoje.getYear(),
                    hoje.getMonthValue(),
                    hoje.lengthOfMonth()
            );
        }

        String token = jwtUtil.generateToken(
                demo,
                jwtUtil.EXPIRATION_TOKEN(Date.from(Instant.now())),
                demo.getEmail()
        );
        return new TokenResponseDTO(token);
    }

    /**
     * Responde instantaneamente (sem gastar cota de IA) às 4 sugestões prontas do Grafith
     * na conta demonstração, com dados coerentes com o seed.
     */
    public Optional<String> obterRespostaCacheSugestaoDemo(String pergunta) {
        String norm = normalizarPergunta(pergunta);
        if (norm.isEmpty()) {
            return Optional.empty();
        }

        if (norm.contains("onde gastei mais este mes")) {
            return Optional.of("""
                    Analisando suas movimentações deste mês na conta demonstração, seus maiores gastos ficaram concentrados em:

                    - **Moradia e Contas Fixas (Outros):** R$ 1.549,70 (Aluguel R$ 1.150,00, Condomínio R$ 275,00 e Internet R$ 124,70)
                    - **Alimentação:** R$ 582,30 (Supermercado R$ 412,50, iFood R$ 128,40 e Padaria R$ 41,40)
                    - **Transporte:** R$ 186,90 (Gasolina e corridas de Uber)
                    - **Lazer e Assinaturas:** R$ 168,70

                    **Dica do Grafith:** seus gastos variáveis com **iFood** já somam R$ 128,40 no mês. Definir um teto semanal para delivery pode liberar cerca de **R$ 150/mês** para a sua Reserva de Emergência!
                    """.trim());
        }

        if (norm.contains("progresso das minhas metas")) {
            return Optional.of("""
                    Aqui está o retrato atual das suas **3 metas financeiras**:

                    - **Reserva de Emergência:** R$ 3.900,00 de R$ 6.000,00 (**65%** concluído — faltam R$ 2.100,00)
                    - **Viagem de Férias:** R$ 1.200,00 de R$ 3.000,00 (**40%** concluído — faltam R$ 1.800,00)
                    - **Quitar Fatura do Cartão:** R$ 800,00 de R$ 1.000,00 (**80%** concluído — quase lá!)

                    **Dica do Grafith:** você está a apenas **R$ 200,00** de concluir *Quitar Fatura do Cartão* e desbloquear a medalha **Alvo Conquistado**.
                    """.trim());
        }

        if (norm.contains("quanto gasto por mes com assinaturas")) {
            return Optional.of("""
                    Você possui **4 assinaturas recorrentes ativas**, totalizando **R$ 227,50/mês** (R$ 2.730,00/ano):

                    - **Academia Smart Fit:** R$ 119,90/mês (Cartão Nubank)
                    - **Netflix Padrão:** R$ 44,90/mês (Cartão Nubank)
                    - **Spotify Duo:** R$ 27,90/mês (Cartão Nubank)
                    - **Amazon Prime + iCloud+:** R$ 34,80/mês (Cartão Nubank)

                    **Dica do Grafith:** suas assinaturas representam cerca de **5,9%** da sua receita mensal — um nível saudável, mas vale revisar se todos os streamings estão sendo usados com frequência.
                    """.trim());
        }

        if (norm.contains("quando termino de pagar minhas parcelas")) {
            return Optional.of("""
                    Você tem **2 compras parceladas em andamento** no Cartão Nubank:

                    - **Notebook Dell Inspiron** — 6x de R$ 450,00 (você está na **parcela 3 de 6**; faltam **3 parcelas**, total restante de **R$ 1.350,00**)
                    - **Fone Bluetooth ANC** — 4x de R$ 120,00 (você está na **parcela 2 de 4**; faltam **2 parcelas**, total restante de **R$ 240,00**)

                    **Previsão de alívio no orçamento:** em **2 meses** o Fone termina (liberando R$ 120/mês) e em **3 meses** o Notebook é quitado (liberando mais **R$ 450/mês**, totalizando **R$ 570/mês** livres!).
                    """.trim());
        }

        return Optional.empty();
    }

    public DemoLimitResult tentarConsumirPerguntaLivreDemo(String clientIp) {
        ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .orElseGet(this::criarConfiguracaoPadraoEmMemoria);

        int limiteIp = cfg.getLimitePerguntasLivresPorIp();
        int limiteGlobal = cfg.getLimiteDiarioGlobal();
        if (limiteIp <= 0) {
            return DemoLimitResult.LIMITE_IP;
        }
        if (limiteGlobal <= 0) {
            return DemoLimitResult.LIMITE_GLOBAL;
        }

        String ip = (clientIp == null || clientIp.isBlank()) ? "unknown" : clientIp.trim();
        boolean ipOk = apiRateLimitService.allow(
                "demo:consultor:ip:" + ip,
                limiteIp,
                Duration.ofHours(12)
        );
        if (!ipOk) {
            return DemoLimitResult.LIMITE_IP;
        }
        boolean globalOk = apiRateLimitService.allow(
                "demo:consultor:global",
                limiteGlobal,
                Duration.ofHours(24)
        );
        if (!globalOk) {
            return DemoLimitResult.LIMITE_GLOBAL;
        }
        return DemoLimitResult.PERMITIDO;
    }

    public String mensagemFallbackLimite(DemoLimitResult resultado) {
        ConfiguracaoDemo cfg = configuracaoDemoRepository.findById(ConfiguracaoDemo.SINGLETON_ID)
                .orElseGet(this::criarConfiguracaoPadraoEmMemoria);
        int limiteIp = cfg.getLimitePerguntasLivresPorIp();

        if (resultado == DemoLimitResult.LIMITE_IP) {
            if (limiteIp <= 0) {
                return "No modo demonstração, clique nas **perguntas sugeridas** acima para ver análises instantâneas do Grafith — ou crie sua conta gratuita para conversar sem limites!";
            }
            return "No modo demonstração você tem até **" + limiteIp
                    + " perguntas livres** para testar a IA. Você pode continuar clicando nas **perguntas sugeridas** acima (ilimitadas!) ou criar sua conta gratuita para conversar sem limites com o Grafith.";
        }
        return "O modo demonstração atingiu o limite temporário de perguntas livres simultâneas. Experimente clicar em uma das **perguntas sugeridas** acima (respostas instantâneas!) ou crie sua conta gratuita para usar o Grafith com seus próprios dados.";
    }

    private ConfiguracaoDemo criarConfiguracaoPadraoEmMemoria() {
        ConfiguracaoDemo cfg = new ConfiguracaoDemo();
        cfg.setId(ConfiguracaoDemo.SINGLETON_ID);
        cfg.setHabilitada(DEFAULT_ENABLED);
        cfg.setLimitePerguntasLivresPorIp(DEFAULT_FREE_LIMIT_PER_IP);
        cfg.setLimiteDiarioGlobal(DEFAULT_DAILY_GLOBAL_LIMIT);
        cfg.setIntervaloResetHoras(DEFAULT_RESET_INTERVAL_HOURS);
        return cfg;
    }

    private String decifrarChaveSegura(String criptografada) {
        if (criptografada == null || criptografada.isBlank()) {
            return null;
        }
        try {
            return cryptoService.decrypt(criptografada);
        } catch (Exception ex) {
            log.warn("[DemoAccountService] Falha ao decifrar chave de IA da demo: {}", ex.getMessage());
            return null;
        }
    }

    private String mascararChave(String chave) {
        if (chave == null || chave.isBlank()) {
            return "";
        }
        if (chave.length() <= 8) {
            return "••••" + chave.substring(Math.max(0, chave.length() - 2));
        }
        return chave.substring(0, 4) + "••••" + chave.substring(chave.length() - 4);
    }

    private ProvedorIa parseProvedor(String valor, ProvedorIa padrao) {
        if (valor == null || valor.isBlank()) {
            return padrao;
        }
        try {
            return ProvedorIa.valueOf(valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return padrao;
        }
    }

    public String mensagemFallbackIndisponivel() {
        return "Estou com alto volume de acessos na demonstração agora. Clique em uma das **perguntas sugeridas** acima para ver minhas análises instantâneas sobre gastos, metas, assinaturas e parcelas — ou crie sua conta gratuita!";
    }

    private Usuario criarEPopularContaDemo() {
        log.info("[DemoAccountService] Criando e populando conta demonstração: {}", DEMO_EMAIL);

        Usuario demo = new Usuario();
        demo.setNome("Visitante Demo");
        demo.setEmail(DEMO_EMAIL);
        demo.setUsername(gerarUsernameDemoDisponivel());
        demo.setFotoPerfil(DEMO_AVATAR_URL);
        demo.setSenha(passwordEncoder.encode(UUID.randomUUID().toString() + "Demo#2026"));
        demo.setPapel(Papel.USUARIO);
        demo.setAtivo(true);
        demo.setEmailVerificado(true);
        demo.setMoedaPadrao(Moeda.BRL);
        demo = usuarioRepository.save(demo);

        popularDadosDemo(demo);
        return demo;
    }

    private void popularDadosDemo(Usuario demo) {
        TipoCategoria catAlimentacao = buscarCategoria("Alimentação");
        TipoCategoria catTransporte = buscarCategoria("Transporte");
        TipoCategoria catSaude = buscarCategoria("Saúde");
        TipoCategoria catEducacao = buscarCategoria("Educação");
        TipoCategoria catLazer = buscarCategoria("Lazer");
        TipoCategoria catOutros = buscarCategoria("Outros");

        LocalDate hoje = LocalDate.now();
        int ano = hoje.getYear();
        int mes = hoje.getMonthValue();
        int maxDiaMes = hoje.lengthOfMonth();
        LocalDate mesAnt = hoje.minusMonths(1);
        int anoAnt = mesAnt.getYear();
        int mesAntNum = mesAnt.getMonthValue();

        ContaFinanceira cNubank = criarConta("Nubank", new BigDecimal("2480.50"), "#820AD1", demo,
                TipoConta.CONTA_CORRENTE, null, null, null, null, null);
        ContaFinanceira cNubankCard = criarConta("Cartão Nubank", new BigDecimal("940.80"), "#820AD1", demo,
                TipoConta.CARTAO_CREDITO, new BigDecimal("4500.00"), new BigDecimal("3559.20"), new BigDecimal("940.80"),
                BigDecimal.ZERO, hoje.withDayOfMonth(Math.min(12, maxDiaMes)));
        ContaFinanceira cInter = criarConta("Banco Inter (Reserva)", new BigDecimal("3900.00"), "#FF7A00", demo,
                TipoConta.CONTA_CORRENTE, null, null, null, null, null);

        Marcador mPix = criarMarcador("PIX", "#00BCD4", demo);
        Marcador mCredito = criarMarcador("CREDITO", "#7843CD", demo);
        Marcador mDebito = criarMarcador("DEBITO", "#1E293B", demo);

        List<Transacao> transacoes = new ArrayList<>();

        // Receitas do mês atual
        transacoes.add(criarTransacao("Salário Mensal", new BigDecimal("3850.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.RECEITA, LocalDateTime.of(ano, mes, Math.min(5, maxDiaMes), 8, 30), cNubank, mPix));
        transacoes.add(criarTransacao("Freelance Design UI", new BigDecimal("650.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.RECEITA, LocalDateTime.of(ano, mes, Math.min(10, maxDiaMes), 15, 0), cNubank, mPix));
        transacoes.add(criarTransacao("Rendimento CDI Reserva", new BigDecimal("34.20"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.RECEITA, LocalDateTime.of(ano, mes, Math.min(2, maxDiaMes), 7, 0), cInter, mPix));

        // Despesas do mês atual
        transacoes.add(criarTransacao("Aluguel Apartamento", new BigDecimal("1150.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(5, maxDiaMes), 10, 0), cNubank, mPix));
        transacoes.add(criarTransacao("Condomínio", new BigDecimal("275.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(6, maxDiaMes), 11, 0), cNubank, mDebito));
        transacoes.add(criarTransacao("Internet Fibra 500MB", new BigDecimal("124.70"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(7, maxDiaMes), 9, 30), cNubank, mDebito));
        transacoes.add(criarTransacao("Supermercado Atacadão", new BigDecimal("412.50"), catAlimentacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(4, maxDiaMes), 18, 20), cNubank, mDebito));
        transacoes.add(criarTransacao("iFood Pedidos da Semana", new BigDecimal("128.40"), catAlimentacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(8, maxDiaMes), 20, 45), cNubankCard, mCredito));
        transacoes.add(criarTransacao("Padaria & Café", new BigDecimal("41.40"), catAlimentacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(9, maxDiaMes), 8, 15), cNubank, mDebito));
        transacoes.add(criarTransacao("Gasolina + Uber", new BigDecimal("186.90"), catTransporte, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(6, maxDiaMes), 14, 10), cNubankCard, mCredito));
        transacoes.add(criarTransacao("Farmácia Pague Menos", new BigDecimal("64.50"), catSaude, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(7, maxDiaMes), 16, 30), cNubankCard, mCredito));
        transacoes.add(criarTransacao("Curso Arquitetura Spring", new BigDecimal("97.00"), catEducacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(3, maxDiaMes), 12, 0), cNubankCard, mCredito));
        transacoes.add(criarTransacao("Cinema + Lanche", new BigDecimal("88.00"), catLazer, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(9, maxDiaMes), 21, 0), cNubankCard, mCredito));
        transacoes.add(criarTransacao("Conta de Energia", new BigDecimal("138.90"), catOutros, EstadoTransacao.PENDENTE, TipoTransacao.DESPESA, LocalDateTime.of(ano, mes, Math.min(20, maxDiaMes), 10, 0), cNubank, mDebito));

        // Mês anterior (para comparativo)
        transacoes.add(criarTransacao("Salário Mensal", new BigDecimal("3850.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.RECEITA, LocalDateTime.of(anoAnt, mesAntNum, 5, 8, 30), cNubank, mPix));
        transacoes.add(criarTransacao("Aluguel Apartamento", new BigDecimal("1150.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(anoAnt, mesAntNum, 5, 10, 0), cNubank, mPix));
        transacoes.add(criarTransacao("Supermercado Mensal", new BigDecimal("490.00"), catAlimentacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(anoAnt, mesAntNum, 8, 17, 40), cNubank, mDebito));
        transacoes.add(criarTransacao("Fatura Cartão Nubank", new BigDecimal("810.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA, LocalDateTime.of(anoAnt, mesAntNum, 12, 13, 0), cNubank, mDebito));

        // Parcelamentos
        transacoes.addAll(criarCompraParcelada(
                "Notebook Dell Inspiron",
                new BigDecimal("450.00"),
                6,
                3,
                catEducacao,
                LocalDateTime.of(ano, mes, Math.min(12, maxDiaMes), 10, 0).minusMonths(2),
                cNubankCard,
                mCredito
        ));
        transacoes.addAll(criarCompraParcelada(
                "Fone Bluetooth ANC",
                new BigDecimal("120.00"),
                4,
                2,
                catLazer,
                LocalDateTime.of(ano, mes, Math.min(12, maxDiaMes), 11, 0).minusMonths(1),
                cNubankCard,
                mCredito
        ));

        transacaoRepository.saveAll(transacoes);

        // Assinaturas recorrentes
        List<AssinaturaRecorrente> assinaturas = List.of(
                criarAssinatura("Academia Smart Fit", new BigDecimal("119.90"), 10, catSaude, cNubankCard, mCredito, demo),
                criarAssinatura("Netflix Padrão", new BigDecimal("44.90"), 15, catLazer, cNubankCard, mCredito, demo),
                criarAssinatura("Spotify Duo", new BigDecimal("27.90"), 18, catLazer, cNubankCard, mCredito, demo),
                criarAssinatura("Amazon Prime + iCloud+", new BigDecimal("34.80"), 22, catOutros, cNubankCard, mCredito, demo)
        );
        assinaturaRepository.saveAll(assinaturas);

        // Metas
        List<Meta> metas = List.of(
                criarMeta("Reserva de Emergência", "6 meses de tranquilidade financeira", new BigDecimal("6000.00"), new BigDecimal("3900.00"), hoje.minusMonths(4), hoje.plusMonths(8), TipoMeta.POUPANCA, demo),
                criarMeta("Viagem de Férias", "Férias no fim do ano sem dívidas", new BigDecimal("3000.00"), new BigDecimal("1200.00"), hoje.minusMonths(2), hoje.plusMonths(6), TipoMeta.POUPANCA, demo),
                criarMeta("Quitar Fatura do Cartão", "Zerar compras parceladas no cartão", new BigDecimal("1000.00"), new BigDecimal("800.00"), hoje.minusMonths(1), hoje.plusMonths(2), TipoMeta.DIVIDA, demo)
        );
        metaRepository.saveAll(metas);

        // Conquistas/Medalhas desbloqueadas
        try {
            conquistaService.desbloquear(demo, "PRIMEIRA_META");
            conquistaService.desbloquear(demo, "PRIMEIRO_APORTE");
            conquistaService.desbloquear(demo, "POUPADOR_BRONZE");
            conquistaService.desbloquear(demo, "ORCAMENTO_BLINDADO");
        } catch (Exception ex) {
            log.warn("[DemoAccountService] Não foi possível desbloquear conquistas iniciais da demo: {}", ex.getMessage());
        }

        garantirFamiliaDemo(demo, catAlimentacao, catSaude, catLazer, catOutros, hoje, ano, mes, maxDiaMes);
    }

    private void garantirFamiliaDemo(
            Usuario demo,
            TipoCategoria catAlimentacao,
            TipoCategoria catSaude,
            TipoCategoria catLazer,
            TipoCategoria catOutros,
            LocalDate hoje,
            int ano,
            int mes,
            int maxDiaMes) {
        if (familiaRepository == null) {
            return;
        }
        try {
            Familia familia = demo.getFamilia();
            if (familia == null) {
                familia = new Familia();
                familia.setCodigoConvite("DEMO" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT));
            }
            familia.setNome(DEMO_FAMILIA_NOME);
            familia.setFotoFamilia(DEMO_FAMILIA_AVATAR_URL);
            familia.setCriador(demo);
            familia = familiaRepository.save(familia);

            demo.setFamilia(familia);
            demo.setAdminFamilia(true);
            demo.setFotoPerfil(DEMO_AVATAR_URL);
            usuarioRepository.save(demo);

            Usuario parceira = usuarioRepository.findByEmailIgnoreCase(DEMO_PARTNER_EMAIL).orElse(null);
            if (parceira == null) {
                parceira = new Usuario();
                parceira.setNome("Ana Demo");
                parceira.setEmail(DEMO_PARTNER_EMAIL);
                parceira.setUsername(usuarioRepository.existsByUsernameIgnoreCase("ana_demo")
                        ? "ana_demo_" + UUID.randomUUID().toString().substring(0, 4)
                        : "ana_demo");
                parceira.setSenha(passwordEncoder.encode(UUID.randomUUID().toString() + "DemoAna#2026"));
                parceira.setPapel(Papel.USUARIO);
                parceira.setAtivo(true);
                parceira.setEmailVerificado(true);
                parceira.setMoedaPadrao(Moeda.BRL);
            }
            parceira.setNome("Ana Demo");
            parceira.setFotoPerfil(DEMO_PARTNER_AVATAR_URL);
            parceira.setFamilia(familia);
            parceira.setAdminFamilia(false);
            parceira = usuarioRepository.save(parceira);

            limparDadosFinanceirosUsuario(parceira.getId());

            ContaFinanceira cConjunta = criarConta("Conta Conjunta C6", new BigDecimal("1820.00"), "#1E293B", parceira,
                    TipoConta.CONTA_CORRENTE, null, null, null, null, null);
            Marcador mPixAna = criarMarcador("PIX", "#00BCD4", parceira);
            Marcador mDebitoAna = criarMarcador("DEBITO", "#1E293B", parceira);

            List<Transacao> transacoesAna = List.of(
                    criarTransacao("Salário Ana", new BigDecimal("3200.00"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.RECEITA,
                            LocalDateTime.of(ano, mes, Math.min(5, maxDiaMes), 9, 0), cConjunta, mPixAna),
                    criarTransacao("Supermercado da Casa", new BigDecimal("385.00"), catAlimentacao, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA,
                            LocalDateTime.of(ano, mes, Math.min(6, maxDiaMes), 17, 30), cConjunta, mDebitoAna),
                    criarTransacao("Farmácia & Cuidados", new BigDecimal("142.50"), catSaude, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA,
                            LocalDateTime.of(ano, mes, Math.min(8, maxDiaMes), 11, 20), cConjunta, mDebitoAna),
                    criarTransacao("Conta de Água", new BigDecimal("96.40"), catOutros, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA,
                            LocalDateTime.of(ano, mes, Math.min(9, maxDiaMes), 10, 15), cConjunta, mPixAna),
                    criarTransacao("Jantar em Família", new BigDecimal("168.00"), catLazer, EstadoTransacao.REALIZADA, TipoTransacao.DESPESA,
                            LocalDateTime.of(ano, mes, Math.min(10, maxDiaMes), 20, 0), cConjunta, mDebitoAna)
            );
            transacaoRepository.saveAll(transacoesAna);
        } catch (Exception ex) {
            log.warn("[DemoAccountService] Não foi possível configurar família demo: {}", ex.getMessage());
        }
    }

    private String gerarUsernameDemoDisponivel() {
        if (!usuarioRepository.existsByUsernameIgnoreCase("demo")) {
            return "demo";
        }
        return "demo_npl_" + UUID.randomUUID().toString().substring(0, 6);
    }

    private TipoCategoria buscarCategoria(String nome) {
        return categoriaRepository.findByNome(nome)
                .orElseGet(() -> categoriaRepository.findAll().stream().findFirst().orElseThrow());
    }

    private ContaFinanceira criarConta(String nome, BigDecimal saldo, String cor, Usuario usuario,
                                       TipoConta tipo, BigDecimal limiteTotal, BigDecimal limiteDisponivel,
                                       BigDecimal faturaAtual, BigDecimal faturaPendente, LocalDate vencimento) {
        ContaFinanceira c = new ContaFinanceira();
        c.setNome(nome);
        c.setSaldo(saldo);
        c.setCor(cor);
        c.setMoeda(Moeda.BRL);
        c.setUsuario(usuario);
        c.setTipoConta(tipo != null ? tipo : TipoConta.CONTA_CORRENTE);
        c.setLimiteTotal(limiteTotal);
        c.setLimiteDisponivel(limiteDisponivel);
        c.setValorFaturaAberta(faturaAtual);
        c.setValorFaturaFechada(faturaPendente);
        c.setDataVencimentoFatura(vencimento);
        return contaRepository.save(c);
    }

    private Marcador criarMarcador(String nome, String cor, Usuario usuario) {
        Marcador m = new Marcador();
        m.setNome(nome);
        m.setCor(cor);
        m.setUsuario(usuario);
        return marcadorRepository.save(m);
    }

    private Transacao criarTransacao(String descricao, BigDecimal valor, TipoCategoria categoria,
                                     EstadoTransacao estado, TipoTransacao tipo, LocalDateTime dataHora,
                                     ContaFinanceira conta, Marcador marcador) {
        Transacao t = new Transacao();
        t.setDescricao(descricao);
        t.setValor(valor);
        t.setCategoria(categoria);
        t.setEstado(estado);
        t.setTipo(tipo);
        t.setDataHora(dataHora);
        t.setContaFinanceira(conta);
        t.setMarcador(marcador);
        return t;
    }

    private List<Transacao> criarCompraParcelada(
            String descricao,
            BigDecimal valorParcela,
            int totalParcelas,
            int parcelaAtual,
            TipoCategoria categoria,
            LocalDateTime dataPrimeiraParcela,
            ContaFinanceira conta,
            Marcador marcador) {
        List<Transacao> parcelas = new ArrayList<>();
        String grupoId = UUID.randomUUID().toString();
        BigDecimal valorTotal = valorParcela.multiply(BigDecimal.valueOf(totalParcelas));

        for (int i = 1; i <= totalParcelas; i++) {
            Transacao p = new Transacao();
            p.setDescricao(descricao);
            p.setValor(valorParcela);
            p.setCategoria(categoria);
            p.setTipo(TipoTransacao.DESPESA);
            p.setContaFinanceira(conta);
            p.setMarcador(marcador);
            p.setGrupoParcelamento(grupoId);
            p.setNumeroParcela(i);
            p.setTotalParcelas(totalParcelas);
            p.setValorTotalCompra(valorTotal);
            p.setDataHora(dataPrimeiraParcela.plusMonths(i - 1));
            p.setEstado(i <= parcelaAtual ? EstadoTransacao.REALIZADA : EstadoTransacao.PENDENTE);
            parcelas.add(p);
        }
        return parcelas;
    }

    private AssinaturaRecorrente criarAssinatura(String descricao, BigDecimal valor, int diaCobranca,
                                                 TipoCategoria categoria, ContaFinanceira conta,
                                                 Marcador marcador, Usuario usuario) {
        LocalDate hoje = LocalDate.now();
        int diaAjustado = Math.min(diaCobranca, hoje.lengthOfMonth());
        LocalDate proxima = hoje.withDayOfMonth(diaAjustado);
        if (!proxima.isAfter(hoje)) {
            proxima = proxima.plusMonths(1);
        }
        AssinaturaRecorrente a = new AssinaturaRecorrente();
        a.setDescricao(descricao);
        a.setValor(valor);
        a.setTipo(TipoTransacao.DESPESA);
        a.setFrequencia(FrequenciaRecorrencia.MENSAL);
        a.setStatus(StatusRecorrencia.ATIVA);
        a.setEstadoGeracao(EstadoTransacao.PENDENTE);
        a.setDiaCobranca(diaCobranca);
        a.setProximaCobranca(proxima);
        a.setUltimaCobranca(proxima.minusMonths(1));
        a.setUsuario(usuario);
        a.setContaFinanceira(conta);
        a.setCategoria(categoria);
        a.setMarcador(marcador);
        return a;
    }

    private Meta criarMeta(String nome, String descricao, BigDecimal valor, BigDecimal valorAtual,
                           LocalDate dataInicio, LocalDate dataLimite, TipoMeta tipoMeta, Usuario usuario) {
        Meta m = new Meta();
        m.setNome(nome);
        m.setDescricao(descricao);
        m.setValor(valor);
        m.setValorAtual(valorAtual);
        m.setDataInicio(dataInicio);
        m.setDataLimite(dataLimite);
        m.setTipoMeta(tipoMeta);
        m.setUsuario(usuario);
        m.setStatus(StatusMeta.EM_ANDAMENTO);
        return m;
    }

    private String normalizarPergunta(String texto) {
        if (texto == null) {
            return "";
        }
        String semAcento = Normalizer.normalize(texto, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return semAcento.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }
}

