(function (root, factory) {
  "use strict";

  const access = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = access;
  }
  root.ArenaAccess = access;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function normalizeEmail(email) {
    if (typeof email !== "string") {
      return null;
    }
    const normalized = email.trim().toLowerCase();
    return normalized === "" ? null : normalized;
  }

  function canManage(context, action) {
    if (!context || context.authenticated !== true) {
      return action === "view";
    }
    if (context.globalAccount === true) {
      return true;
    }

    if (action === "create") {
      return context.owner === true;
    }
    if (action === "indicateEditor" || action === "removeEditor") {
      return context.owner === true;
    }
    if (action === "edit" || action === "close" || action === "reopen" || action === "result") {
      if (context.owner === true) {
        return true;
      }
      if (action === "close" || action === "reopen" || action === "result") {
        return context.editor === true;
      }
      return context.editor === true;
    }
    if (action === "delete") {
      return context.owner === true
        || context.editor === true && context.championshipStatus === "closed";
    }

    return action === "view";
  }

  function activateInvitation(invitation, authenticatedEmail) {
    if (!invitation || invitation.accepted === true) {
      return false;
    }
    const invited = normalizeEmail(invitation.email);
    const authenticated = normalizeEmail(authenticatedEmail);
    return invited !== null && authenticated !== null && invited === authenticated;
  }

  function validateShieldUpload(file, policy) {
    if (!file || typeof file !== "object") {
      throw new TypeError("Arquivo de escudo ausente.");
    }
    if (!policy || !Array.isArray(policy.allowedTypes) || !Number.isInteger(policy.maxBytes) ||
      policy.allowedTypes.length === 0 || policy.maxBytes <= 0) {
      throw new Error("Politica de upload ainda nao foi confirmada.");
    }
    if (!policy.allowedTypes.includes(file.type)) {
      throw new Error("Formato de escudo nao admitido.");
    }
    if (!Number.isInteger(file.size) || file.size <= 0) {
      throw new Error("Arquivo de escudo vazio ou invalido.");
    }
    if (file.size > policy.maxBytes) {
      throw new Error("Arquivo de escudo excede o tamanho permitido.");
    }
    if (typeof file.name !== "string" || file.name.trim() === "") {
      throw new Error("Nome de arquivo invalido.");
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(file.name) || file.name.startsWith(".") ||
      file.name.includes("..")) {
      throw new Error("Nome de arquivo nao seguro.");
    }
    return true;
  }

  function requireAuthenticated(client, action) {
    if (!client || typeof client.auth !== "object") {
      throw new Error("Cliente Supabase nao configurado.");
    }
    return client.auth.getUser().then((result) => {
      if (result.error || !result.data || !result.data.user) {
        return { allowed: false, reason: "login_required", action };
      }
      return { allowed: null, reason: "identity_pending", action };
    });
  }

  return Object.freeze({
    normalizeEmail,
    canManage,
    activateInvitation,
    validateShieldUpload,
    requireAuthenticated
  });
});
