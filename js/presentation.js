(function (root, factory) {
  "use strict";

  const presentation = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = presentation;
  }
  root.ArenaPresentation = presentation;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FORMAT_LABELS = Object.freeze({
    round_robin: "Pontos corridos",
    groups: "Fase de grupos",
    knockout: "Mata-mata",
    hybrid: "Grupos e mata-mata"
  });

  function sortChampionships(championships) {
    const active = [];
    const closed = [];

    for (const championship of championships ?? []) {
      if (championship && championship.status === "closed") {
        closed.push(championship);
      } else if (championship) {
        active.push(championship);
      }
    }

    const newestFirst = (left, right) =>
      new Date(right.updated_at || right.created_at || 0) -
      new Date(left.updated_at || left.created_at || 0);

    active.sort(newestFirst);
    closed.sort(newestFirst);
    return { active, closed };
  }

  function formatLabel(format) {
    return FORMAT_LABELS[format] || "Não informado";
  }

  function buildPreview(format, teamIds, options = {}) {
    if (!Array.isArray(teamIds) || new Set(teamIds).size !== teamIds.length) {
      throw new TypeError("Selecione times diferentes.");
    }

    if (format === "round_robin") {
      const rounds = options.doubleRound
        ? options.rules.generateRoundRobin(teamIds, true)
        : options.rules.generateRoundRobin(teamIds);
      return Object.freeze({ format, rounds, matchCount: rounds.flat().length });
    }

    if (format === "groups") {
      const groupCount = options.groupCount;
      options.rules.validateGroupFormat(teamIds, groupCount);
      const groups = options.rules.distributeGroups(teamIds, groupCount, {
        seed: options.seed
      });
      return Object.freeze({ format, groups });
    }

    if (format === "knockout") {
      const bracket = options.rules.buildKnockout(teamIds, {
        seed: options.seed,
        thirdPlaceMatch: true
      });
      return Object.freeze({ format, bracket });
    }

    if (format === "hybrid") {
      const groupCount = options.groupCount;
      options.rules.validateGroupFormat(teamIds, groupCount);
      return Object.freeze({
        format,
        groups: options.rules.distributeGroups(teamIds, groupCount, {
          seed: options.seed
        }),
        crossings: options.rules.hybridCrossings(groupCount)
      });
    }

    throw new Error("Selecione um formato de campeonato.");
  }

  return Object.freeze({
    FORMAT_LABELS,
    sortChampionships,
    formatLabel,
    buildPreview
  });
});
