package com.npl.na_ponta_do_lapis.web.controller;

import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.entity.enums.StatusConvite;
import com.npl.na_ponta_do_lapis.service.ConviteService;
import com.npl.na_ponta_do_lapis.service.UsuarioService;
import com.npl.na_ponta_do_lapis.service.auth.DemoAccountService;
import com.npl.na_ponta_do_lapis.web.dto.ConviteDTO;
import com.npl.na_ponta_do_lapis.web.dto.ConviteResponseDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;

import static org.springframework.http.HttpStatus.BAD_REQUEST;

@RestController
@RequestMapping("/convites")
@Tag(name = "Convite", description = "Gerenciamento de Convites para Famílias")
public class ConviteController {

    private final ConviteService conviteService;
    private final UsuarioService usuarioService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private DemoAccountService demoAccountService;

    public ConviteController(ConviteService conviteService, UsuarioService usuarioService) {
        this.conviteService = conviteService;
        this.usuarioService = usuarioService;
    }

    private void bloquearSeDemo(Usuario usuario) {
        if (demoAccountService != null && demoAccountService.isDemoUser(usuario)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Convites de família não estão disponíveis na conta demonstração.");
        }
    }

    @Operation(summary = "Listar convites pendentes para o usuário autenticado")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/me")
    public ResponseEntity<List<ConviteResponseDTO>> listarPendentes(
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario usuarioAutenticado = usuarioService.buscarUsuarioAutenticado(principal, username);
        return ResponseEntity.ok(conviteService.listarPendentes(usuarioAutenticado));
    }

    @Operation(summary = "Listar convites pendentes enviados por uma família")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/familia/{familiaId}")
    public ResponseEntity<List<ConviteResponseDTO>> listarPendentesDaFamilia(
            @PathVariable Long familiaId,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario usuarioAutenticado = usuarioService.buscarUsuarioAutenticado(principal, username);
        return ResponseEntity.ok(conviteService.listarPendentesDaFamilia(familiaId, usuarioAutenticado));
    }

    @Operation(summary = "Cancelar convite pendente da família (admin da família)")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @DeleteMapping("/{conviteId}")
    public ResponseEntity<Void> cancelarConvite(
            @PathVariable Long conviteId,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario usuarioAutenticado = usuarioService.buscarUsuarioAutenticado(principal, username);
        bloquearSeDemo(usuarioAutenticado);
        conviteService.cancelarConvite(conviteId, usuarioAutenticado);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Buscar convite por ID")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @GetMapping("/{conviteId}")
    public ResponseEntity<ConviteResponseDTO> buscarPorId(
            @PathVariable Long conviteId,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario usuarioAutenticado = usuarioService.buscarUsuarioAutenticado(principal, username);
        return ResponseEntity.ok(conviteService.buscarPorId(conviteId, usuarioAutenticado));
    }

    @Operation(summary = "Enviar convite para usuário")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @PostMapping
    public ResponseEntity<ConviteResponseDTO> enviarConvite(
            @RequestBody ConviteDTO conviteDTO,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario solicitante = usuarioService.buscarUsuarioAutenticado(principal, username);
        bloquearSeDemo(solicitante);
        return ResponseEntity.status(HttpStatus.CREATED).body(conviteService.enviarConvite(conviteDTO, solicitante));
    }

    @Operation(summary = "Atualizar status do convite")
    @PreAuthorize("hasRole('USUARIO') OR hasRole('ADMIN_SITE')")
    @PatchMapping("/{conviteId}")
    public ResponseEntity<ConviteResponseDTO> atualizarStatusConvite(
            @PathVariable Long conviteId,
            @RequestParam StatusConvite status,
            Principal principal,
            @RequestParam(required = false) String username
    ) {
        Usuario usuarioAutenticado = usuarioService.buscarUsuarioAutenticado(principal, username);
        bloquearSeDemo(usuarioAutenticado);

        if (status == StatusConvite.ACEITO) {
            return ResponseEntity.ok(conviteService.aceitarConvite(conviteId, usuarioAutenticado));
        }

        if (status == StatusConvite.RECUSADO) {
            return ResponseEntity.ok(conviteService.recusarConvite(conviteId, usuarioAutenticado));
        }

        throw new ResponseStatusException(BAD_REQUEST, "Status inválido para atualização do convite");
    }
}
