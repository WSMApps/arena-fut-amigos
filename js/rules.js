(function (root, factory) {
  "use strict";

  const rules = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = rules;
  }

  root.ArenaRules = rules;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function assertInteger(value, name, minimum = 0) {
    if (!Number.isInteger(value) || value < minimum) {
      throw new TypeError(name + " deve ser inteiro maior ou igual a " + minimum + ".");
    }
  }

  function validateScore(match) {
    if (!match || typeof match !== "object") {
      throw new TypeError("Resultado invalido.");
    }

    assertInteger(match.homeGoals, "homeGoals");
    assertInteger(match.awayGoals, "awayGoals");

    if (match.realized !== true) {
      throw new Error("A partida precisa estar marcada como realizada.");
    }

    if (match.penaltyHome !== undefined || match.penaltyAway !== undefined) {
      if (match.penaltyHome === undefined || match.penaltyAway === undefined) {
        throw new Error("Os dois placares de penaltis devem ser informados.");
      }
      assertInteger(match.penaltyHome, "penaltyHome");
      assertInteger(match.penaltyAway, "penaltyAway");
      if (match.penaltyHome === match.penaltyAway) {
        throw new Error("O desempate por penaltis nao pode terminar empatado.");
      }
    }

    return Object.freeze({
      realized: true,
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      homeGoals: match.homeGoals,
      awayGoals: match.awayGoals,
      penaltyHome: match.penaltyHome,
      penaltyAway: match.penaltyAway,
      date: match.date ?? null
    });
  }

  function emptyStanding(teamId) {
    return {
      teamId,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0
    };
  }

  function calculateStandings(teamIds, matches) {
    if (!Array.isArray(teamIds) || teamIds.length === 0) {
      throw new TypeError("Informe pelo menos um time.");
    }
    if (new Set(teamIds).size !== teamIds.length) {
      throw new TypeError("Os identificadores dos times devem ser unicos.");
    }

    const standings = new Map(teamIds.map((teamId) => [teamId, emptyStanding(teamId)]));

    for (const match of matches ?? []) {
      if (!standings.has(match.homeTeamId) || !standings.has(match.awayTeamId)) {
        throw new Error("Resultado referencia time fora da classificacao.");
      }
      if (match.realized !== true) {
        continue;
      }

      const valid = validateScore(match);
      const home = standings.get(valid.homeTeamId);
      const away = standings.get(valid.awayTeamId);

      home.played += 1;
      away.played += 1;
      home.goalsFor += valid.homeGoals;
      home.goalsAgainst += valid.awayGoals;
      away.goalsFor += valid.awayGoals;
      away.goalsAgainst += valid.homeGoals;

      if (valid.homeGoals > valid.awayGoals) {
        home.wins += 1;
        away.losses += 1;
        home.points += 3;
      } else if (valid.homeGoals < valid.awayGoals) {
        away.wins += 1;
        home.losses += 1;
        away.points += 3;
      } else {
        home.draws += 1;
        away.draws += 1;
        home.points += 1;
        away.points += 1;
      }

      home.goalDifference = home.goalsFor - home.goalsAgainst;
      away.goalDifference = away.goalsFor - away.goalsAgainst;
    }

    return Array.from(standings.values());
  }

  function compareBasic(left, right) {
    return right.points - left.points
      || right.wins - left.wins
      || right.goalDifference - left.goalDifference
      || right.goalsFor - left.goalsFor;
  }

  function tieGroups(rows) {
    const groups = [];
    const sorted = rows.slice();

    sorted.sort(compareBasic);

    for (const row of sorted) {
      const key = [row.points, row.wins, row.goalDifference, row.goalsFor].join("|");
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.rows.push(row);
      } else {
        groups.push({ key, rows: [row] });
      }
    }

    return groups;
  }

  function seededShuffle(rows, seed) {
    let state = (Number(seed) || 1) >>> 0;
    const output = rows.slice();

    for (let index = output.length - 1; index > 0; index -= 1) {
      state = (1664525 * state + 1013904223) >>> 0;
      const other = state % (index + 1);
      [output[index], output[other]] = [output[other], output[index]];
    }

    return output;
  }

  function sortStandings(teamIds, matches, options = {}) {
    const standings = calculateStandings(teamIds, matches);
    const ordered = [];
    let unresolved = false;

    for (const group of tieGroups(standings)) {
      if (group.rows.length === 1) {
        ordered.push(group.rows[0]);
        continue;
      }

      const tiedIds = group.rows.map((row) => row.teamId);
      const headToHead = calculateStandings(tiedIds, matches);
      const headGroups = tieGroups(headToHead);
      let unresolved = false;

      for (const headGroup of headGroups) {
        if (headGroup.rows.length === 1) {
          ordered.push(headGroup.rows[0]);
        } else {
          unresolved = true;
          ordered.push(...seededShuffle(headGroup.rows, options.seed ?? 1));
        }
      }
    }

    ordered.persistedTies = unresolved;
    return ordered;
  }

  function generateRoundRobin(teamIds, doubleRound = false) {
    if (!Array.isArray(teamIds) || teamIds.length < 3) {
      throw new TypeError("Pontos corridos exige no minimo tres times.");
    }
    if (new Set(teamIds).size !== teamIds.length) {
      throw new TypeError("Os identificadores dos times devem ser unicos.");
    }

    const participants = teamIds.slice();
    if (participants.length % 2 === 1) {
      participants.push(null);
    }

    const rounds = [];
    const count = participants.length;

    for (let roundIndex = 0; roundIndex < count - 1; roundIndex += 1) {
      const matches = [];
      for (let index = 0; index < count / 2; index += 1) {
        const homeTeamId = participants[index];
        const awayTeamId = participants[count - 1 - index];
        if (homeTeamId !== null && awayTeamId !== null) {
          matches.push({ homeTeamId, awayTeamId, leg: 1 });
        }
      }
      rounds.push(matches);
      const fixed = participants[0];
      const rotating = participants.slice(1);
      rotating.unshift(rotating.pop());
      participants.splice(0, participants.length, fixed, ...rotating);
    }

    if (doubleRound) {
      const returnRounds = rounds.map((round, roundIndex) =>
        round.map((match) => ({
          homeTeamId: match.awayTeamId,
          awayTeamId: match.homeTeamId,
          leg: roundIndex + 2
        }))
      );
      return rounds.concat(returnRounds);
    }

    return rounds;
  }

  function validateGroupFormat(teamIds, groupCount) {
    if (!Array.isArray(teamIds)) {
      throw new TypeError("Informe os times.");
    }
    if (groupCount !== 4 && groupCount !== 8) {
      throw new Error("A fase de grupos suporta apenas 4 ou 8 grupos.");
    }

    const minimum = groupCount === 4 ? 12 : 24;
    if (teamIds.length < minimum) {
      throw new Error("O formato exige no minimo " + minimum + " times.");
    }
    if (teamIds.length < groupCount * 3) {
      throw new Error("Cada grupo exige pelo menos tres times.");
    }
    if (new Set(teamIds).size !== teamIds.length) {
      throw new TypeError("Os identificadores dos times devem ser unicos.");
    }

    return true;
  }

  function distributeGroups(teamIds, groupCount, options = {}) {
    validateGroupFormat(teamIds, groupCount);

    const seed = options.seed ?? 1;
    const shuffled = seededShuffle(teamIds, seed);
    const groups = Array.from({ length: groupCount }, (_, index) => ({
      id: String.fromCharCode(65 + index),
      teamIds: []
    }));

    for (let index = 0; index < shuffled.length; index += 1) {
      groups[index % groupCount].teamIds.push(shuffled[index]);
    }

    return Object.freeze(groups.map((group) =>
      Object.freeze({
        id: group.id,
        teamIds: Object.freeze(group.teamIds)
      })
    ));
  }

  function hybridCrossings(groupCount) {
    if (groupCount === 4) {
      return Object.freeze([
        Object.freeze(["A", "B", "A1", "B2"]),
        Object.freeze(["B", "A", "B1", "A2"]),
        Object.freeze(["C", "D", "C1", "D2"]),
        Object.freeze(["D", "C", "D1", "C2"])
      ]);
    }
    if (groupCount === 8) {
      return Object.freeze([
        Object.freeze(["A", "B", "A1", "B2"]),
        Object.freeze(["B", "A", "B1", "A2"]),
        Object.freeze(["C", "D", "C1", "D2"]),
        Object.freeze(["D", "C", "D1", "C2"]),
        Object.freeze(["E", "F", "E1", "F2"]),
        Object.freeze(["F", "E", "F1", "E2"]),
        Object.freeze(["G", "H", "G1", "H2"]),
        Object.freeze(["H", "G", "H1", "H2"])
      ]);
    }
    throw new Error("Formato hibrido suporta apenas 4 ou 8 grupos.");
  }

  function buildKnockout(teamIds, options = {}) {
    if (!Array.isArray(teamIds) || teamIds.length < 2) {
      throw new TypeError("Mata-mata aceita no minimo dois times.");
    }
    if (new Set(teamIds).size !== teamIds.length) {
      throw new TypeError("Os identificadores dos times devem ser unicos.");
    }

    const ordered = seededShuffle(teamIds, options.seed ?? 1);
    const bracketSize = 1 << Math.ceil(Math.log2(teamIds.length));
    const firstRound = [];
    const firstRoundMatchCount = teamIds.length - bracketSize / 2;
    let cursor = 0;
    for (let index = 0; index < firstRoundMatchCount; index += 1) {
      firstRound.push({
        homeTeamId: ordered[cursor],
        awayTeamId: ordered[cursor + 1],
        bye: false
      });
      cursor += 2;
    }
    for (let index = 0; index < bracketSize - teamIds.length; index += 1) {
      firstRound.push({
        homeTeamId: ordered[cursor],
        awayTeamId: null,
        bye: true
      });
      cursor += 1;
    }

    return {
      bracketSize,
      byes: bracketSize - teamIds.length,
      rounds: [firstRound],
      thirdPlaceMatch: options.thirdPlaceMatch !== false
        ? { enabled: true, homeTeamId: null, awayTeamId: null }
        : { enabled: false, homeTeamId: null, awayTeamId: null }
    };
  }

  return Object.freeze({
    validateScore,
    calculateStandings,
    sortStandings,
    generateRoundRobin,
    validateGroupFormat,
    distributeGroups,
    hybridCrossings,
    buildKnockout
  });
});
