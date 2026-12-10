package com.npl.na_ponta_do_lapis.web.controller;

import com.npl.na_ponta_do_lapis.entity.Usuario;
import com.npl.na_ponta_do_lapis.service.UsuarioService;
import com.npl.na_ponta_do_lapis.service.auth.DemoAccountService;
import com.npl.na_ponta_do_lapis.service.cloudinary.CloudinaryService;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioDTO;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioResponseDTO;
import com.npl.na_ponta_do_lapis.web.dto.UsuarioUpdateDTO;
import com.npl.na_ponta_do_lapis.web.exception.NotFoundException;
import com.npl.na_ponta_do_lapis.security.jwt.JwtUtil;
import java.util.Date;
import java.util.List;
import java.util.Map;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/usuario")
@Tag(name = "Usuarios", description = "Gerenciamento de Usuarios")
public class UsuarioController {

    private UsuarioService usuarioService;
    private JwtUtil jwtUtil;
    private PasswordEncoder passwordEncoder;

    private CloudinaryService cloudinaryService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private DemoAccountService demoAccountService;

    public UsuarioController(UsuarioService usuarioService, JwtUtil jwtUtil, PasswordEncoder passwordEncoder, CloudinaryService cloudinaryService){
        this.usuarioService = usuarioService;
        this.jwtUtil = jwtUtil;
        this.passwordEncoder = passwordEncoder;
        this.cloudinaryService = cloudinaryService;
    }

    @Operation(summary = "Listar Usuários")
    @GetMapping
    @PreAuthorize("hasRole('ADMIN_SITE')")
    public ResponseEntity<List<UsuarioResponseDTO>> listUsuarios(){
        List<Usuario> usuario = usuarioService.listarUsuarios();
        List<UsuarioResponseDTO> response = usuario.stream()
                .map(u -> new UsuarioResponseDTO(u))
                .toList();
        return ResponseEntity.status(HttpStatus.OK).body(response);
    }

    @Operation(summary = "Usuário logado")
    @GetMapping("/me")
    @PreAuthorize("hasRole('ADMIN_SITE') OR hasRole('USUARIO')")
    public ResponseEntity<UsuarioResponseDTO> me(){
        return ResponseEntity.ok(new UsuarioResponseDTO(usuarioService.buscarUsuarioLogado()));
    }

    @Operation(summary = "Alterar foto de perfil do usuário logado")
    @PutMapping(value = "/me/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN_SITE') OR hasRole('USUARIO')")
    public ResponseEntity<?> alterarFotoPerfil(@RequestParam("foto") MultipartFile foto) throws java.io.IOException {
        Usuario logado = usuarioService.buscarUsuarioLogado();
        if (demoAccountService != null && demoAccountService.isDemoUser(logado)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Na conta demonstração não é possível alterar a foto de perfil."));
        }
        String fotoPerfilUrl = cloudinaryService.uploadFile(foto);
        Usuario atualizado = usuarioService.atualizarFotoPerfil(fotoPerfilUrl);
        return ResponseEntity.ok(new UsuarioResponseDTO(atualizado));
    }

    @PreAuthorize("hasRole('ADMIN_SITE') or (hasRole('USUARIO') and #id == authentication.principal.id)")
    @Operation(summary = "Buscar por ID")
    @GetMapping("/id/{id}")
    public ResponseEntity<UsuarioResponseDTO> buscarPorId(@PathVariable Long id){
        Usuario usuario = usuarioService.buscarUsuarioPorId(id);
        UsuarioResponseDTO usuarioResponseDTO = new UsuarioResponseDTO(usuario);
        return ResponseEntity.status(HttpStatus.OK).body(usuarioResponseDTO);
    }

