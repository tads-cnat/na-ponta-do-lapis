package com.npl.na_ponta_do_lapis.service;

import com.npl.na_ponta_do_lapis.config.CacheConfig;
import com.npl.na_ponta_do_lapis.entity.TipoCategoria;
import com.npl.na_ponta_do_lapis.repository.TipoCategoriaRepository;
import com.npl.na_ponta_do_lapis.web.dto.CategoriaDTO;
import com.npl.na_ponta_do_lapis.web.exception.TipoCategoriaIdNaoExisteException;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.text.Collator;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
public class TipoCategoraService {

    private static final Logger log = LoggerFactory.getLogger(TipoCategoraService.class);

    private TipoCategoriaRepository tipoCategoriaRepository;
    private UsuarioService usuarioService;

    public TipoCategoraService(TipoCategoriaRepository tipoCategoriaRepository, UsuarioService usuarioService) {
        this.tipoCategoriaRepository = tipoCategoriaRepository;
        this.usuarioService = usuarioService;
    }

    @Cacheable(cacheNames = CacheConfig.CACHE_CATEGORIAS, key = "'all_sorted'")
    @Transactional(readOnly = true)
    public List<CategoriaDTO> listarCategorias() {
        log.debug("Listando categorias");
        Collator collator = Collator.getInstance(Locale.forLanguageTag("pt-BR"));
        collator.setStrength(Collator.PRIMARY);
        List<CategoriaDTO> categorias = tipoCategoriaRepository.findAll().stream()
                .map(tipoCategoria -> new CategoriaDTO(tipoCategoria.getId(), tipoCategoria.getNome()))
                .sorted(Comparator.comparing(CategoriaDTO::nome, Comparator.nullsLast(collator)))
                .toList();
        log.debug("Total de categorias encontradas: {}", categorias.size());
        return categorias;
    }

    @Transactional(readOnly = true)
    public TipoCategoria buscarPorId(Long id){
        log.debug("Buscando categoria por ID: {}", id);
        return tipoCategoriaRepository.findById(id).orElseThrow(
                () -> new TipoCategoriaIdNaoExisteException("Categoria de ID:" + id+" não encontrado!")
        );
    }

    @Transactional(readOnly = true)
    public TipoCategoria buscarPorNome(String nome){
        log.debug("Buscando categoria por nome: {}", nome);
        return tipoCategoriaRepository.findByNome(nome).orElseThrow(
                () -> new TipoCategoriaIdNaoExisteException("Categoria de Nome:" + nome+" não encontrado!")
        );
    }

    /**
     * Busca tolerante a acentos, maiúsculas/minúsculas e espaços.
     * Se não encontrar, tenta "Outros"; se ainda não existir, falha.
     */
    @Transactional(readOnly = true)
    public TipoCategoria buscarPorNomeFlexivel(String nome) {
        return resolverNoMapa(carregarMapaFlexivel(), nome);
    }

    @Transactional(readOnly = true)
    public java.util.Map<String, TipoCategoria> carregarMapaFlexivel() {
        java.util.Map<String, TipoCategoria> mapa = new java.util.HashMap<>();
        for (TipoCategoria categoria : tipoCategoriaRepository.findAll()) {
            mapa.putIfAbsent(normalizar(categoria.getNome()), categoria);
        }
        return mapa;
    }

    public TipoCategoria resolverNoMapa(java.util.Map<String, TipoCategoria> mapa, String nome) {
        String alvo = normalizar(nome);
        TipoCategoria encontrada = mapa.get(alvo);
        if (encontrada != null) {
            return encontrada;
        }
        encontrada = mapa.get("outros");
        if (encontrada != null) {
            return encontrada;
        }
        encontrada = mapa.get("outras");
        if (encontrada != null) {
            return encontrada;
        }
        throw new TipoCategoriaIdNaoExisteException("Categoria de Nome:" + nome + " não encontrado!");
    }

    private String normalizar(String texto) {
        if (texto == null) {
            return "";
        }
        String semAcento = java.text.Normalizer.normalize(texto, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "");
        return semAcento.toLowerCase(java.util.Locale.ROOT).trim().replaceAll("\\s+", " ");
    }

    @CacheEvict(cacheNames = CacheConfig.CACHE_CATEGORIAS, allEntries = true)
    @Transactional
    public TipoCategoria criarCategoria(TipoCategoria categoria){
        log.debug("Criando categoria: {}", categoria.getNome());
        return tipoCategoriaRepository.save(categoria);
    }

    @CacheEvict(cacheNames = CacheConfig.CACHE_CATEGORIAS, allEntries = true)
    @Transactional
    public void deletarCategoria(Long id){
        log.debug("Deletando categoria de ID: {}", id);
        if (!tipoCategoriaRepository.existsById(id)){
            throw new TipoCategoriaIdNaoExisteException("Categoria de ID: " + id+ " não existe!");
        }
        tipoCategoriaRepository.deleteById(id);
    }
}
