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
      signInWithPassword: async function (email, password) {
        return client.auth.signInWithPassword({ email, password });
      },
      signUpWithEmail: async function (email, password, redirectTo) {
        return client.auth.signUp({
          email,
          password,
          options: redirectTo ? { emailRedirectTo: redirectTo } : undefined
        });
      },
      sendPasswordReset: async function (email, redirectTo) {
        return client.auth.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
      },
      updatePassword: async function (password) {
        return client.auth.updateUser({ password });
      },
      signOut: async function () {
        return client.auth.signOut();
      }
    });
  }

  return Object.freeze({ createAuthAdapter });
});