    @PreAuthorize("hasRole('ADMIN_SITE') or hasRole('USUARIO')")
    @Operation(summary = "Buscar por Username")
    @GetMapping("/username/{username}")
    public ResponseEntity<?> buscarPorUsername(@PathVariable String username) {
        Usuario logado = usuarioService.buscarUsuarioLogado();
        if (demoAccountService != null && demoAccountService.isDemoUser(logado)
                && (username == null || !username.trim().equalsIgnoreCase(logado.getUsername()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Busca de outros usuários não está disponível na conta demonstração."));
        }
        Usuario usuario = usuarioService.buscarUsuarioPorUsername(username);
        if (usuario == null) {
            throw new NotFoundException("Usuário não encontrado.");
        }
        UsuarioResponseDTO usuarioResponseDTO = new UsuarioResponseDTO(usuario);
        return ResponseEntity.status(HttpStatus.OK).body(usuarioResponseDTO);
    }

    @PreAuthorize("hasRole('ADMIN_SITE')")
    @Operation(summary = "Cadastrar Usuário")
    @PostMapping()
    public ResponseEntity<UsuarioResponseDTO> criarUsuario(@RequestBody @Valid UsuarioDTO usuarioDTO){
        Usuario usuarioNovo = usuarioDTO.toEntity();
        usuarioNovo.setSenha(passwordEncoder.encode(usuarioDTO.senha()));
        Usuario salvo = usuarioService.cadastrarUsuario(usuarioNovo);

        UsuarioResponseDTO response = new UsuarioResponseDTO(salvo);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @Operation(summary = "Atualizar Usuário Logado (Passe apenas os campos que for atualizar)")
    @PreAuthorize("hasRole('ADMIN_SITE') OR hasRole('USUARIO')")
    @PatchMapping("/me")
    public ResponseEntity<?> atualizarUsuarioLogado(@RequestBody @Valid UsuarioUpdateDTO usuarioDTO) {
        Usuario logado = usuarioService.buscarUsuarioLogado();
        if (demoAccountService != null && demoAccountService.isDemoUser(logado)) {
            boolean alteraDadosBloqueados = (usuarioDTO.email() != null && !usuarioDTO.email().trim().isEmpty())
                    || (usuarioDTO.username() != null && !usuarioDTO.username().trim().isEmpty())
                    || (usuarioDTO.senha() != null && !usuarioDTO.senha().trim().isEmpty())
                    || (usuarioDTO.nome() != null && !usuarioDTO.nome().trim().isEmpty());
            if (alteraDadosBloqueados) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Na conta demonstração não é possível alterar dados pessoais, e-mail, usuário ou senha."));
            }
            if (Boolean.TRUE.equals(usuarioDTO.onboardingConcluido())) {
                return ResponseEntity.ok(new UsuarioResponseDTO(logado));
            }
        }
        Usuario usuarioAtualizado = usuarioService.atualizarUsuarioLogado(usuarioDTO);

        String emailSolicitado = usuarioDTO.email() != null ? usuarioDTO.email().trim() : "";
        boolean emailConfirmacaoPendente = !emailSolicitado.isEmpty()
                && usuarioAtualizado.getEmailPendente() != null
                && usuarioAtualizado.getEmailPendente().equalsIgnoreCase(emailSolicitado);
        boolean usernameAlterado = usuarioDTO.username() != null && !usuarioDTO.username().trim().isEmpty();
        boolean senhaAlterada = usuarioDTO.senha() != null && !usuarioDTO.senha().trim().isEmpty();

        if (usernameAlterado || senhaAlterada) {
            String novoToken = jwtUtil.generateToken(
                usuarioAtualizado,
                new Date(),
                usuarioAtualizado.getEmail()
            );
            return ResponseEntity.status(HttpStatus.OK).body(Map.of(
                "usuario", new UsuarioResponseDTO(usuarioAtualizado),
                "token", novoToken,
                "emailConfirmacaoPendente", emailConfirmacaoPendente
            ));
        }

        if (emailConfirmacaoPendente) {
            return ResponseEntity.status(HttpStatus.OK).body(Map.of(
                "usuario", new UsuarioResponseDTO(usuarioAtualizado),
                "emailConfirmacaoPendente", true
            ));
        }

        return ResponseEntity.status(HttpStatus.OK).body(new UsuarioResponseDTO(usuarioAtualizado));
    }

    @Operation(summary = "Cancelar alteração de e-mail pendente de confirmação")
    @PreAuthorize("hasRole('ADMIN_SITE') OR hasRole('USUARIO')")
    @DeleteMapping("/me/email-pendente")
    public ResponseEntity<UsuarioResponseDTO> cancelarEmailPendente() {
        return ResponseEntity.ok(new UsuarioResponseDTO(usuarioService.cancelarEmailPendente()));
    }

    @Operation(summary = "Excluir definitivamente a conta do usuário autenticado (LGPD)")
    @PreAuthorize("hasRole('ADMIN_SITE') OR hasRole('USUARIO')")
    @DeleteMapping("/me")
    public ResponseEntity<?> excluirMinhaConta() {
        Usuario logado = usuarioService.buscarUsuarioLogado();
        if (demoAccountService != null && demoAccountService.isDemoUser(logado)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "A conta demonstração não pode ser excluída."));
        }
        usuarioService.excluirContaLogada();
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }

    @PreAuthorize("hasRole('ADMIN_SITE')")
    @Operation(summary = "Deletar Usuário")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluirUsuario(@PathVariable Long id){
        usuarioService.excluirUsuario(id);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }


}
