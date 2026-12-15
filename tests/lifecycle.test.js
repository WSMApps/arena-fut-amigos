const test = require("node:test");
const assert = require("node:assert/strict");
const lifecycle = require("../js/lifecycle.js");
const rules = require("../js/rules.js");

test("informa limite do sistema e remoção automática antes da criação", () => {
  assert.match(lifecycle.buildSystemLimitNotice([]), /0 de 10/);
  assert.match(lifecycle.buildSystemLimitNotice(Array(9).fill({ status: "active" })), /9 de 10/);
  assert.match(
    lifecycle.buildSystemLimitNotice(Array(10).fill({ status: "active" })),
    /Como todos estão ativos, a criação será bloqueada/
  );
  assert.match(
    lifecycle.buildSystemLimitNotice([
      ...Array(9).fill({ status: "active" }),
      { status: "closed" }
    ]),
    /campeonato encerrado mais antigo pela data de atualização será removido/
  );
  assert.throws(() => lifecycle.buildSystemLimitNotice(10), /lista de campeonatos/);
});

test("gera resumo de impressão com participantes, classificação e resultados", () => {
  const participants = [
    { id: "a", name: "Alfa", groupId: null },
    { id: "b", name: "Beta", groupId: null },
    { id: "c", name: "Gama", groupId: null }
  ];
  const html = lifecycle.buildPrintSummary({
    name: "Copa",
    description: "Resumo público",
    format: "round_robin",
    status: "closed",
    random_seed: 7
  }, participants, [{
    id: "m1",
    matchOrder: 1,
    roundNumber: 1,
    matchType: "league",
    status: "played",
    homeParticipantId: "a",
    awayParticipantId: "b",
    homeGoals: 2,
    awayGoals: 0,
    playedAt: "2026-02-14"
  }], rules);

  assert.match(html, /Copa/);
  assert.match(html, /Resumo público/);
  assert.match(html, /Alfa/);
  assert.match(html, /Classificação geral/);
  assert.match(html, /2–0/);
  assert.match(html, /Encerrado/);
});

test("exibe confrontos sem resultado como vs no resumo de impressão", () => {
  const html = lifecycle.buildPrintSummary({
    name: "Copa",
    format: "round_robin",
    status: "active"
  }, [
    { id: "a", name: "Alfa", groupId: null },
    { id: "b", name: "Beta", groupId: null }
  ], [{
    matchOrder: 1,
    roundNumber: 1,
    matchType: "league",
    status: "scheduled",
    homeParticipantId: "a",
    awayParticipantId: "b"
  }], rules);

  assert.match(html, /Alfa vs Beta/);
  assert.doesNotMatch(html, /A disputar/);
});

test("inclui escudos disponíveis e escapa dados vindos do banco", () => {
  const html = lifecycle.buildPrintSummary({
    name: "<Copa>",
    format: "knockout",
    status: "active"
  }, [{
    id: "a",
    name: "<img src=x onerror=alert(1)>",
    groupId: null,
    shieldUrl: "https://example.test/shield.png"
  }, {
    id: "b",
    name: "Beta",
    groupId: null
  }], [{
    matchOrder: 1,
    roundNumber: 1,
    matchType: "knockout",
    status: "played",
    homeParticipantId: "a",
    awayParticipantId: "b",
    homeGoals: 1,
    awayGoals: 0
  }], rules);

  assert.match(html, /&lt;Copa&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x onerror=/);
  assert.match(html, /https:\/\/example\.test\/shield\.png/);
  assert.match(html, /Campeão: &lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /data-action="repeat-print"/);
});

test("não declara campeão em final empatada sem desempate registrado", () => {
  const html = lifecycle.buildPrintSummary({
    name: "Copa",
    format: "knockout",
    status: "closed"
  }, [
    { id: "a", name: "Alfa", groupId: null },
    { id: "b", name: "Beta", groupId: null }
  ], [{
    matchOrder: 1,
    roundNumber: 1,
    matchType: "knockout",
    status: "played",
    homeParticipantId: "a",
    awayParticipantId: "b",
    homeGoals: 1,
    awayGoals: 1,
    penaltyHome: null,
    penaltyAway: null
  }], rules);

  assert.doesNotMatch(html, /Campeão:/);
});

test("inclui as colocações finais de pontos corridos no resumo encerrado", () => {
  const participants = [
    { id: "a", name: "Alfa", groupId: null },
    { id: "b", name: "Beta", groupId: null },
    { id: "c", name: "Gama", groupId: null }
  ];
  const matches = [
    ["a", "b", 2, 0],
    ["b", "c", 1, 0],
    ["c", "a", 0, 0]
  ].map(([home, away, homeGoals, awayGoals], index) => ({
    id: `m${index}`,
    matchOrder: index + 1,
    roundNumber: index + 1,
    matchType: "league",
    status: "played",
    homeParticipantId: home,
    awayParticipantId: away,
    homeGoals,
    awayGoals
  }));
  const html = lifecycle.buildPrintSummary({
    name: "Copa",
    format: "round_robin",
    status: "closed",
    random_seed: 7
  }, participants, matches, rules);

  assert.match(html, /Campeão: Alfa/);
  assert.match(html, /Vice-campeão: Beta/);
});
