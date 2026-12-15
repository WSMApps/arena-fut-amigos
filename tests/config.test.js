const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const contracts = require("../js/contracts.js");

const configScript = fs.readFileSync(
  path.join(__dirname, "..", "js", "config.example.js"),
  "utf8"
);

function loadConfig(hostname, supplied) {
  const window = {
    ARENA_SUPABASE_CONFIG: supplied,
    location: { hostname }
  };
  vm.runInNewContext(configScript, { window });
  return window.ArenaConfig;
}

test("adapta a configuração pública separada ao contrato da aplicação", () => {
  const config = loadConfig("localhost", {
    url: " https://project.supabase.co ",
    anonKey: " sb_publishable_example "
  });

  assert.equal(config.environment, "development");
  assert.equal(config.supabase.url, "https://project.supabase.co");
  assert.equal(config.supabase.anonKey, "sb_publishable_example");
  assert.equal(config.temporaryData, false);
  assert.equal(contracts.validatePublicConfig(config).valid, true);
});

test("marca endereços hospedados como produção", () => {
  const config = loadConfig("example.github.io", {
    url: "https://project.supabase.co",
    anonKey: "sb_publishable_example"
  });

  assert.equal(config.environment, "production");
  assert.equal(contracts.validatePublicConfig(config).valid, true);
});

test("seleciona configurações distintas por ambiente quando fornecidas", () => {
  const config = loadConfig("example.github.io", {
    development: {
      url: "https://development.supabase.co",
      anonKey: "sb_publishable_development"
    },
    production: {
      url: "https://production.supabase.co",
      anonKey: "sb_publishable_production"
    }
  });

  assert.equal(config.supabase.url, "https://production.supabase.co");
  assert.equal(config.supabase.anonKey, "sb_publishable_production");
});

test("mantém conexão desativada quando a configuração não foi fornecida", () => {
  const config = loadConfig("localhost", undefined);
  const result = contracts.validatePublicConfig(config);

  assert.equal(result.valid, false);
  assert.ok(result.messages.some((message) => message.includes("URL")));
  assert.ok(result.messages.some((message) => message.includes("Chave")));
});

test("rejeita chaves secretas no frontend sem expor o valor", () => {
  const secretPayload = Buffer.from(JSON.stringify({ role: "service_role" }))
    .toString("base64url");
  const result = contracts.validatePublicConfig(loadConfig("localhost", {
    url: "https://project.supabase.co",
    anonKey: `header.${secretPayload}.signature`
  }));

  assert.equal(result.valid, false);
  assert.ok(result.messages.includes("Chave secreta nao pode ser usada no navegador."));
});

test("exige HTTPS para conexão remota", () => {
  const result = contracts.validatePublicConfig(loadConfig("localhost", {
    url: "http://project.supabase.co",
    anonKey: "sb_publishable_example"
  }));

  assert.equal(result.valid, false);
  assert.ok(result.messages.includes("A URL do Supabase deve usar HTTPS."));
});
