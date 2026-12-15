(function (root, factory) {
  "use strict";

  const lifecycle = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = lifecycle;
  }
  root.ArenaLifecycle = lifecycle;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const formatLabels = Object.freeze({
    round_robin: "Pontos corridos",
    groups: "Fase de grupos",
    knockout: "Mata-mata",
    hybrid: "Grupos e mata-mata"
  });

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function buildSystemLimitNotice(championships) {
    if (!Array.isArray(championships)) {
      throw new TypeError("A lista de campeonatos é obrigatória.");
    }
    const count = championships.length;
    if (count < 10) {
      return `Limite global: ${count} de 10 campeonatos. Se o limite for atingido antes de salvar, o campeonato encerrado mais antigo pela data de atualização será removido automaticamente, sem nova confirmação.`;
    }
    const hasClosedChampionship = championships.some((championship) =>
      championship.status === "closed");
    return hasClosedChampionship
      ? "Limite global atingido (10 campeonatos). Ao salvar, o campeonato encerrado mais antigo pela data de atualização será removido automaticamente, sem nova confirmação."
      : "Limite global atingido (10 campeonatos). Como todos estão ativos, a criação será bloqueada.";
  }

  function buildPrintSummary(championship, participants, matches, rules) {
    if (!championship || !Array.isArray(participants) || !Array.isArray(matches) || !rules) {
      throw new TypeError("Dados insuficientes para gerar o resumo.");
    }

    const escape = escapeHtml;
    const participantById = new Map(participants.map((participant) => [participant.id, participant]));
    const participantName = (id) => participantById.get(id)?.name || "Time não disponível";
    const matchLabel = (match) => {
      if (match.status === "bye") {
        return `Folga — ${escape(participantName(match.homeParticipantId || match.awayParticipantId))}`;
      }
      if (match.status !== "played") {
        return `${escape(participantName(match.homeParticipantId))} x ${escape(participantName(match.awayParticipantId))} — A disputar`;
      }
      const penalties = match.penaltyHome === null || match.penaltyHome === undefined
        ? ""
        : ` (pênaltis ${match.penaltyHome}–${match.penaltyAway})`;
      return `${escape(participantName(match.homeParticipantId))} ${match.homeGoals}–${match.awayGoals}${penalties} ${escape(participantName(match.awayParticipantId))}`;
    };
    const sortedMatches = matches.slice().sort((left, right) =>
      left.roundNumber - right.roundNumber || left.matchOrder - right.matchOrder);
    const matchRows = sortedMatches.length
      ? `<ol class="print-fixtures">${sortedMatches.map((match) => `<li>
          <strong>${match.matchType === "third_place" ? "Disputa pelo terceiro lugar" : `Rodada ${match.roundNumber}`}${match.groupId ? ` · Grupo ${escape(match.groupId)}` : ""}</strong>
          <span>${matchLabel(match)}</span>
          ${match.playedAt ? `<time datetime="${escape(match.playedAt)}">${escape(match.playedAt)}</time>` : ""}
        </li>`).join("")}</ol>`
      : "<p>Nenhuma partida registrada.</p>";

    const renderStandings = (teamRows, label) => `<section class="print-section">
      <h2>${label === "all" ? "Classificação geral" : `Grupo ${escape(label)}`}</h2>
      ${teamRows.length
        ? `<table><thead><tr><th>Pos.</th><th>Time</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead>
          <tbody>${teamRows.map((row, index) => `<tr>
            <th>${index + 1}</th><td>${escape(participantName(row.teamId))}</td>
            <td>${row.points}</td><td>${row.played}</td><td>${row.wins}</td><td>${row.draws}</td>
            <td>${row.losses}</td><td>${row.goalsFor}</td><td>${row.goalsAgainst}</td><td>${row.goalDifference}</td>
          </tr>`).join("")}</tbody></table>`
        : "<p>Classificação sem resultados disponíveis.</p>"}
    </section>`;

    let standings = "";
    let overallStandings = [];
    let hasOverallResults = false;
    if (["round_robin", "groups", "hybrid"].includes(championship.format)) {
      const groupIds = Array.from(new Set(participants
        .map((participant) => participant.groupId)
        .filter(Boolean))).sort();
      if (groupIds.length) {
        standings = groupIds.map((groupId) => {
          const ids = participants.filter((participant) => participant.groupId === groupId)
            .map((participant) => participant.id);
          const results = matches.filter((match) =>
            match.status === "played" && match.groupId === groupId
          ).map((match) => ({
            realized: true,
            homeTeamId: match.homeParticipantId,
            awayTeamId: match.awayParticipantId,
            homeGoals: match.homeGoals,
            awayGoals: match.awayGoals
          }));
          const rows = results.length
            ? rules.sortStandings(ids, results, { seed: championship.random_seed })
            : rules.calculateStandings(ids, results);
          return renderStandings(rows, groupId);
        }).join("");
      } else {
        const ids = participants.map((participant) => participant.id);
        const results = matches.filter((match) =>
          match.status === "played" && match.matchType === "league"
        ).map((match) => ({
          realized: true,
          homeTeamId: match.homeParticipantId,
          awayTeamId: match.awayParticipantId,
          homeGoals: match.homeGoals,
          awayGoals: match.awayGoals
        }));
        hasOverallResults = results.length > 0;
        overallStandings = results.length
          ? rules.sortStandings(ids, results, { seed: championship.random_seed })
          : rules.calculateStandings(ids, results);
        standings = renderStandings(overallStandings, "all");
      }
    }

    const knockoutMatches = sortedMatches.filter((match) =>
      match.matchType === "knockout" && match.status === "played");
    const finalRound = knockoutMatches.reduce((highest, match) =>
      Math.max(highest, match.roundNumber), 0);
    const final = knockoutMatches.filter((match) => match.roundNumber === finalRound);
    const finalMatch = final.length === 1 ? final[0] : null;
    let championId = null;
    let runnerUpId = null;
    if (finalMatch) {
      if (finalMatch.homeGoals > finalMatch.awayGoals) {
        championId = finalMatch.homeParticipantId;
        runnerUpId = finalMatch.awayParticipantId;
      } else if (finalMatch.awayGoals > finalMatch.homeGoals) {
        championId = finalMatch.awayParticipantId;
        runnerUpId = finalMatch.homeParticipantId;
      } else if (finalMatch.penaltyHome !== null && finalMatch.penaltyHome !== undefined
        && finalMatch.penaltyHome !== finalMatch.penaltyAway) {
        championId = finalMatch.penaltyHome > finalMatch.penaltyAway
          ? finalMatch.homeParticipantId
          : finalMatch.awayParticipantId;
        runnerUpId = championId === finalMatch.homeParticipantId
          ? finalMatch.awayParticipantId
          : finalMatch.homeParticipantId;
      }
    }
    let champion = championId ? participantName(championId) : null;
    let runnerUp = runnerUpId ? participantName(runnerUpId) : null;
    if (!champion && championship.status === "closed"
      && championship.format === "round_robin" && hasOverallResults
      && overallStandings.length > 0) {
      champion = participantName(overallStandings[0].teamId);
      runnerUp = overallStandings.length > 1
        ? participantName(overallStandings[1].teamId)
        : null;
    }
    const placements = champion
      ? `<section class="print-section"><h2>Colocações</h2><ol>
          <li>Campeão: ${escape(champion)}</li>
          <li>Vice-campeão: ${escape(runnerUp)}</li>
        </ol></section>`
      : "";
    const teamRows = participants.map((participant) => `<li>
      ${participant.shieldUrl
        ? `<img src="${escape(participant.shieldUrl)}" alt="" width="40" height="40">`
        : ""}
      <span>${escape(participant.name)}${participant.groupId ? ` — Grupo ${escape(participant.groupId)}` : ""}</span>
    </li>`).join("");
    const format = formatLabels[championship.format] || "Não informado";

    return `<article class="print-summary">
      <div class="print-toolbar screen-only">
        <button class="button" type="button" data-action="repeat-print">Imprimir ou salvar em PDF</button>
        <button class="button button-quiet" type="button" data-action="exit-print">Voltar ao campeonato</button>
        <p>Se a janela de impressão não abrir automaticamente, use o botão para tentar novamente.</p>
      </div>
      <header class="print-heading">
        <p>Resumo do campeonato</p>
        <h1>${escape(championship.name)}</h1>
        <p>${escape(format)} · ${championship.status === "closed" ? "Encerrado" : "Em andamento"}</p>
      </header>
      ${championship.description ? `<p>${escape(championship.description)}</p>` : ""}
      <section class="print-section">
        <h2>Times participantes (${participants.length})</h2>
        ${participants.length ? `<ul class="print-teams">${teamRows}</ul>` : "<p>Nenhum participante disponível.</p>"}
      </section>
      ${placements}
      ${standings}
      <section class="print-section">
        <h2>Partidas e resultados</h2>
        ${matchRows}
      </section>
      <footer class="print-footer">Gerado sob demanda · Arena Fut Amigos</footer>
    </article>`;
  }

  return Object.freeze({ buildSystemLimitNotice, buildPrintSummary });
});
