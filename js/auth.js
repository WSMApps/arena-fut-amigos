(function (root, factory) {
  "use strict";

  const auth = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = auth;
  }
  root.ArenaAuth = auth;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function createAuthAdapter(client) {
    if (!client || typeof client.auth !== "object") {
      throw new Error("Cliente Supabase nao configurado.");
    }

    return Object.freeze({
      getSession: async function () {
        const result = await client.auth.getSession();
        if (result.error) {
          throw result.error;
        }
        return result.data ? result.data.session : null;
      },
      signInWithGoogle: async function (redirectTo) {
        return client.auth.signInWithOAuth({
          provider: "google",
          options: redirectTo ? { redirectTo } : undefined
        });
      },
      signOut: async function () {
        return client.auth.signOut();
      }
    });
  }

  return Object.freeze({ createAuthAdapter });
});
