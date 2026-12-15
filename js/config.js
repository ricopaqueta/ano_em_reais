/* O que muda sem mexer no resto do código. */
window.CONFIG = {
  // o que aparece no card e no texto de compartilhar. Quando tiver domínio próprio, troca pelo domínio (sem https).
  SITE: "ano.ringue.app",
  // id do site no Umami Cloud (conta grátis) pra contar o funil. Vazio = não conta nada.
  UMAMI_ID: "",
  // link do checkout da plataforma de pagamento (Kiwify, Hotmart...). Vazio = botão "em breve".
  // checkout: https://pay.hotmart.com/V108989057X (ligar quando a Hotmart aprovar o produto)
  CHECKOUT_URL: "",
  PRECO: "R$ 19,90",
  // SHA-256 dos códigos de acesso que a plataforma entrega depois do pagamento (o código em si não fica aqui).
  CODIGOS: ["28f6f1a9850a87cfcf03d69cddb6b0991ef86e2b7cd75bbade1cc489e67c99cf"]
};
