(function () {
  "use strict";

  const status = document.getElementById("environment-status");
  const config = window.ArenaConfig;
  const result = window.ArenaContracts.validatePublicConfig(config);

  if (result.valid) {
    status.textContent = "Configuracao publica valida para " + config.environment + ".";
    status.dataset.state = "valid";
    return;
  }

  status.textContent = "Configuracao pendente: " + result.messages.join(" ");
  status.dataset.state = "pending";
})();
