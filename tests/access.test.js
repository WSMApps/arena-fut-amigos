const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const access = require("../js/access.js");
const auth = require("../js/auth.js");

test("visitante consulta conteúdo público", () => {
  assert.equal(access.canManage({ authenticated: false }, "view"), true);
});

test("ação protegida sem sessão não passa", () => {
  assert.equal(access.canManage({ authenticated: false }, "edit"), false);
  assert.equal(access.canManage({ authenticated: false }, "create"), false);
});

test("responsável gerencia campeonato próprio", () => {
  const context = { authenticated: true, owner: true, editor: false, globalAccount: false };
  assert.equal(access.canManage(context, "edit"), true);
  assert.equal(access.canManage(context, "result"), true);
  assert.equal(access.canManage(context, "indicateEditor"), true);
  assert.equal(access.canManage(context, "delete"), true);
});

test("editor autorizado somente executa ações aprovadas", () => {
  const context = { authenticated: true, owner: false, editor: true, globalAccount: false };
  assert.equal(access.canManage(context, "edit"), true);
  assert.equal(access.canManage(context, "close"), true);
  assert.equal(access.canManage(context, "reopen"), true);
  assert.equal(access.canManage(context, "create"), false);
  assert.equal(access.canManage(context, "delete"), false);
  assert.equal(access.canManage({
    ...context,
    championshipStatus: "active"
  }, "delete"), false);
  assert.equal(access.canManage({
    ...context,
    championshipStatus: "closed"
  }, "delete"), true);
  assert.equal(access.canManage(context, "indicateEditor"), false);
});

test("conta não autorizada não gerencia campeonato alheio", () => {
  const context = { authenticated: true, owner: false, editor: false, globalAccount: false };
  assert.equal(access.canManage(context, "edit"), false);
  assert.equal(access.canManage(context, "result"), false);
  assert.equal(access.canManage(context, "delete"), false);
});

test("conta global gerencia ações do sistema", () => {
  const context = { authenticated: true, owner: false, editor: false, globalAccount: true };
  assert.equal(access.canManage(context, "create"), true);
  assert.equal(access.canManage(context, "edit"), true);
  assert.equal(access.canManage(context, "delete"), true);
});

test("convite pendente ativa somente para e-mail compatível", () => {
  assert.equal(access.activateInvitation({ accepted: false, email: " Editor@Example.com " }, "editor@example.com"), true);
  assert.equal(access.activateInvitation({ accepted: false, email: "editor@example.com" }, "outro@example.com"), false);
  assert.equal(access.activateInvitation({ accepted: true, email: "editor@example.com" }, "editor@example.com"), false);
});

test("upload fica bloqueado até política oficial ser definida", () => {
  assert.throws(() => access.validateShieldUpload({
    name: "escudo.png",
    type: "image/png",
    size: 100
  }, null), /ainda nao foi confirmada/);
});

test("upload valida tipo, tamanho e nome seguro", () => {
  const policy = { allowedTypes: ["image/png", "image/jpeg"], maxBytes: 1024 };
  assert.equal(access.validateShieldUpload({
    name: "escudo-01.png",
    type: "image/png",
    size: 500
  }, policy), true);
  assert.throws(() => access.validateShieldUpload({
    name: "escudo.png",
    type: "image/gif",
    size: 500
  }, policy), /nao admitido/);
  assert.throws(() => access.validateShieldUpload({
    name: "../escudo.png",
    type: "image/png",
    size: 500
  }, policy), /Nome de arquivo/);
  assert.throws(() => access.validateShieldUpload({
    name: "escudo.png",
    type: "image/png",
    size: 1025
  }, policy), /tamanho permitido/);
});

