var em = window.CONFIG && CONFIG.CONTATO_EMAIL;
  if (em) document.getElementById("contato-email").innerHTML = ', pelo e-mail <a href="mailto:' + em + '">' + em + "</a>";
  document.getElementById("apagar").addEventListener("click", function () {
    try { ["anoemreais_fatura", "anoemreais_ajustes"].forEach(function (k) { localStorage.removeItem(k); }); sessionStorage.clear(); } catch (e) {}
    document.getElementById("apagou").hidden = false;
  });
