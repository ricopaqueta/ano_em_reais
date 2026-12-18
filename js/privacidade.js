var ig = (window.CONFIG && CONFIG.INSTAGRAM) || "cade.fatura";
document.querySelectorAll("[data-ig]").forEach(function (a) { a.href = "https://instagram.com/" + ig; a.textContent = "@" + ig; });
var em = window.CONFIG && CONFIG.CONTATO_EMAIL;
  if (em) document.getElementById("contato-email").innerHTML = ', pelo e-mail <a href="mailto:' + em + '">' + em + "</a>";
  document.getElementById("apagar").addEventListener("click", function () {
    try { ["anoemreais_fatura", "anoemreais_ajustes", "anoemreais_palpite"].forEach(function (k) { localStorage.removeItem(k); }); sessionStorage.clear(); } catch (e) {}
    document.getElementById("apagou").hidden = false;
  });