test("adaptador de autenticação usa operações de e-mail e senha do Supabase", async () => {
  const calls = [];
  const authMethod = (name) => async (...args) => {
    calls.push({ name, args });
    return { data: {}, error: null };
  };
  const adapter = auth.createAuthAdapter({
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      signInWithPassword: authMethod("signInWithPassword"),
      signUp: authMethod("signUp"),
      resetPasswordForEmail: authMethod("resetPasswordForEmail"),
      updateUser: authMethod("updateUser"),
      signOut: async () => ({ error: null })
    }
  });

  await adapter.signInWithPassword("person@example.com", "passphrase");
  await adapter.signUpWithEmail(
    "person@example.com",
    "passphrase",
    "https://example.github.io/arena-fut-amigos/#/create"
  );
  await adapter.sendPasswordReset(
    "person@example.com",
    "https://example.github.io/arena-fut-amigos/#/create"
  );
  await adapter.updatePassword("new-passphrase");

  assert.deepEqual(calls, [
    {
      name: "signInWithPassword",
      args: [{ email: "person@example.com", password: "passphrase" }]
    },
    {
      name: "signUp",
      args: [{
        email: "person@example.com",
        password: "passphrase",
        options: { emailRedirectTo: "https://example.github.io/arena-fut-amigos/#/create" }
      }]
    },
    {
      name: "resetPasswordForEmail",
      args: [
        "person@example.com",
        { redirectTo: "https://example.github.io/arena-fut-amigos/#/create" }
      ]
    },
    { name: "updateUser", args: [{ password: "new-passphrase" }] }
  ]);
});

test("migração separa catálogo padrão e times personalizados", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "supabase", "migrations", "001_auth_data_policies.sql"),
    "utf8"
  );
  assert.match(migration, /create table if not exists public\.standard_teams/);
  assert.match(migration, /create table if not exists public\.custom_teams/);
  assert.match(migration, /on delete cascade/);
  assert.match(migration, /create policy "public championship read"/);
  assert.match(migration, /owner or global delete championship/);
});

test("migração aplica políticas de Storage aprovadas", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "supabase", "migrations", "001_auth_data_policies.sql"),
    "utf8"
  );
  assert.match(migration, /public shield storage read/);
  assert.match(migration, /authenticated shield storage insert/);
  assert.match(migration, /championship-shields/);
  assert.match(migration, /revoked_at is null/);
});

test("migração concede leitura pública apenas às tabelas de conteúdo", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "supabase", "migrations", "003_public_api_grants.sql"),
    "utf8"
  );
  assert.match(migration, /grant usage on schema public to anon, authenticated/i);
  assert.match(migration, /grant select on[\s\S]*public\.championships/);
  assert.match(migration, /public\.championship_matches[\s\S]*to anon, authenticated/i);
  assert.doesNotMatch(migration, /public\.(profiles|global_accounts|editor_invitations)/);
});

test("migração controla operações de ciclo de vida e limite global", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "supabase", "migrations", "004_championship_lifecycle_and_limit.sql"),
    "utf8"
  );
  assert.match(migration, /status = 'closed' and public\.is_accepted_editor\(id\)/);
  assert.match(migration, /create policy "owner global or editor delete championship"[\s\S]*public\.is_championship_owner\(id\)[\s\S]*public\.is_global_account\(\)[\s\S]*status = 'closed' and public\.is_accepted_editor\(id\)/);
  assert.match(migration, /create or replace function public\.set_championship_status/);
  assert.match(migration, /create or replace function public\.delete_championship/);
  assert.match(migration, /revoke insert on public\.championships from anon, authenticated/);
  assert.match(migration, /managers update matches in active championship/);
  assert.match(migration, /grant execute on function public\.set_championship_status\(uuid, text\) to authenticated/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /where status = 'closed'[\s\S]*order by updated_at asc/);
  assert.match(migration, /limite de dez campeonatos ativos foi atingido/i);
});

test("migração provisiona as contas globais oficiais sem duplicar registros", () => {
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "supabase", "migrations", "007_global_accounts.sql"),
    "utf8"
  );
  assert.match(migration, /wimesquit@gmail\.com/);
  assert.match(migration, /ramonpo\.alves@gmail\.com/);
  assert.match(migration, /araujovagnerdos@gmail\.com/);
  assert.match(migration, /on conflict \(email_normalized\) do update[\s\S]*set active = excluded\.active/i);
});
