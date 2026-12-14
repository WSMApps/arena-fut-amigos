(function () {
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

    if (!config || !["development", "production"].includes(config.environment)) {
      messages.push("Ambiente invalido.");
    }

    if (!config || !config.supabase) {
      messages.push("Contrato de Supabase ausente.");
    } else {
      if (typeof config.supabase.url !== "string" || config.supabase.url.trim() === "") {
        messages.push("URL publica do Supabase nao configurada.");
      }
      if (typeof config.supabase.anonKey !== "string" || config.supabase.anonKey.trim() === "") {
        messages.push("Chave publica anonima do Supabase nao configurada.");
      }
    }

    if (config && config.environment === "production" && config.temporaryData) {
      messages.push("Dados temporarios nao podem ser publicados em producao.");
    }

    return {
      valid: messages.length === 0,
      messages
    };
  }

  window.ArenaContracts = Object.freeze({
    validatePublicConfig
  });
})();
