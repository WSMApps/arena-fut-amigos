const test = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../js/rules.js");

test("rejeita placares invalidos", () => {
  assert.throws(() => rules.validateScore({
    realized: true,
    homeTeamId: "A",
    awayTeamId: "B",
    homeGoals: -1,
    awayGoals: 0
  }), /homeGoals/);
  assert.throws(() => rules.validateScore({
    realized: true,
    homeTeamId: "A",
    awayTeamId: "B",
    homeGoals: 1,
    awayGoals: 0,
    penaltyHome: 3
  }), /penaltis/);
  assert.throws(() => rules.validateScore({
    realized: true,
    homeTeamId: "A",
    awayTeamId: "B",
    homeGoals: 1,
    awayGoals: 1,
    penaltyHome: 4,
    penaltyAway: 4
  }), /empatado/);
});

test("calcula pontos, jogos e estatisticas de forma completa", () => {
  const standings = rules.calculateStandings(["A", "B", "C"], [
    { realized: true, homeTeamId: "A", awayTeamId: "B", homeGoals: 3, awayGoals: 1 },
    { realized: true, homeTeamId: "A", awayTeamId: "C", homeGoals: 2, awayGoals: 2 },
    { realized: true, homeTeamId: "B", awayTeamId: "C", homeGoals: 0, awayGoals: 9 }
  ]);

  assert.deepEqual(standings.find((row) => row.teamId === "C"), {
    teamId: "C",
    played: 2,
    wins: 1,
    draws: 1,
    losses: 0,
    goalsFor: 11,
    goalsAgainst: 2,
    goalDifference: 9,
    points: 4
  });
});

test("gera pontos corridos com partido unica e volta", () => {
  const single = rules.generateRoundRobin(["A", "B", "C"]);
  const double = rules.generateRoundRobin(["A", "B", "C"], true);
  const singleMatches = single.flat();
  const doubleMatches = double.flat();

  assert.equal(singleMatches.length, 3);
  assert.equal(doubleMatches.length, 6);
  const uniquePairs = new Set(singleMatches.map((match) =>
    [match.homeTeamId, match.awayTeamId].sort().join("-")
  ));
  assert.equal(uniquePairs.size, 3);
  assert.throws(() => rules.generateRoundRobin(["A", "B"]), /tres times/);
});

test("aplica empates persistentes apenas entre os times empatados", () => {
  const matches = [
    { realized: true, homeTeamId: "A", awayTeamId: "B", homeGoals: 2, awayGoals: 1 },
    { realized: true, homeTeamId: "A", awayTeamId: "C", homeGoals: 1, awayGoals: 2 },
    { realized: true, homeTeamId: "B", awayTeamId: "C", homeGoals: 2, awayGoals: 1 }
  ];
  const standings = rules.sortStandings(["A", "B", "C"], matches, { seed: 7 });

  assert.equal(standings.length, 3);
  assert.equal(new Set(standings.map((row) => row.teamId)).size, 3);
});

test("valida grupos de 12 e 24 times e cobre totais maiores", () => {
  assert.throws(() => rules.validateGroupFormat(["1", "2"], 4), /minimo 12/);
  assert.throws(() => rules.validateGroupFormat(Array.from({ length: 12 }, (_, i) => String(i)), 8), /minimo 24/);
  assert.equal(rules.validateGroupFormat(Array.from({ length: 24 }, (_, i) => String(i)), 4), true);
  assert.equal(rules.validateGroupFormat(Array.from({ length: 32 }, (_, i) => String(i)), 8), true);
});

test("distribui cada time uma vez em grupos validos", () => {
  const teams = Array.from({ length: 24 }, (_, index) => "T" + index);
  const groups = rules.distributeGroups(teams, 8, { seed: 42 });
  const distributed = groups.flatMap((group) => group.teamIds);

  assert.equal(groups.length, 8);
  assert.equal(distributed.length, 24);
  assert.equal(new Set(distributed).size, 24);
  for (const group of groups) {
    assert.ok(group.teamIds.length >= 3);
  }
});

test("respeita cruzamentos hibridos A-D e A-H", () => {
  assert.deepEqual(rules.hybridCrossings(4), [
    ["A", "B", "A1", "B2"],
    ["B", "A", "B1", "A2"],
    ["C", "D", "C1", "D2"],
    ["D", "C", "D1", "C2"]
  ]);
  assert.deepEqual(rules.hybridCrossings(8), [
    ["A", "B", "A1", "B2"],
    ["B", "A", "B1", "A2"],
    ["C", "D", "C1", "D2"],
    ["D", "C", "D1", "C2"],
    ["E", "F", "E1", "F2"],
    ["F", "E", "F1", "E2"],
    ["G", "H", "G1", "H2"],
    ["H", "G", "H1", "H2"]
  ]);
});

test("gera mata-mata com folgas e disputa pelo terceiro lugar", () => {
  const bracket = rules.buildKnockout(["A", "B", "C"], { seed: 3 });

  assert.equal(bracket.bracketSize, 4);
  assert.equal(bracket.byes, 1);
  assert.equal(bracket.rounds[0].length, 2);
  assert.equal(bracket.thirdPlaceMatch.enabled, true);
  assert.throws(() => rules.buildKnockout(["A"]), /minimo dois/);
});

test("calcula folgas corretas sem criar partidas vazias em chaves maiores", () => {
  const teams = ["A", "B", "C", "D", "E"];
  const bracket = rules.buildKnockout(teams, { seed: 9 });
  const round = bracket.rounds[0];
  const participants = round.flatMap((match) =>
    [match.homeTeamId, match.awayTeamId].filter(Boolean)
  );

  assert.equal(bracket.bracketSize, 8);
  assert.equal(bracket.byes, 3);
  assert.equal(round.length, 4);
  assert.equal(round.filter((match) => match.bye).length, 3);
  assert.equal(round.filter((match) =>
    match.homeTeamId !== null && match.awayTeamId !== null).length, 1);
  assert.equal(new Set(participants).size, teams.length);
  assert.deepEqual(new Set(participants), new Set(teams));
  assert.ok(round.every((match) => match.homeTeamId !== null));
});

test("placar sem data permanece valido e penaltis ficam separados", () => {
  const result = rules.validateScore({
    realized: true,
    homeTeamId: "A",
    awayTeamId: "B",
    homeGoals: 1,
    awayGoals: 1,
    penaltyHome: 5,
    penaltyAway: 4
  });

  assert.equal(result.date, null);
  assert.deepEqual([result.penaltyHome, result.penaltyAway], [5, 4]);
});
