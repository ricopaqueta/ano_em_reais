/* Liga o modo "com movimento" antes da página aparecer, pra ela não piscar.
   Se o resto do script não chegar (rede ruim, navegador antigo), desliga sozinho e a página vira uma coluna normal, com tudo visível. */
document.documentElement.className += " js";
setTimeout(function () { if (!window.__vendaOk) document.documentElement.classList.remove("js"); }, 4000);
