(function (root, factory) {
  "use strict";

  const championships = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = championships;
  }
  root.ArenaChampionships = championships;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function buildCreationArguments(draft, teams, rules) {
    if (!draft || typeof draft !== "object" || !Array.isArray(teams) || !rules) {
      throw new TypeError("Dados da criação do campeonato inválidos.");
    }

    const name = typeof draft.name === "string" ? draft.name.trim() : "";
    if (!name) {
      throw new Error("Informe o nome do campeonato.");
    }
    if (!["round_robin", "groups", "knockout", "hybrid"].includes(draft.format)) {
      throw new Error("Selecione um formato de campeonato.");
    }

    const teamById = new Map(teams.map((team) => [team.id, team]));
    const selectedIds = Array.isArray(draft.selectedTeamIds) ? draft.selectedTeamIds : [];
    if (selectedIds.length === 0 || new Set(selectedIds).size !== selectedIds.length) {
      throw new Error("Selecione times diferentes para o campeonato.");
    }

    const selectedTeams = selectedIds.map((id) => {
      const team = teamById.get(id);
      if (!team || typeof team.name !== "string" || !team.name.trim()) {
        throw new Error("Um dos times selecionados não está disponível.");
      }
      if (team.source !== "standard" && team.source !== "custom") {
        throw new Error("A origem de um dos times selecionados é inválida.");
      }
      return team;
    });

    const groupFormat = draft.format === "groups" || draft.format === "hybrid";
    const groupCount = groupFormat ? Number(draft.groupCount) : null;
    const groupAssignments = draft.groupAssignments || {};
    const doubleRound = draft.format !== "knockout" && Boolean(draft.doubleRound);
    const teamIds = selectedTeams.map((team) => team.id);
    const teamIndex = new Map(teamIds.map((id, index) => [id, index + 1]));
    const groupByTeam = new Map();

    if (groupFormat) {
      rules.validateGroupFormat(teamIds, groupCount);
      const validGroupIds = Array.from({ length: groupCount }, (_, index) =>
        String.fromCharCode(65 + index));
      for (const teamId of teamIds) {
        const groupId = groupAssignments[teamId];
        if (!validGroupIds.includes(groupId)) {
          throw new Error("Ajuste todos os times para um grupo válido.");
        }
        groupByTeam.set(teamId, groupId);
      }
      for (let index = 0; index < groupCount; index += 1) {
        const groupId = String.fromCharCode(65 + index);
        const count = teamIds.filter((teamId) => groupByTeam.get(teamId) === groupId).length;
        if (count < 3) {
          throw new Error("Cada grupo precisa ter pelo menos três times.");
        }
      }
    }

    const seed = Number.isSafeInteger(draft.seed) ? draft.seed : 1;
    const participants = selectedTeams.map((team) => ({
      standardTeamId: team.source === "standard" ? team.id : null,
      customTeamName: team.source === "custom" ? team.name.trim() : null,
      groupId: groupByTeam.get(team.id) || null
    }));
    const matches = [];
    const appendRound = (round, roundNumber, matchType, groupId) => {
      for (const match of round) {
        matches.push({
          roundNumber,
          matchType,
          groupId,
          homeIndex: match.homeTeamId === null ? null : teamIndex.get(match.homeTeamId),
          awayIndex: match.awayTeamId === null ? null : teamIndex.get(match.awayTeamId)
        });
      }
    };

    if (draft.format === "round_robin") {
      const rounds = rules.generateRoundRobin(teamIds, doubleRound);
      rounds.forEach((round, index) => appendRound(round, index + 1, "league", null));
    } else if (groupFormat) {
      for (let index = 0; index < groupCount; index += 1) {
        const groupId = String.fromCharCode(65 + index);
        const groupTeamIds = teamIds.filter((teamId) => groupByTeam.get(teamId) === groupId);
        const rounds = rules.generateRoundRobin(groupTeamIds, doubleRound);
        rounds.forEach((round, roundIndex) =>
          appendRound(round, roundIndex + 1, "group", groupId));
      }
    } else {
      const bracket = rules.buildKnockout(teamIds, { seed });
      appendRound(bracket.rounds[0], 1, "knockout", null);
    }

    return {
      p_name: name,
      p_description: typeof draft.description === "string" ? draft.description.trim() || null : null,
      p_format: draft.format,
      p_group_count: groupCount,
      p_double_round: doubleRound,
      p_random_seed: seed,
      p_teams: participants,
      p_matches: matches
    };
  }

  async function createChampionship(client, draft, teams, rules) {
    if (!client || typeof client.rpc !== "function") {
      throw new Error("Conexão com o serviço de campeonatos indisponível.");
    }

    const arguments_ = buildCreationArguments(draft, teams, rules);
    const result = await client.rpc("create_championship", arguments_);
    if (result.error) {
      throw result.error;
    }
    if (typeof result.data !== "string" || result.data === "") {
      throw new Error("O serviço não retornou o identificador do campeonato criado.");
    }
    return result.data;
  }

  return Object.freeze({ buildCreationArguments, createChampionship });
});
