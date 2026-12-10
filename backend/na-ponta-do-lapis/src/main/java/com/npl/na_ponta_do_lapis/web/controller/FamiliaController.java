package com.npl.na_ponta_do_lapis.web.controller;


import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.ContaFinanceira;
import com.npl.na_ponta_do_lapis.service.FamiliaService;
import com.npl.na_ponta_do_lapis.service.UsuarioService;
import com.npl.na_ponta_do_lapis.service.auth.DemoAccountService;
import com.npl.na_ponta_do_lapis.web.dto.FamiliaDTO;
import com.npl.na_ponta_do_lapis.web.dto.TransacaoFamiliaDTO;
import com.npl.na_ponta_do_lapis.web.dto.FamiliaResponseDTO;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioResponseDTO;
import com.npl.na_ponta_do_lapis.web.dto.ContaFinanceiraFamiliaDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;

@RestController
@RequestMapping("/familias")
@Tag(name = "Família", description = "Gerenciamento de Famílias")
public class FamiliaController {

    private FamiliaService familiaService;
    private UsuarioService usuarioService;

    @Autowired(required = false)
    private DemoAccountService demoAccountService;

    @Autowired
    public FamiliaController(FamiliaService familiaS, UsuarioService usuarioService) {
        this.familiaService = familiaS;
        this.usuarioService = usuarioService;
    }

    private boolean ehContaDemoLogada() {
        return demoAccountService != null && demoAccountService.isDemoUser(usuarioService.buscarUsuarioLogado());
    }

    private void bloquearSeDemo(String mensagem) {
        if (ehContaDemoLogada()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, mensagem);
        }
    }

    @Operation(summary = "Sugerir até 5 usuários disponíveis por username, e-mail ou nome para convite")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/sugestoes-usuarios")
    public ResponseEntity<List<FamiliaService.SugestaoUsuarioConviteDTO>> sugerirUsuariosParaConvite(
            @RequestParam(name = "q", defaultValue = "") String q
    ) {
        if (ehContaDemoLogada()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(familiaService.buscarSugestoesUsuariosParaConvite(q));
    }

    @Operation(summary = "Sair da família atual")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @PostMapping("/{familiaId}/sair")
    public ResponseEntity<Void> sairDaFamilia(@PathVariable Long familiaId) {
        bloquearSeDemo("Gerenciamento de família não está disponível na conta demonstração.");
        familiaService.sairDaFamilia(familiaId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Listar Famílias")
    @PreAuthorize("hasRole('ADMIN_SITE')")
    @GetMapping
    public ResponseEntity<List<FamiliaResponseDTO>> listarFamilias() {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.listarFamilias());
    }

    @Operation(summary = "Lista de Transações da Família")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{familiaId}/transacoes")
    public ResponseEntity<List<TransacaoFamiliaDTO>> listarTransacoesDaFamilia(@PathVariable Long familiaId) {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.listarTransacoesDaFamilia(familiaId));
    }

    @Operation(summary = "Lista de Contas da Família")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{familiaId}/contas")
    public ResponseEntity<List<ContaFinanceiraFamiliaDTO>> listarContasDaFamilia(@PathVariable Long familiaId) {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.listarContasDaFamilia(familiaId));
    }

    @Operation(summary = "Lista de Transações da Família por Descrição")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{familiaId}/transacoes/descricao")
    public ResponseEntity<List<TransacaoFamiliaDTO>> listarTransacoesDaFamiliaPorDescricao(@PathVariable Long familiaId, @RequestParam String descricao) {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.listarTransacoesDaFamiliaPorDescricao(familiaId, descricao));
    }

    @Operation(summary = "Buscar por Id")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{familiaId}")
    public ResponseEntity<FamiliaResponseDTO> buscarPorId(@PathVariable Long familiaId) {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.buscarFamiliaPorID(familiaId));
    }

    @Operation(summary = "Cadastrar Família")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @PostMapping
    public ResponseEntity<FamiliaResponseDTO> cadastrarFamilia(@RequestBody FamiliaDTO familiaDTO) {
        bloquearSeDemo("Na conta demonstração não é possível criar ou alterar famílias.");
        return ResponseEntity.status(HttpStatus.CREATED).body(familiaService.criarFamilia(familiaDTO));
    }

    @Operation(summary = "Excluir Família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @DeleteMapping("/{familiaId}")
    public ResponseEntity<Void> excluirFamilia(@PathVariable Long familiaId) {
        bloquearSeDemo("Na conta demonstração não é possível excluir famílias.");
        familiaService.excluirFamilia(familiaId);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    @Operation(summary = "Editar parte da Família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @PatchMapping("/{familiaId}")
    public ResponseEntity<FamiliaResponseDTO> editarParteFamilia(@PathVariable Long familiaId,
                                                             @RequestParam(required = false) String nome,
                                                             @RequestParam(required = false) String foto) {
        bloquearSeDemo("Na conta demonstração não é possível editar famílias.");
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.editarFamilia(familiaId, new FamiliaDTO(nome, foto)));
    }

    @Operation(summary = "Editar tudo da Família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @PutMapping("/{familiaId}")
    public ResponseEntity<FamiliaResponseDTO> editarTudoFamilia(@PathVariable Long familiaId, @RequestBody FamiliaDTO familiaDTO) {
        bloquearSeDemo("Na conta demonstração não é possível editar famílias.");
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.editarFamilia(familiaId, familiaDTO));
    }

    @Operation(summary = "Listar membros da família")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{familiaId}/membros")
    public ResponseEntity<List<UsuarioResponseDTO>> listarMembrosDaFamilia(@PathVariable Long familiaId) {
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.listarMembrosDaFamilia(familiaId));
    }

    @Operation(summary = "Adicionar usuário na família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @PostMapping("/{familiaId}/membros")
    public ResponseEntity<FamiliaResponseDTO> adicionarUsuarioNaFamilia(@PathVariable Long familiaId, @RequestParam String username) {
        bloquearSeDemo("Gerenciamento de membros da família não está disponível na conta demonstração.");
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.adicionarUsuarioNaFamilia(username, familiaId));
    }

    @Operation(summary = "Remover usuário da família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @DeleteMapping("/{familiaId}/membros")
    public ResponseEntity<FamiliaResponseDTO> removerUsuarioDaFamilia(@PathVariable Long familiaId, @RequestParam String username) {
        bloquearSeDemo("Gerenciamento de membros da família não está disponível na conta demonstração.");
        return ResponseEntity.status(HttpStatus.OK).body(familiaService.removerUsuarioNaFamilia(username, familiaId));
    }

    @Operation(summary = "Promover membro a administrador da família")
    @PreAuthorize("authentication.principal.adminFamilia or hasRole('ADMIN_SITE')")
    @PatchMapping("/{familiaId}/membros/{userId}")
    public ResponseEntity<UsuarioResponseDTO> promoverAdministrador(
            @PathVariable Long familiaId,
            @PathVariable Long userId,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        bloquearSeDemo("Gerenciamento de membros da família não está disponível na conta demonstração.");
        Usuario solicitante = usuarioService.buscarUsuarioAutenticado(principal, username);

        if (solicitante.getFamilia() == null || !familiaId.equals(solicitante.getFamilia().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "familiaId da rota não corresponde à família do solicitante");
        }

        return ResponseEntity.status(HttpStatus.OK).body(familiaService.promoverParaAdminFamilia(userId, solicitante.getId()));
    }
}
