const test = require("node:test");
const assert = require("node:assert/strict");
const presentation = require("../js/presentation.js");
const rules = require("../js/rules.js");

test("separa campeonatos ativos e encerrados pela atualização mais recente", () => {
  const championships = [
    { id: "active-old", status: "active", updated_at: "2026-01-01" },
    { id: "closed-new", status: "closed", updated_at: "2026-03-01" },
    { id: "active-new", status: "active", updated_at: "2026-02-01" },
    { id: "closed-old", status: "closed", updated_at: "2026-01-01" }
  ];

  const sorted = presentation.sortChampionships(championships);

  assert.deepEqual(sorted.active.map((item) => item.id), ["active-new", "active-old"]);
  assert.deepEqual(sorted.closed.map((item) => item.id), ["closed-new", "closed-old"]);
});

test("apresenta formato ausente sem inventar valor", () => {
  assert.equal(presentation.formatLabel(null), "Não informado");
  assert.equal(presentation.formatLabel("knockout"), "Mata-mata");
});

test("gera prévias usando as regras oficiais", () => {
  const league = presentation.buildPreview("round_robin", ["a", "b", "c"], { rules });
  const knockout = presentation.buildPreview("knockout", ["a", "b", "c"], { rules, seed: 3 });
  const groups = presentation.buildPreview(
    "groups",
    Array.from({ length: 12 }, (_, index) => String(index)),
    { rules, groupCount: 4, seed: 42 }
  );
  const hybrid = presentation.buildPreview(
    "hybrid",
    Array.from({ length: 12 }, (_, index) => String(index)),
    { rules, groupCount: 4, seed: 42 }
  );

  assert.equal(league.matchCount, 3);
  assert.equal(knockout.bracket.byes, 1);
  assert.equal(groups.groups.length, 4);
  assert.equal(hybrid.crossings.length, 4);
});

test("prévia rejeita totais abaixo das regras e formato ausente", () => {
  assert.throws(
    () => presentation.buildPreview("round_robin", ["a", "b"], { rules }),
    /tres times/
  );
  assert.throws(
    () => presentation.buildPreview("groups", ["a", "b", "c"], {
      rules,
      groupCount: 4
    }),
    /minimo 12/
  );
  assert.throws(
    () => presentation.buildPreview("unknown", [], { rules }),
    /Selecione um formato/
  );
});
