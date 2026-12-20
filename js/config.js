/* O que muda sem mexer no resto do código. */
window.CONFIG = {
  // o que aparece no card e no texto de compartilhar. Quando tiver domínio próprio, troca pelo domínio (sem https).
  SITE: "ano.ringue.app",
  // id do site no Umami Cloud (conta grátis) pra contar o funil. Vazio = não conta nada.
  UMAMI_ID: "681f8b6a-3926-415e-a51c-c3346b42ce1b",
  // link do checkout da plataforma de pagamento (Kiwify, Hotmart...). Vazio = botão "em breve".
  CHECKOUT_URL: "https://pay.hotmart.com/V108989057X",
  PRECO: "R$ 19,90",
  // preço de lançamento: até PRECO_ATE (ano-mês-dia) vale o PRECO; depois o site passa a mostrar o PRECO_DEPOIS sozinho.
  // Trocar também o preço na Hotmart no dia seguinte ao PRECO_ATE. Vazio = sem prazo.
  PRECO_ATE: "2026-12-31",
  PRECO_DEPOIS: "R$ 29,90",
  // e-mail de suporte do projeto (aparece na página de privacidade). Vazio = só o direct do Instagram.
  CONTATO_EMAIL: "",
  // o @ do Instagram (sem o @). Trocou o @ no Instagram? Troca aqui e no rodapé tudo acompanha.
  INSTAGRAM: "cade.fatura",
  // SHA-256 dos códigos de acesso que a plataforma entrega depois do pagamento (o código em si não fica aqui).
  // o 2º é o da volta automática do pagamento (página de obrigado da Hotmart → ?liberar=...)
  CODIGOS: ["28f6f1a9850a87cfcf03d69cddb6b0991ef86e2b7cd75bbade1cc489e67c99cf", "33b1cb2f23ac10655fafc03845264051cda47028edff412040e31010c5b46887"]
};
