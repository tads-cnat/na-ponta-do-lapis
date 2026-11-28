package com.npl.na_ponta_do_lapis.service.openfinance;

import com.npl.na_ponta_do_lapis.entity.TipoCategoria;
import com.npl.na_ponta_do_lapis.repository.TipoCategoriaRepository;
import org.springframework.stereotype.Component;

@Component
public class PluggyCategoriaMapper {

    private final TipoCategoriaRepository categoriaRepository;

    public PluggyCategoriaMapper(TipoCategoriaRepository categoriaRepository) {
        this.categoriaRepository = categoriaRepository;
    }

    public TipoCategoria mapearCategoria(String categoriaPluggy, String descricao) {
        String textoAnalise = (categoriaPluggy != null ? categoriaPluggy + " " : "") + (descricao != null ? descricao : "");
        String textoLower = textoAnalise.toLowerCase();

        String nomeCategoriaDestino = classificar(textoLower);
        return obterOuBuscarCategoria(nomeCategoriaDestino);
    }

    private String classificar(String texto) {
        if (texto.contains("salary") || texto.contains("salario") || texto.contains("salário")
                || texto.contains("folha") || texto.contains("pagamento salarial") || texto.contains("pro-labore")) {
            return "Salário";
        }

        if (texto.contains("investment") || texto.contains("investimento") || texto.contains("tesouro")
                || texto.contains("cdb") || texto.contains("corretora") || texto.contains("rendimento")
                || texto.contains("dividendo") || texto.contains("poupanca") || texto.contains("poupança")) {
            return "Investimentos";
        }

        if (texto.contains("rent") || texto.contains("aluguel") || texto.contains("condominio")
                || texto.contains("condomínio") || texto.contains("housing") || texto.contains("imobiliaria")) {
            return "Moradia";
        }

        if (texto.contains("utilities") || texto.contains("energia") || texto.contains("eletric")
                || texto.contains("agua") || texto.contains("água") || texto.contains("internet")
                || texto.contains("telecom") || texto.contains("vivo") || texto.contains("claro")
                || texto.contains("tim ") || texto.contains("gas ") || texto.contains("gás")) {
            return "Contas e Serviços";
        }

        if (texto.contains("subscription") || texto.contains("assinatura") || texto.contains("netflix")
                || texto.contains("spotify") || texto.contains("disney") || texto.contains("amazon prime")
                || texto.contains("youtube") || texto.contains("icloud") || texto.contains("chatgpt")
                || texto.contains("openai") || texto.contains("globoplay") || texto.contains("hbo")) {
            return "Assinaturas";
        }

        if (texto.contains("food") || texto.contains("restaurant") || texto.contains("supermarket")
                || (texto.contains("mercado") && !texto.contains("mercadolivre") && !texto.contains("mercado livre"))
                || texto.contains("lanche") || texto.contains("refeicao")
                || texto.contains("padaria") || texto.contains("alimenta") || texto.contains("ifood")
                || texto.contains("acougue") || texto.contains("feira")) {
            return "Alimentação";
        }

        if (texto.contains("transport") || texto.contains("gas station") || texto.contains("fuel")
                || texto.contains("combustivel") || texto.contains("posto") || texto.contains("uber")
                || texto.contains("99app") || texto.contains("onibus") || texto.contains("metro")
                || texto.contains("pedagio") || texto.contains("estacionamento")) {
            return "Transporte";
        }

        if (texto.contains("health") || texto.contains("pharmacy") || texto.contains("farmacia")
                || texto.contains("hospital") || texto.contains("medic") || texto.contains("clinica")
                || texto.contains("drogaria") || texto.contains("saude") || texto.contains("dentista")
                || texto.contains("consulta")) {
            return "Saúde";
        }

        if (texto.contains("education") || texto.contains("school") || texto.contains("university")
                || texto.contains("faculdade") || texto.contains("curso") || texto.contains("livro")
                || texto.contains("educacao") || texto.contains("escola") || texto.contains("udemy")
                || texto.contains("alura")) {
            return "Educação";
        }

        if (texto.contains("pet") || texto.contains("veterinari") || texto.contains("racao")
                || texto.contains("ração") || texto.contains("cobasi") || texto.contains("petz")) {
            return "Pets";
        }

        if (texto.contains("beauty") || texto.contains("barbearia") || texto.contains("salao")
                || texto.contains("salão") || texto.contains("cosmetic") || texto.contains("academia")
                || texto.contains("gympass") || texto.contains("wellhub") || texto.contains("smartfit")) {
            return "Cuidados Pessoais";
        }

        if (texto.contains("tax") || texto.contains("imposto") || texto.contains("iptu")
                || texto.contains("ipva") || texto.contains("iof") || texto.contains("tarifa")
                || texto.contains("anuidade") || texto.contains("juros")) {
            return "Impostos e Taxas";
        }

        if (texto.contains("shopping") || texto.contains("clothing") || texto.contains("amazon")
                || texto.contains("mercadolivre") || texto.contains("mercado livre") || texto.contains("shopee")
                || texto.contains("magalu") || texto.contains("renner") || texto.contains("roupa")) {
            return "Compras";
        }

        if (texto.contains("entertainment") || texto.contains("recreation") || texto.contains("cinema")
                || texto.contains("jogos") || texto.contains("lazer") || texto.contains("steam")
                || texto.contains("show") || texto.contains("teatro") || texto.contains("viagem")
                || texto.contains("hotel")) {
            return "Lazer";
        }

        return "Outros";
    }

    private TipoCategoria obterOuBuscarCategoria(String nome) {
        return categoriaRepository.findByNome(nome)
                .or(() -> categoriaRepository.findByNome("Outros"))
                .or(() -> categoriaRepository.findAll().stream().findFirst())
                .orElseThrow(() -> new IllegalStateException("Nenhuma categoria encontrada no banco de dados"));
    }
}
