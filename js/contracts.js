(function (root, factory) {
  "use strict";

  const contracts = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = contracts;
  }
  root.ArenaContracts = contracts;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /**
   * @typedef {{
   *   environment: "development"|"production",
   *   supabase: {
   *     url: string|null,
   *     anonKey: string|null
   *   },
   *   temporaryData: boolean
   * }} ArenaPublicConfig
   */

  /**
   * @returns {{valid: boolean, messages: string[]}}
   */
  function validatePublicConfig(config) {
    const messages = [];
    const keyIsSecret = (key) => {
      if (/^(sb_secret_|service_role)/i.test(key.trim())) {
        return true;
      }
      const parts = key.split(".");
      if (parts.length !== 3 || typeof atob !== "function") {
        return false;
      }
      try {
        const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
        return payload.role === "service_role";
      } catch {
        return false;
      }
    };

    if (!config || !["development", "production"].includes(config.environment)) {
      messages.push("Ambiente invalido.");
    }

    if (!config || !config.supabase) {
      messages.push("Contrato de Supabase ausente.");
    } else {
      if (typeof config.supabase.url !== "string" || config.supabase.url.trim() === "") {
        messages.push("URL publica do Supabase nao configurada.");
      } else {
        try {
          const url = new URL(config.supabase.url);
          const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
          if (url.protocol !== "https:" && !(localDevelopment && url.protocol === "http:")) {
            messages.push("A URL do Supabase deve usar HTTPS.");
          }
        } catch {
          messages.push("URL do Supabase invalida.");
        }
      }
      if (typeof config.supabase.anonKey !== "string" || config.supabase.anonKey.trim() === "") {
        messages.push("Chave publica anonima do Supabase nao configurada.");
      } else if (keyIsSecret(config.supabase.anonKey)) {
        messages.push("Chave secreta nao pode ser usada no navegador.");
      }
    }

    if (config && config.environment === "production" && config.temporaryData) {
      messages.push("Dados temporarios nao podem ser publicados em producao.");
    }

    if (!config || !config.shieldUpload ||
      !Array.isArray(config.shieldUpload.allowedTypes) ||
      config.shieldUpload.allowedTypes.length === 0 ||
      config.shieldUpload.maxBytes !== 1024 * 1024 ||
      JSON.stringify(config.shieldUpload.allowedTypes) !== JSON.stringify(["image/png", "image/jpeg"])) {
      messages.push("Politica publica de escudos nao corresponde a configuracao aprovada.");
    }

    return {
      valid: messages.length === 0,
      messages
    };
  }

  return Object.freeze({
    validatePublicConfig
  });
});
