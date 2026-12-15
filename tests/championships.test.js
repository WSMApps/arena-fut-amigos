const test = require("node:test");
const assert = require("node:assert/strict");
const championships = require("../js/championships.js");
const rules = require("../js/rules.js");

function makeTeams(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `team-${index + 1}`,
    name: `Time ${index + 1}`,
    source: "standard"
  }));
}

test("monta a solicitação completa para pontos corridos", () => {
  const teams = makeTeams(3);
  const args = championships.buildCreationArguments({
    name: "  Torneio de teste  ",
    description: "  Descrição  ",
    format: "round_robin",
    selectedTeamIds: teams.map((team) => team.id),
    doubleRound: true,
    seed: 12
  }, teams, rules);

  assert.equal(args.p_name, "Torneio de teste");
  assert.equal(args.p_description, "Descrição");
  assert.equal(args.p_group_count, null);
  assert.equal(args.p_double_round, true);
  assert.equal(args.p_teams.length, 3);
  assert.equal(args.p_matches.length, 6);
  assert.ok(args.p_matches.every((match) => match.matchType === "league"));
});

test("monta campeonato de exemplo de pontos corridos com 22 times", () => {
  const teams = makeTeams(22);
  const args = championships.buildCreationArguments({
    name: "Campeonato de exemplo — 22 times",
    format: "round_robin",
    selectedTeamIds: teams.map((team) => team.id),
    doubleRound: false,
    seed: 22
  }, teams, rules);
  const matchesPerRound = new Map();
  const appearancesPerTeam = new Map(teams.map((team, index) => [index + 1, 0]));
  const uniquePairs = new Set();

  for (const match of args.p_matches) {
    matchesPerRound.set(match.roundNumber, (matchesPerRound.get(match.roundNumber) || 0) + 1);
    appearancesPerTeam.set(match.homeIndex, appearancesPerTeam.get(match.homeIndex) + 1);
    appearancesPerTeam.set(match.awayIndex, appearancesPerTeam.get(match.awayIndex) + 1);
    uniquePairs.add([match.homeIndex, match.awayIndex].sort((a, b) => a - b).join("-"));
  }

  assert.equal(args.p_name, "Campeonato de exemplo — 22 times");
  assert.equal(args.p_teams.length, 22);
  assert.equal(args.p_matches.length, 231);
  assert.equal(matchesPerRound.size, 21);
  assert.ok(Array.from(matchesPerRound.values()).every((count) => count === 11));
  assert.equal(uniquePairs.size, 231);
  assert.ok(Array.from(appearancesPerTeam.values()).every((count) => count === 21));
});

test("persiste distribuição ajustada e partidas por grupo", () => {
  const teams = makeTeams(12);
  const distribution = rules.distributeGroups(teams.map((team) => team.id), 4, { seed: 30 });
  const groupAssignments = Object.fromEntries(
    distribution.flatMap((group) => group.teamIds.map((id) => [id, group.id]))
  );
  const args = championships.buildCreationArguments({
    name: "Copa",
    format: "groups",
    groupCount: "4",
    selectedTeamIds: teams.map((team) => team.id),
    groupAssignments,
    seed: 30
  }, teams, rules);

  assert.equal(args.p_group_count, 4);
  assert.equal(args.p_matches.length, 12);
  assert.deepEqual(new Set(args.p_teams.map((team) => team.groupId)), new Set(["A", "B", "C", "D"]));
  assert.ok(args.p_matches.every((match) => match.matchType === "group" && match.groupId));
});

test("gera ida e volta nos jogos de grupos quando selecionada", () => {
  const teams = makeTeams(12);
  const distribution = rules.distributeGroups(teams.map((team) => team.id), 4, { seed: 8 });
  const groupAssignments = Object.fromEntries(
    distribution.flatMap((group) => group.teamIds.map((id) => [id, group.id]))
  );
  const args = championships.buildCreationArguments({
    name: "Copa",
    format: "groups",
    groupCount: "4",
    doubleRound: true,
    selectedTeamIds: teams.map((team) => team.id),
    groupAssignments,
    seed: 8
  }, teams, rules);

  assert.equal(args.p_double_round, true);
  assert.equal(args.p_matches.length, 24);
});

test("inclui times personalizados e registra folgas de mata-mata", () => {
  const teams = [
    { id: "team-1", name: "Time 1", source: "standard" },
    { id: "draft-custom-1", name: "Meu time", source: "custom" },
    { id: "team-3", name: "Time 3", source: "standard" }
  ];
  const args = championships.buildCreationArguments({
    name: "Copa",
    format: "knockout",
    doubleRound: true,
    selectedTeamIds: teams.map((team) => team.id),
    seed: 3
  }, teams, rules);

  assert.equal(args.p_teams[1].customTeamName, "Meu time");
  assert.equal(args.p_teams[1].standardTeamId, null);
  assert.equal(args.p_double_round, false);
  assert.ok(args.p_matches.some((match) => match.homeIndex === null || match.awayIndex === null));
  assert.ok(args.p_matches.every((match) => match.matchType === "knockout"));
});

test("rejeita nome vazio e grupos ajustados abaixo do mínimo", () => {
  const teams = makeTeams(12);
  const groupAssignments = Object.fromEntries(teams.map((team, index) => [
    team.id,
    index < 2 ? "A" : index < 5 ? "B" : index < 8 ? "C" : "D"
  ]));

  assert.throws(() => championships.buildCreationArguments({
    name: " ",
    format: "round_robin",
    selectedTeamIds: teams.slice(0, 3).map((team) => team.id)
  }, teams, rules), /nome/);
  assert.throws(() => championships.buildCreationArguments({
    name: "Copa",
    format: "groups",
    groupCount: "4",
    selectedTeamIds: teams.map((team) => team.id),
    groupAssignments
  }, teams, rules), /pelo menos três/);
});

test("envia a criação ao RPC e propaga falha do serviço", async () => {
  const teams = makeTeams(3);
  let call;
  const client = {
    rpc(name, args) {
      call = { name, args };
      return Promise.resolve({ data: "championship-id", error: null });
    }
  };

  const id = await championships.createChampionship(client, {
    name: "Copa",
    format: "round_robin",
    selectedTeamIds: teams.map((team) => team.id)
  }, teams, rules);

  assert.equal(id, "championship-id");
  assert.equal(call.name, "create_championship");
  assert.equal(call.args.p_matches.length, 3);

  await assert.rejects(championships.createChampionship({
    rpc: () => Promise.resolve({ data: null, error: new Error("forbidden") })
  }, {
    name: "Copa",
    format: "round_robin",
    selectedTeamIds: teams.map((team) => team.id)
  }, teams, rules), /forbidden/);
});
