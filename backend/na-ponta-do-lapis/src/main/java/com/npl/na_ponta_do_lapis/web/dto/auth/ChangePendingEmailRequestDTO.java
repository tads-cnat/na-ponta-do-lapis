package com.npl.na_ponta_do_lapis.web.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePendingEmailRequestDTO(
        @NotBlank(message = "Informe o e-mail atual do cadastro.")
        @Email(message = "E-mail atual inválido.")
        String emailAtual,

        @NotBlank(message = "Informe a senha usada no cadastro.")
        String senha,

        @NotBlank(message = "Informe o novo e-mail.")
        @Email(message = "Novo e-mail inválido.")
        @Size(max = 254, message = "O e-mail deve ter no máximo 254 caracteres.")
        String novoEmail
) {
}

