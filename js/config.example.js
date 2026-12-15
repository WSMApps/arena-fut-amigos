(function () {
  "use strict";

  const hostname = window.location.hostname;
  const isLocal = hostname === "" || hostname === "localhost" ||
    hostname === "127.0.0.1" || hostname === "::1";
  const environment = isLocal ? "development" : "production";
  const suppliedConfig = window.ARENA_SUPABASE_CONFIG;
  const supplied = suppliedConfig && suppliedConfig[environment]
    ? suppliedConfig[environment]
    : suppliedConfig;

  window.ArenaConfig = Object.freeze({
    environment,
    supabase: Object.freeze({
      url: supplied && typeof supplied.url === "string" ? supplied.url.trim() : null,
      anonKey: supplied && typeof supplied.anonKey === "string" ? supplied.anonKey.trim() : null
    }),
    shieldUpload: Object.freeze({
      allowedTypes: Object.freeze(["image/png", "image/jpeg"]),
      maxBytes: 1024 * 1024
    }),
    editorInvitations: Object.freeze({
      normalizeEmail: "exact-lowercase",
      revokeImmediately: true
    }),
    temporaryData: false
  });
})();
