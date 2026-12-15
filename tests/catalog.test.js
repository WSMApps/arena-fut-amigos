const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const migrations = ["005_standard_team_catalog.sql", "006_additional_standard_teams.sql"]
  .map((file) => fs.readFileSync(
    path.join(root, "supabase", "migrations", file),
    "utf8"
  ));
const catalogMigrations = migrations.join("\n");
const expectedIds = [
  "sao-paulo", "athletico-paranaense", "atletico-mineiro", "bahia", "corinthians",
  "coritiba", "cruzeiro", "flamengo", "fluminense", "fortaleza", "gremio",
  "juventude", "mirassol", "palmeiras", "red-bull-bragantino", "santos",
  "vasco-da-gama", "vitoria", "internacional", "sport", "botafogo",
  "atletico-goianiense", "goias", "remo", "bayer-leverkusen", "bayern-munchen",
  "borussia-dortmund", "atletico-de-madrid", "barcelona", "betis",
  "real-madrid", "real-sociedad", "sevilla", "valencia", "villarreal",
  "juventus", "milan"
];

test("migra os 37 times fornecidos com referências de escudo únicas", () => {
  const rows = [...catalogMigrations.matchAll(
    /\('([a-z0-9-]+)', '([^']+)', '(assets\/team-shields\/[^']+\.png)', true\)/g
  )].map((match) => ({
    id: match[1],
    name: match[2],
    reference: match[3]
  }));
  const ids = rows.map((row) => row.id);
  const names = rows.map((row) => row.name);

  assert.deepEqual(ids, expectedIds);
  assert.equal(new Set(names).size, 37);
  for (const migration of migrations) {
    assert.match(migration, /on conflict \(id\) do update/);
  }
  for (const row of rows) {
    assert.equal(
      fs.existsSync(path.join(root, row.reference)),
      true,
      `Missing shield asset for ${row.id}`
    );
  }
});

test("37 escudos do catálogo são PNGs transparentes de 256 por 256 pixels", () => {
  const rows = [...catalogMigrations.matchAll(/'assets\/team-shields\/([^']+\.png)'/g)];

  assert.equal(rows.length, 37);
  for (const match of rows) {
    const png = fs.readFileSync(path.join(root, "assets", "team-shields", match[1]));
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.readUInt32BE(16), 256);
    assert.equal(png.readUInt32BE(20), 256);
    assert.equal(png[25], 6, `${match[1]} should preserve alpha transparency`);
  }
});
