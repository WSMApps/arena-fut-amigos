(function () {
  "use strict";

  const content = document.getElementById("app-content");
  const environmentStatus = document.getElementById("environment-status");
  const globalFeedback = document.getElementById("global-feedback");
  const championshipMenuSlot = document.getElementById("championship-menu-slot");
  const loginButton = document.getElementById("email-login");
  const logoutButton = document.getElementById("email-logout");
  const config = window.ArenaConfig;
  const state = {
    championships: [],
    teams: [],
    participantCounts: {},
    detail: {
      id: null,
      status: "idle",
      participants: [],
      matches: [],
      permissions: {},
      permissionsError: false
    },
    detailRequestId: 0,
    printing: false,
    adminAction: "",
    dataStatus: "loading",
    catalogStatus: "loading",
    configured: false,
    client: null,
    auth: null,
    authMode: "sign-in",
    authEmail: "",
    authMessage: "",
    authMessageType: "status",
    authBusy: false,
    signedIn: false,
    authStatus: "unavailable",
    saving: false,
    currentStep: 1,
    draft: {
      name: "",
      description: "",
      format: "",
      groupCount: "4",
      doubleRound: false,
      selectedTeamIds: [],
      customTeams: [],
      teamSearch: ""
    },
    formMessage: ""
  };

  const formatChoices = [
    {
      id: "round_robin",
      name: "Pontos corridos",
      detail: "No mínimo 3 times; turno único ou ida e volta."
    },
    {
      id: "groups",
      name: "Fase de grupos",
      detail: "4 grupos a partir de 12 times ou 8 grupos a partir de 24."
    },
    {
      id: "knockout",
      name: "Mata-mata",
      detail: "No mínimo 2 times, com folgas automáticas quando necessário."
    },
    {
      id: "hybrid",
      name: "Grupos e mata-mata",
      detail: "Grupos de 4 ou 8 e cruzamentos fixos para a fase eliminatória."
    }
  ];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "\"": "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function currentRoute() {
    const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    if (parts[0] === "rules") {
      return { page: "rules" };
    }
    if (parts[0] === "create") {
      return { page: "create" };
    }
    if (parts[0] === "championship" && parts[1]) {
      let id = parts[1];
      try {
        id = decodeURIComponent(id);
      } catch {
        return { page: "not-found" };
      }
      return { page: "championship", id, view: parts[2] || null };
    }
    return parts.length === 0 ? { page: "home" } : { page: "not-found" };
  }

  function updateNavigation(page) {
    const activePage = page === "championship" || page === "not-found" ? "home" : page;
    document.querySelectorAll("[data-nav]").forEach((link) => {
      if (link.dataset.nav === activePage) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function announce(message) {
    globalFeedback.textContent = "";
    window.setTimeout(() => {
      globalFeedback.textContent = message;
    }, 20);
  }

  function setEnvironmentStatus(message, stateName) {
    environmentStatus.textContent = message;
    if (stateName) {
      environmentStatus.dataset.state = stateName;
    } else {
      delete environmentStatus.dataset.state;
    }
  }

  function formatDate(value) {
    if (!value) {
      return "Não disponível";
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Não disponível"
      : new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" }).format(date);
  }

  function getConnectionNotice() {
    if (state.dataStatus === "error") {
      return `<aside class="notice notice-error" role="status">
        <h2>Não foi possível carregar os campeonatos</h2>
        <p>Confirme a configuração, aplique as migrações 001–004 e verifique as permissões de leitura antes de tentar novamente.</p>
        <button class="button button-small" type="button" data-action="reload-data">Tentar novamente</button>
      </aside>`;
    }
    if (!state.configured) {
      return `<aside class="notice" role="note">
        <h2>Dados públicos ainda não conectados</h2>
        <p>O Supabase não está configurado neste ambiente. Não exibimos campeonatos ou times de demonstração.</p>
      </aside>`;
    }
    if (state.dataStatus === "loading") {
      return `<p class="notice" role="status">Carregando dados públicos…</p>`;
    }
    return "";
  }

  function championshipCard(championship) {
    const statusName = championship.status === "closed" ? "Encerrado" : "Em andamento";
    const id = encodeURIComponent(championship.id);
    const participantCount = state.participantCounts[championship.id];
    return `<article class="championship-card">
      <span class="status-pill">${escapeHtml(statusName)}</span>
      <h3>${escapeHtml(championship.name || "Campeonato sem nome")}</h3>
      <p class="card-meta">
        <span>${escapeHtml(window.ArenaPresentation.formatLabel(championship.format))}</span>
        <span aria-hidden="true">·</span>
        <span>Times: ${participantCount === undefined ? "não disponíveis" : participantCount}</span>
      </p>
      <p class="card-meta">Atualizado em ${escapeHtml(formatDate(championship.updated_at || championship.created_at))}</p>
      <a class="card-link" href="#/championship/${id}">Abrir campeonato <span aria-hidden="true">→</span></a>
    </article>`;
  }

  function renderChampionshipList(title, championships, emptyMessage) {
    if (championships.length === 0) {
      return `<section class="content-section" aria-labelledby="${title === "Em andamento" ? "active-heading" : "closed-heading"}">
        <div class="section-heading">
          <h2 id="${title === "Em andamento" ? "active-heading" : "closed-heading"}">${escapeHtml(title)}</h2>
        </div>
        <div class="empty-state">
          <h3>Nenhum campeonato ${title === "Em andamento" ? "em andamento" : "encerrado"}</h3>
          <p>${escapeHtml(emptyMessage)}</p>
        </div>
      </section>`;
    }

    const headingId = title === "Em andamento" ? "active-heading" : "closed-heading";
    return `<section class="content-section" aria-labelledby="${headingId}">
      <div class="section-heading"><h2 id="${headingId}">${escapeHtml(title)}</h2></div>
      <div class="card-grid">${championships.map(championshipCard).join("")}</div>
    </section>`;
  }

  function renderHome() {
    const lists = window.ArenaPresentation.sortChampionships(state.championships);
    const emptyMessage = state.configured
      ? "Quando campeonatos públicos forem publicados, eles aparecerão aqui."
      : "Configure o acesso aos dados públicos para consultar campeonatos reais.";
    const listContent = state.dataStatus === "ready" || state.dataStatus === "unavailable"
      ? `${renderChampionshipList("Em andamento", lists.active, emptyMessage)}
         ${renderChampionshipList("Encerrados", lists.closed, emptyMessage)}`
      : "";

    return `${getConnectionNotice()}
      <section class="hero" aria-labelledby="home-title">
        <div class="hero-copy">
          <p class="eyebrow">Organize a competição, acompanhe cada rodada</p>
          <h1 id="home-title" tabindex="-1">Campeonatos de futebol de videogame, em um só lugar.</h1>
          <p>Consulte competições e resultados publicados ou prepare uma revisão das regras antes de criar um campeonato.</p>
        </div>
        <div class="hero-actions">
          <a class="button" href="#/create">Preparar campeonato</a>
          <a class="button button-quiet" href="#/rules">Consultar regras</a>
        </div>
      </section>
      ${listContent}`;
  }

  function renderRules() {
    return `<header class="page-heading">
        <p class="eyebrow">Informação pública</p>
        <h1 id="rules-title" tabindex="-1">Regras dos campeonatos</h1>
        <p>Consulte formatos, mínimos de participação, classificação e organização das partidas.</p>
      </header>
      <div class="rules-grid">
        <section class="rules-card" aria-labelledby="league-rules">
          <h2 id="league-rules">Pontos corridos</h2>
          <ul>
            <li>Participam pelo menos 3 times.</li>
            <li>As partidas podem ser em turno único ou ida e volta.</li>
            <li>Vitória vale 3 pontos; empate, 1; derrota, 0.</li>
            <li>O desempate considera vitórias, saldo de gols, gols marcados e confronto direto. Empates persistentes são resolvidos por sorteio automático.</li>
          </ul>
        </section>
        <section class="rules-card" aria-labelledby="group-rules">
          <h2 id="group-rules">Fase de grupos</h2>
          <ul>
            <li>4 grupos exigem pelo menos 12 times; 8 grupos exigem pelo menos 24.</li>
            <li>Cada grupo tem ao menos 3 times e os dois melhores avançam.</li>
            <li>A distribuição é sorteada de forma equilibrada antes da confirmação e pode ser ajustada antes de confirmar.</li>
            <li>As partidas podem ser em turno único ou ida e volta. A classificação usa os critérios de pontos corridos.</li>
            <li>Com três ou mais times ainda empatados, compara-se somente o grupo de times empatados; persistindo o empate, há sorteio automático.</li>
          </ul>
        </section>
        <section class="rules-card" aria-labelledby="knockout-rules">
          <h2 id="knockout-rules">Mata-mata</h2>
          <ul>
            <li>Participam pelo menos 2 times e cada rodada é disputada em confronto único.</li>
            <li>Chaves desequilibradas recebem folgas automáticas. Quando há classificação anterior, a prioridade é o desempenho; sem classificação anterior, as folgas são sorteadas.</li>
            <li>Há disputa pelo terceiro lugar.</li>
            <li>Empates são decididos no videogame por prorrogação e pênaltis; o site registra o placar da partida separado do placar de pênaltis.</li>
          </ul>
        </section>
        <section class="rules-card" aria-labelledby="hybrid-rules">
          <h2 id="hybrid-rules">Cruzamentos híbridos</h2>
          <ul>
            <li>Com 4 grupos: A1 x B2, B1 x A2, C1 x D2 e D1 x C2.</li>
            <li>Com 8 grupos, o mesmo padrão se aplica aos pares A-B, C-D, E-F e G-H.</li>
            <li>Não há novo sorteio dos cruzamentos depois da fase de grupos.</li>
          </ul>
        </section>
        <section class="rules-card" aria-labelledby="results-rules">
          <h2 id="results-rules">Partidas e resultados</h2>
          <ul>
            <li>Uma partida concluída recebe os gols de cada time; a data é opcional.</li>
            <li>Na eliminatória, o placar de pênaltis é informado separadamente quando necessário.</li>
            <li>Os pontos e as estatísticas são atualizados a partir dos resultados válidos.</li>
          </ul>
        </section>
      </div>
      <div class="button-row content-section">
        <a class="button" href="#/create">Preparar campeonato</a>
        <a class="button button-quiet" href="#/">Voltar ao início</a>
      </div>`;
  }

  function selectedTeams() {
    const selected = new Set(state.draft.selectedTeamIds);
    return allTeams().filter((team) => selected.has(team.id));
  }

  function allTeams() {
    return state.teams.concat(state.draft.customTeams);
  }

  function teamName(teamId) {
    const team = allTeams().find((item) => item.id === teamId);
    return team ? team.name : "Time não disponível";
  }

  function getDraftPreview() {
    if (state.draft.seed === undefined) {
      const seedValues = new Uint32Array(1);
      state.draft.seed = window.crypto && typeof window.crypto.getRandomValues === "function"
        ? window.crypto.getRandomValues(seedValues)[0]
        : Date.now() >>> 0;
    }
    return window.ArenaPresentation.buildPreview(
      state.draft.format,
      state.draft.selectedTeamIds,
      {
        rules: window.ArenaRules,
        groupCount: Number(state.draft.groupCount),
        doubleRound: state.draft.doubleRound,
        seed: state.draft.seed
      }
    );
  }

  function renderPreviewStructure(preview) {
    if (preview.format === "round_robin") {
      return `<section class="preview-structure" aria-labelledby="preview-structure-title">
        <h3 id="preview-structure-title">Estrutura de partidas</h3>
        <p>${preview.rounds.length} rodadas, ${preview.matchCount} partidas${state.draft.doubleRound ? " em ida e volta" : ""}.</p>
      </section>`;
    }

    if (preview.format === "groups" || preview.format === "hybrid") {
      const groupIds = preview.groups.map((group) => group.id);
      const initialGroupByTeam = new Map();
      preview.groups.forEach((group) => {
        group.teamIds.forEach((teamId) => initialGroupByTeam.set(teamId, group.id));
      });
      if (!state.draft.groupAssignments) {
        state.draft.groupAssignments = {};
      }
      state.draft.selectedTeamIds.forEach((teamId) => {
        if (!groupIds.includes(state.draft.groupAssignments[teamId])) {
          state.draft.groupAssignments[teamId] = initialGroupByTeam.get(teamId);
        }
      });
      Object.keys(state.draft.groupAssignments).forEach((teamId) => {
        if (!state.draft.selectedTeamIds.includes(teamId)) {
          delete state.draft.groupAssignments[teamId];
        }
      });
      const assignedGroups = groupIds.map((groupId) => {
        const groupTeams = state.draft.selectedTeamIds.filter(
          (teamId) => state.draft.groupAssignments[teamId] === groupId
        );
        return `<li><strong>Grupo ${escapeHtml(groupId)}:</strong> ${
          groupTeams.map((id) => escapeHtml(teamName(id))).join(", ") || "Sem times"
        }</li>`;
      }).join("");
      const groupsBelowMinimum = groupIds.filter((groupId) =>
        state.draft.selectedTeamIds.filter(
          (teamId) => state.draft.groupAssignments[teamId] === groupId
        ).length < 3
      );
      const balanceWarning = groupsBelowMinimum.length > 0
        ? `<p class="notice notice-warning" role="status">Cada grupo precisa manter pelo menos 3 times. Ajuste a distribuição antes de continuar.</p>`
        : "";
      const teamAssignments = state.draft.selectedTeamIds.map((teamId) =>
        `<label class="field group-assignment">
          <span>Grupo de ${escapeHtml(teamName(teamId))}</span>
          <select name="groupAssignment" data-team-id="${escapeHtml(teamId)}" aria-label="Grupo de ${escapeHtml(teamName(teamId))}">
            ${groupIds.map((groupId) =>
              `<option value="${escapeHtml(groupId)}"${
                state.draft.groupAssignments[teamId] === groupId ? " selected" : ""
              }>Grupo ${escapeHtml(groupId)}</option>`
            ).join("")}
          </select>
        </label>`
      ).join("");
      const crossings = preview.format === "hybrid"
        ? `<h3>Cruzamentos previstos</h3><ul>${preview.crossings.map((item) =>
          `<li>${escapeHtml(item[2])} x ${escapeHtml(item[3])}</li>`
        ).join("")}</ul>`
        : "";
      return `<section class="preview-structure" aria-labelledby="preview-structure-title">
        <h3 id="preview-structure-title">Distribuição de revisão</h3>
        <p>Prévia sorteada e equilibrada. Você pode ajustar a distribuição antes de confirmar.</p>
        <ul>${assignedGroups}</ul>
        ${balanceWarning}
        <fieldset class="field">
          <legend>Ajustar grupos</legend>
          ${teamAssignments}
        </fieldset>
        ${crossings}
      </section>`;
    }

    return `<section class="preview-structure" aria-labelledby="preview-structure-title">
      <h3 id="preview-structure-title">Primeira rodada da chave</h3>
      <ul>${preview.bracket.rounds[0].map((match) =>
        `<li>${escapeHtml(teamName(match.homeTeamId))} x ${escapeHtml(teamName(match.awayTeamId))}${
          match.bye ? " — folga automática" : ""
        }</li>`
      ).join("")}</ul>
      <p>${preview.bracket.byes} folgas e disputa pelo terceiro lugar prevista.</p>
    </section>`;
  }

  function renderPreview() {
    try {
      return renderPreviewStructure(getDraftPreview());
    } catch (error) {
      return `<aside class="notice notice-warning" role="note">
        <h3>Prévia ainda indisponível</h3>
        <p>${escapeHtml(error.message)}</p>
        ${state.teams.length === 0
          ? "<p>Nenhum time do catálogo público foi carregado. Não incluímos times de demonstração.</p>"
          : ""}
      </aside>`;
    }
  }

  function renderTeamChoices() {
    const selected = new Set(state.draft.selectedTeamIds);
    const choices = allTeams().map((team) => `<label class="team-option" data-name="${escapeHtml(team.name.toLocaleLowerCase("pt-BR"))}">
      <input type="checkbox" name="teamIds" value="${escapeHtml(team.id)}"${selected.has(team.id) ? " checked" : ""}>
      <span class="team-option-content">${
        team.shieldUrl
          ? `<img class="team-option-shield" src="${escapeHtml(team.shieldUrl)}" alt="" loading="lazy" decoding="async">`
          : ""
      }<span>${escapeHtml(team.name)}${team.source === "custom" ? " — personalizado" : ""}</span></span>
    </label>`).join("");
    let catalogMessage = "";
    if (state.catalogStatus === "loading") {
      catalogMessage = `<p role="status">Carregando o catálogo público de times…</p>`;
    } else if (state.catalogStatus === "error") {
      catalogMessage = `<p class="notice notice-error">Não foi possível consultar o catálogo público. Você ainda pode adicionar times personalizados sem escudo.</p>`;
    } else if (!state.configured || state.teams.length === 0) {
      catalogMessage = `<p class="notice">O catálogo oficial ainda não está disponível. Nenhum time ou escudo de demonstração foi incluído.</p>`;
    }

    return `${catalogMessage}
      <label class="field" for="team-search">
        <span>Pesquisar times</span>
        <input id="team-search" class="team-search" type="search" autocomplete="off" placeholder="Digite o nome de um time">
      </label>
      ${choices
        ? `<div id="team-list" class="team-list" aria-label="Times disponíveis">${choices}</div>`
        : `<p class="empty-state">Nenhum time disponível para seleção.</p>`}
      <p id="team-results" class="selected-count" aria-live="polite"></p>
      <div class="custom-team-entry">
        <label class="field" for="custom-team-name">
          <span>Adicionar time personalizado</span>
          <input id="custom-team-name" name="customTeamName" type="text" autocomplete="off"
            aria-describedby="custom-team-hint">
          <small id="custom-team-hint">O escudo é opcional e poderá ser configurado quando o processamento estiver disponível.</small>
        </label>
        <button class="button button-quiet" type="button" data-action="add-custom-team">Adicionar time</button>
      </div>`;
  }

  function renderEmailAuth() {
    const mode = state.authMode;
    const updatePassword = mode === "update-password";
    const needsPassword = mode === "sign-in" || mode === "sign-up" || updatePassword;
    const title = mode === "sign-up"
      ? "Criar conta"
      : mode === "recover"
        ? "Redefinir senha"
        : updatePassword
          ? "Definir nova senha"
          : "Entrar com e-mail";
    const description = mode === "sign-up"
      ? "Crie uma conta para preparar e gerenciar campeonatos."
      : mode === "recover"
        ? "Informe seu e-mail para receber um link de redefinição de senha."
        : updatePassword
          ? "Escolha uma nova senha para sua conta."
          : "Entre com seu e-mail e senha para continuar.";
    const passwordAutocomplete = mode === "sign-up" || updatePassword
      ? "new-password"
      : "current-password";
    const message = state.authMessage
      ? `<p class="notice ${state.authMessageType === "error" ? "notice-error" : "notice-success"}"
          role="${state.authMessageType === "error" ? "alert" : "status"}">${escapeHtml(state.authMessage)}</p>`
      : "";
    const emailField = updatePassword
      ? ""
      : `<div class="field">
          <label for="auth-email">E-mail</label>
          <input id="auth-email" name="email" type="email" required autocomplete="email"
            value="${escapeHtml(state.authEmail)}">
        </div>`;
    const passwordFields = needsPassword
      ? `<div class="field">
          <label for="auth-password">Senha</label>
          <input id="auth-password" name="password" type="password" required
            autocomplete="${passwordAutocomplete}">
        </div>
        ${mode === "sign-up" || updatePassword
          ? `<div class="field">
              <label for="auth-password-confirm">Confirmar senha</label>
              <input id="auth-password-confirm" name="passwordConfirm" type="password"
                required autocomplete="new-password">
            </div>`
          : ""}`
      : "";
    const authLinks = mode === "sign-in"
      ? `<div class="auth-links">
          <button class="auth-link" type="button" data-auth-mode="sign-up">Criar conta</button>
          <button class="auth-link" type="button" data-auth-mode="recover">Esqueci a senha</button>
        </div>`
      : mode === "update-password"
        ? ""
        : `<div class="auth-links">
            <button class="auth-link" type="button" data-auth-mode="sign-in">Voltar para entrar</button>
          </div>`;
    const submitLabel = mode === "sign-up"
      ? "Criar conta"
      : mode === "recover"
        ? "Enviar link de redefinição"
        : updatePassword
          ? "Salvar nova senha"
          : "Entrar";

    return `<section class="auth-panel panel" aria-labelledby="create-auth-title">
      <h1 id="create-auth-title" tabindex="-1">${title}</h1>
      <p>${description}</p>
      ${message}
      <form id="auth-form" class="auth-form">
        ${emailField}
        ${passwordFields}
        <button class="button" type="submit" ${state.authBusy ? "disabled" : ""}>
          ${state.authBusy ? "Aguarde…" : submitLabel}
        </button>
      </form>
      ${authLinks}
    </section>`;
  }

  function renderCreateStep() {
    if (state.configured && state.authStatus === "checking") {
      return `<section class="empty-state" aria-labelledby="create-auth-title">
        <h1 id="create-auth-title" tabindex="-1">Verificando sua sessão</h1>
        <p role="status">Aguarde enquanto confirmamos sua autenticação.</p>
      </section>`;
    }
    if (state.authMode === "update-password" || (state.configured && !state.signedIn)) {
      return renderEmailAuth();
    }

    const step = state.currentStep;
    const format = formatChoices.find((choice) => choice.id === state.draft.format);
    const selected = selectedTeams();
    const progress = ["Dados", "Formato", "Times", "Revisão"].map((label, index) =>
      `<li${index + 1 === step ? ' aria-current="step"' : ""}>${index + 1}. ${label}</li>`
    ).join("");
    const message = state.formMessage
      ? `<p class="notice notice-error" role="alert">${escapeHtml(state.formMessage)}</p>`
      : "";
    const persistNotice = !state.configured
      ? `<aside id="create-persistence-notice" class="notice notice-warning" role="note">
          <h3>Configuração necessária para publicar</h3>
          <p>Você pode revisar a estrutura, mas ainda não há conexão com o Supabase. Nenhum dado será salvo ou publicado até configurar o ambiente.</p>
        </aside>`
      : "";
    const limitNotice = state.configured && state.dataStatus === "ready"
      ? `<aside class="notice notice-warning" role="note">
          <h3>Limite global de campeonatos</h3>
          <p>${escapeHtml(window.ArenaLifecycle.buildSystemLimitNotice(state.championships))}</p>
        </aside>`
      : state.configured && state.dataStatus === "loading"
        ? `<p class="notice" role="status">Consultando o limite global de campeonatos…</p>`
        : state.configured
          ? `<p class="notice notice-warning" role="status">Não foi possível consultar o limite atual. A criação ainda será validada pelo Supabase.</p>`
      : "";

    let panel;
    if (step === 1) {
      panel = `<h2 id="step-title">1. Identificação</h2>
        <div class="field">
          <label for="championship-name">Nome do campeonato <span aria-hidden="true">*</span></label>
          <input id="championship-name" name="name" type="text" required
            autocomplete="off" value="${escapeHtml(state.draft.name)}"
            aria-describedby="name-hint">
          <small id="name-hint">Obrigatório.</small>
        </div>
        <div class="field">
          <label for="championship-description">Descrição <span class="field-hint">(opcional)</span></label>
          <textarea id="championship-description" name="description"
            aria-describedby="description-hint">${escapeHtml(state.draft.description)}</textarea>
          <small id="description-hint">Você pode deixar este campo em branco.</small>
        </div>
        ${message}
        <div class="button-row"><button class="button" type="submit">Continuar para formato</button></div>`;
    } else if (step === 2) {
      panel = `<h2 id="step-title">2. Formato e regras</h2>
        <fieldset class="field">
          <legend>Escolha um formato</legend>
          <div class="format-options">${formatChoices.map((choice) =>
            `<label class="format-option">
              <input type="radio" name="format" value="${choice.id}"${state.draft.format === choice.id ? " checked" : ""} required>
              <span><strong>${escapeHtml(choice.name)}</strong><span>${escapeHtml(choice.detail)}</span></span>
            </label>`
          ).join("")}</div>
        </fieldset>
        <div class="field" id="group-options"${state.draft.format === "groups" || state.draft.format === "hybrid" ? "" : " hidden"}>
          <label for="group-count">Número de grupos</label>
          <select id="group-count" name="groupCount">
            <option value="4"${state.draft.groupCount === "4" ? " selected" : ""}>4 grupos — mínimo 12 times</option>
            <option value="8"${state.draft.groupCount === "8" ? " selected" : ""}>8 grupos — mínimo 24 times</option>
          </select>
        </div>
        <div class="field" id="round-options"${
          ["round_robin", "groups", "hybrid"].includes(state.draft.format) ? "" : " hidden"
        }>
          <label class="choice-row">
            <input type="checkbox" name="doubleRound"${state.draft.doubleRound ? " checked" : ""}>
            <span>Disputar jogos em ida e volta</span>
          </label>
        </div>
        ${message}
        <div class="button-row">
          <button class="button button-quiet" type="button" data-action="back">Voltar</button>
          <button class="button" type="submit">Continuar para times</button>
        </div>`;
    } else if (step === 3) {
      panel = `<h2 id="step-title">3. Seleção de times</h2>
        <p class="field-hint">Selecione times do catálogo disponível ou adicione nomes personalizados. Escudos não são obrigatórios.</p>
        ${renderTeamChoices()}
        <p class="selected-count" id="selected-count">${state.draft.selectedTeamIds.length} time(s) selecionado(s).</p>
        ${message}
        <div class="button-row">
          <button class="button button-quiet" type="button" data-action="back">Voltar</button>
          <button class="button" type="submit">Revisar campeonato</button>
        </div>`;
    } else {
      panel = `<h2 id="step-title">4. Revisão</h2>
        <dl class="review-list">
          <div><dt>Nome</dt><dd>${escapeHtml(state.draft.name)}</dd></div>
          <div><dt>Descrição</dt><dd>${escapeHtml(state.draft.description || "Não informada")}</dd></div>
          <div><dt>Formato</dt><dd>${escapeHtml(format ? format.name : "Não selecionado")}</dd></div>
          <div><dt>Configuração</dt><dd>${format && (format.id === "groups" || format.id === "hybrid")
            ? `${escapeHtml(state.draft.groupCount)} grupos · ${state.draft.doubleRound ? "ida e volta" : "partida única"}`
            : format && format.id === "round_robin"
              ? state.draft.doubleRound ? "Ida e volta" : "Partida única"
              : format ? "Conforme as regras do formato" : "Não informada"}</dd></div>
          <div><dt>Times selecionados</dt><dd>${selected.length
            ? selected.map((team) => escapeHtml(team.name)).join(", ")
            : "Nenhum time selecionado"}</dd></div>
        </dl>
        ${renderPreview()}
        ${limitNotice}
        ${persistNotice}
        ${state.formMessage
          ? `<p class="notice notice-error" role="alert" tabindex="-1">${escapeHtml(state.formMessage)}</p>`
          : ""}
        <div class="button-row">
          <button class="button button-quiet" type="button" data-action="back"
            ${state.saving ? "disabled" : ""}>Voltar e ajustar</button>
          <button class="button" type="button" data-action="confirm-create"
            ${state.saving ? "disabled" : ""}
            ${state.configured ? "" : "disabled"}
            ${state.configured ? "" : 'aria-describedby="create-persistence-notice"'}>${
              state.saving ? "Salvando campeonato…" : "Confirmar criação"
            }</button>
        </div>`;
    }

    return `${getConnectionNotice()}
      <header class="page-heading">
        <p class="eyebrow">Revisão antes de publicar</p>
        <h1 id="create-title" tabindex="-1">Preparar campeonato</h1>
        <p>Defina os dados, escolha um formato e revise os times antes de qualquer publicação.</p>
      </header>
      <section class="wizard" aria-labelledby="step-title">
        <ol class="wizard-progress" aria-label="Etapas da criação">${progress}</ol>
        <form id="create-form" class="wizard-card" novalidate aria-busy="${state.saving}">
          ${panel}
        </form>
        ${step === 4 ? "" : `<p class="field-hint">Rascunho mantido somente nesta página; ainda não foi salvo.</p>`}
      </section>`;
  }

  function championshipViewLink(id, view, label, activeView) {
    return `<a href="#/championship/${encodeURIComponent(id)}/${view}"${
      activeView === view ? ' aria-current="page"' : ""
    }>${label}</a>`;
  }

  function renderChampionship(route) {
    const championship = state.championships.find((item) => item.id === route.id);
    if (!championship) {
      if (state.dataStatus === "loading") {
        return `<p role="status">Carregando campeonato…</p>`;
      }
      if (state.dataStatus === "error") {
        return `<div class="empty-state" role="alert">
          <h1 id="detail-title" tabindex="-1">Campeonato indisponível</h1>
          <p>Não foi possível consultar os dados públicos do campeonato.</p>
          <button class="button button-small" type="button" data-action="reload-data">Tentar novamente</button>
        </div>`;
      }
      if (!state.configured) {
        return `<div class="empty-state">
          <h1 id="detail-title" tabindex="-1">Campeonato indisponível</h1>
          <p>Os dados públicos não estão conectados neste ambiente. Nenhum conteúdo temporário será mostrado.</p>
          <a class="button button-quiet" href="#/">Voltar ao início</a>
        </div>`;
      }
      return `<div class="empty-state">
        <h1 id="detail-title" tabindex="-1">Campeonato não encontrado</h1>
        <p>O campeonato não está disponível na lista pública.</p>
        <a class="button button-quiet" href="#/">Voltar ao início</a>
      </div>`;
    }

    if (state.detail.id !== route.id || state.detail.status === "loading") {
      return `<p class="notice" role="status">Carregando participantes e partidas…</p>`;
    }
    if (state.detail.status === "error") {
      return `<section class="empty-state" role="alert">
        <h1 id="detail-title" tabindex="-1">Detalhes indisponíveis</h1>
        <p>Não foi possível carregar participantes e partidas deste campeonato.</p>
        <button class="button button-small" type="button" data-action="reload-detail">Tentar novamente</button>
      </section>`;
    }

    const participants = state.detail.participants;
    const matches = state.detail.matches;
    const participantById = new Map(participants.map((participant) => [participant.id, participant]));
    const hasTable = ["round_robin", "groups", "hybrid"].includes(championship.format);
    const hasBracket = ["knockout", "hybrid"].includes(championship.format);
    const views = ["summary", "matches"];
    if (hasTable) views.push("table");
    if (hasBracket) views.push("bracket");
    const defaultView = championship.format === "round_robin" ? "table" : "summary";
    const activeView = views.includes(route.view) ? route.view : defaultView;
    const description = championship.description
      ? `<p>${escapeHtml(championship.description)}</p>`
      : "<p>Sem descrição publicada.</p>";
    const participantName = (id) => {
      const participant = participantById.get(id);
      return participant ? participant.name : "Time não disponível";
    };
    const matchLine = (match) => {
      if (match.status === "bye") {
        return `Folga — ${escapeHtml(participantName(match.homeParticipantId || match.awayParticipantId))}`;
      }
      const score = match.status === "played"
        ? `${match.homeGoals}–${match.awayGoals}${
          match.penaltyHome === null || match.penaltyHome === undefined
            ? ""
            : ` (pênaltis ${match.penaltyHome}–${match.penaltyAway})`
        }`
        : "vs";
      return `${escapeHtml(participantName(match.homeParticipantId))} ${score} ${escapeHtml(participantName(match.awayParticipantId))}`;
    };
    if (state.printing) {
      return window.ArenaLifecycle.buildPrintSummary(
        championship,
        participants,
        matches,
        window.ArenaRules
      );
    }
    const standingsFor = (groupId) => {
      const groupParticipants = participants.filter((participant) =>
        groupId === null ? participant.groupId === null : participant.groupId === groupId
      );
      const ids = groupParticipants.map((participant) => participant.id);
      const results = matches.filter((match) =>
        match.status === "played" &&
        (groupId === null ? match.matchType === "league" : match.groupId === groupId)
      ).map((match) => ({
        realized: true,
        homeTeamId: match.homeParticipantId,
        awayTeamId: match.awayParticipantId,
        homeGoals: match.homeGoals,
        awayGoals: match.awayGoals
      }));
      return results.length
        ? window.ArenaRules.sortStandings(ids, results, { seed: championship.random_seed })
        : window.ArenaRules.calculateStandings(ids, results);
    };
    const renderStandingTable = (rows, label) => `<section class="panel" aria-labelledby="${label}-table-title">
      <h3 id="${label}-table-title">${label === "all" ? "Classificação" : `Grupo ${escapeHtml(label)}`}</h3>
      ${rows.length === 0
        ? "<p>Nenhum time disponível para classificar.</p>"
        : `<div class="table-scroll" role="region" aria-label="Tabela ${label === "all" ? "geral" : `do grupo ${escapeHtml(label)}`}" tabindex="0">
          <table>
            <thead><tr><th scope="col">#</th><th scope="col">Time</th><th scope="col">Pts</th><th scope="col">J</th><th scope="col">V</th><th scope="col">E</th><th scope="col">D</th><th scope="col">GP</th><th scope="col">GC</th><th scope="col">SG</th></tr></thead>
            <tbody>${rows.map((row, index) => `<tr>
              <th scope="row">${index + 1}</th>
              <td><span class="standing-team">${participantById.get(row.teamId)?.shieldUrl
                ? `<img class="standing-shield" src="${escapeHtml(participantById.get(row.teamId).shieldUrl)}" alt="" loading="lazy" decoding="async">`
                : ""}<span>${escapeHtml(participantName(row.teamId))}</span></span></td>
              <td>${row.points}</td><td>${row.played}</td><td>${row.wins}</td><td>${row.draws}</td>
              <td>${row.losses}</td><td>${row.goalsFor}</td><td>${row.goalsAgainst}</td><td>${row.goalDifference}</td>
            </tr>`).join("")}</tbody>
          </table>
        </div>`}
    </section>`;
    let viewContent;
    if (activeView === "matches") {
      const orderedMatches = matches.slice().sort((left, right) =>
        left.roundNumber - right.roundNumber || left.matchOrder - right.matchOrder);
      const matchesByRound = new Map();
      orderedMatches.forEach((match) => {
        if (!matchesByRound.has(match.roundNumber)) {
          matchesByRound.set(match.roundNumber, []);
        }
        matchesByRound.get(match.roundNumber).push(match);
      });
      const roundSlides = Array.from(matchesByRound.entries()).map(([roundNumber, roundMatches], index) => `
        <section class="round-slide" aria-labelledby="round-heading-${index + 1}">
          <h3 id="round-heading-${index + 1}">Rodada ${escapeHtml(roundNumber)}</h3>
          <ol class="fixture-list" aria-label="Partidas da rodada ${escapeHtml(roundNumber)}">
            ${roundMatches.map((match) => `<li>
              ${match.groupId ? `<span class="fixture-meta">Grupo ${escapeHtml(match.groupId)}</span>` : ""}
              <span>${matchLine(match)}</span>
            </li>`).join("")}
          </ol>
        </section>`).join("");
      viewContent = `<section class="panel" aria-labelledby="matches-title">
        <h2 id="matches-title">Partidas</h2>
        ${roundSlides
          ? `<div class="rounds-carousel" role="region"
              aria-label="Partidas por rodada. Use rolagem horizontal para ver as próximas rodadas."
              tabindex="0">${roundSlides}</div>`
          : `<p class="empty-state">Ainda não há partidas geradas.</p>`}
      </section>`;
    } else if (activeView === "table") {
      const groupIds = Array.from(new Set(participants.map((participant) => participant.groupId).filter(Boolean))).sort();
      viewContent = groupIds.length
        ? `<div class="rules-grid">${groupIds.map((groupId) =>
          renderStandingTable(standingsFor(groupId), groupId)
        ).join("")}</div>`
        : renderStandingTable(standingsFor(null), "all");
    } else if (activeView === "bracket") {
      const bracketMatches = matches.filter((match) =>
        match.matchType === "knockout" || match.matchType === "third_place"
      ).sort((left, right) => left.roundNumber - right.roundNumber || left.matchOrder - right.matchOrder);
      viewContent = `<section class="panel" aria-labelledby="bracket-title">
        <h2 id="bracket-title">Chave eliminatória</h2>
        ${bracketMatches.length
          ? `<ol class="fixture-list">${bracketMatches.map((match) => `<li>
              <span class="fixture-meta">${match.matchType === "third_place" ? "Disputa pelo terceiro lugar" : `Rodada ${match.roundNumber}`}</span>
              <span>${matchLine(match)}</span>
            </li>`).join("")}</ol>`
          : `<p class="empty-state">A chave será formada quando a fase de grupos tiver resultados e classificados.</p>`}
        <p>A disputa pelo terceiro lugar está prevista para depois das semifinais.</p>
      </section>`;
    } else {
      const scheduledMatches = matches.filter((match) => match.status === "scheduled").slice(0, 3);
      const playedMatches = matches.filter((match) => match.status === "played")
        .sort((left, right) => (right.playedAt || "").localeCompare(left.playedAt || ""))
        .slice(0, 3);
      const topStandings = hasTable
        ? (participants.some((participant) => participant.groupId)
          ? []
          : standingsFor(null))
        : [];
      const leader = topStandings.length > 0 && topStandings[0].played > 0
        ? participantName(topStandings[0].teamId)
        : null;
      const groupLeaders = participants.some((participant) => participant.groupId)
        ? Array.from(new Set(participants.map((participant) => participant.groupId).filter(Boolean)))
          .sort()
          .map((groupId) => {
            const rows = standingsFor(groupId);
            return rows.length > 0 && rows[0].played > 0
              ? `Grupo ${groupId}: ${participantName(rows[0].teamId)}`
              : null;
          })
          .filter(Boolean)
        : [];
      viewContent = `<div class="summary-grid">
        <section class="panel" aria-labelledby="summary-status">
          <h2 id="summary-status">Situação</h2>
          <p><span class="status-pill">${championship.status === "closed" ? "Encerrado" : "Em andamento"}</span></p>
          <p>Formato: ${escapeHtml(window.ArenaPresentation.formatLabel(championship.format))}</p>
          <p>Times participantes: ${participants.length}</p>
          ${leader ? `<p>Líder: <strong>${escapeHtml(leader)}</strong></p>` : ""}
          ${groupLeaders.length ? `<p>Líderes: ${groupLeaders.map(escapeHtml).join("; ")}</p>` : ""}
        </section>
        <section class="panel" aria-labelledby="summary-information">
          <h2 id="summary-information">Informações</h2>
          ${description}
          <p>Criado em ${escapeHtml(formatDate(championship.created_at))}</p>
          <p>Atualizado em ${escapeHtml(formatDate(championship.updated_at))}</p>
        </section>
        <section class="panel" aria-labelledby="summary-games">
          <h2 id="summary-games">Próximos jogos</h2>
          ${scheduledMatches.length
            ? `<ul class="summary-list">${scheduledMatches.map((match) => `<li>${matchLine(match)}</li>`).join("")}</ul>`
            : "<p>Não há partidas pendentes.</p>"}
        </section>
        <section class="panel" aria-labelledby="summary-results">
          <h2 id="summary-results">Resultados recentes</h2>
          ${playedMatches.length
            ? `<ul class="summary-list">${playedMatches.map((match) => `<li>${matchLine(match)}</li>`).join("")}</ul>`
            : "<p>Nenhum resultado registrado.</p>"}
        </section>
      </div>`;
    }

    const permissions = state.detail.permissions || {};
    const menuActions = `<button class="button button-quiet" type="button" data-action="print-summary"
        ${state.adminAction ? "disabled" : ""}>Imprimir ou salvar resumo em PDF</button>
      ${permissions.canClose
        ? `<button class="button" type="button" data-action="close-championship"
            ${state.adminAction ? "disabled" : ""}>${
              state.adminAction === "close" ? "Encerrando…" : "Encerrar e gerar PDF"
            }</button>`
        : ""}
      ${permissions.canReopen
        ? `<button class="button button-quiet" type="button" data-action="reopen-championship"
            ${state.adminAction ? "disabled" : ""}>${
              state.adminAction === "reopen" ? "Reabrindo…" : "Reabrir campeonato"
            }</button>`
        : ""}
      ${permissions.canDelete
        ? `<button class="button button-danger" type="button" data-action="delete-championship"
            ${state.adminAction ? "disabled" : ""}>${
              state.adminAction === "delete" ? "Removendo…" : "Remover campeonato"
            }</button>`
        : ""}`;
    championshipMenuSlot.innerHTML = `<details class="admin-menu">
      <summary aria-label="Abrir menu de ações do campeonato" title="Ações do campeonato">
        <img class="gear-icon" src="assets/championship-menu.png" alt="" width="24" height="24">
      </summary>
      <div class="admin-menu-panel" aria-label="Ações do campeonato">${menuActions}</div>
    </details>`;
    championshipMenuSlot.hidden = false;

    const adminActions = state.detail.permissionsError && state.signedIn
        ? `<p class="notice notice-warning" role="status">Não foi possível verificar as ações administrativas. Recarregue a página; as ações permanecem bloqueadas.</p>`
        : "";

    return `<header class="page-heading">
        <p class="eyebrow">Campeonato público</p>
        <h1 id="detail-title" tabindex="-1">${escapeHtml(championship.name)}</h1>
      </header>
      <nav class="championship-tabs" aria-label="Visualizações do campeonato">
        ${(championship.format === "round_robin"
          ? ["table", "matches", "summary"]
          : ["summary", "matches", ...(hasTable ? ["table"] : []), ...(hasBracket ? ["bracket"] : [])]
        ).map((view) => championshipViewLink(route.id, view, {
          summary: "Resumo",
          matches: "Partidas",
          table: "Classificação",
          bracket: "Chave"
        }[view], activeView)).join("")}
      </nav>
      ${adminActions}
      ${viewContent}`;
  }

  function renderNotFound() {
    return `<section class="empty-state">
      <h1 id="not-found-title" tabindex="-1">Página não encontrada</h1>
      <p>Use a navegação para voltar ao início ou consultar as regras.</p>
      <div class="button-row">
        <a class="button" href="#/">Ir para o início</a>
        <a class="button button-quiet" href="#/rules">Consultar regras</a>
      </div>
    </section>`;
  }

  function render(options = {}) {
    const route = currentRoute();
    championshipMenuSlot.innerHTML = "";
    championshipMenuSlot.hidden = true;
    if (route.page === "championship" && state.configured && state.detail.id !== route.id) {
      state.detailRequestId += 1;
      state.detail = { id: route.id, status: "loading", participants: [], matches: [] };
      loadChampionshipDetails(route.id, state.detailRequestId);
    }
    updateNavigation(route.page);
    document.title = route.page === "rules"
      ? "Regras — Arena Fut Amigos"
      : route.page === "create"
        ? "Preparar campeonato — Arena Fut Amigos"
        : route.page === "championship"
          ? state.printing ? "Resumo para impressão — Arena Fut Amigos" : "Campeonato — Arena Fut Amigos"
          : "Arena Fut Amigos";
    document.body.classList.toggle("printing", state.printing);
    const loading = route.page === "home" && state.dataStatus === "loading"
      || route.page === "championship" && state.dataStatus === "loading"
      || route.page === "championship" && state.detail.status === "loading"
      || route.page === "create" && state.catalogStatus === "loading";
    content.setAttribute("aria-busy", String(loading));

    if (route.page === "rules") {
      content.innerHTML = renderRules();
    } else if (route.page === "create") {
      content.innerHTML = renderCreateStep();
      bindAuthForm();
      bindCreateForm();
    } else if (route.page === "championship") {
      content.innerHTML = renderChampionship(route);
    } else if (route.page === "not-found") {
      content.innerHTML = renderNotFound();
    } else {
      content.innerHTML = renderHome();
    }

    const heading = content.querySelector("#step-title") || content.querySelector("h1");
    if (options.focusHeading && heading) {
      heading.focus({ preventScroll: true });
    }
    bindSharedActions();
    bindChampionshipMenuActions();
  }

  function updateFormatOptions() {
    const selectedFormat = document.querySelector('input[name="format"]:checked');
    const groupOptions = document.getElementById("group-options");
    const roundOptions = document.getElementById("round-options");
    if (groupOptions) {
      groupOptions.hidden = !selectedFormat || !["groups", "hybrid"].includes(selectedFormat.value);
    }
    if (roundOptions) {
      roundOptions.hidden = !selectedFormat || selectedFormat.value === "knockout";
    }
  }

  function updateTeamFilter(searchValue) {
    const query = searchValue.trim().toLocaleLowerCase("pt-BR");
    let visibleCount = 0;
    document.querySelectorAll(".team-option").forEach((option) => {
      const visible = option.dataset.name.includes(query);
      option.hidden = !visible;
      if (visible) {
        visibleCount += 1;
      }
    });
    const result = document.getElementById("team-results");
    if (result) {
      result.textContent = `${visibleCount} time(s) encontrado(s).`;
    }
  }

  function updateSelectedCount() {
    state.draft.selectedTeamIds = Array.from(
      document.querySelectorAll('input[name="teamIds"]:checked')
    ).map((input) => input.value);
    const count = document.getElementById("selected-count");
    if (count) {
      count.textContent = `${state.draft.selectedTeamIds.length} time(s) selecionado(s).`;
    }
  }

  function createDraftTeamId() {
    const values = new Uint32Array(2);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(values);
      return `custom-${values[0]}-${values[1]}`;
    }
    return `custom-${Date.now()}-${state.draft.customTeams.length + 1}`;
  }

  function bindCreateForm() {
    const form = document.getElementById("create-form");
    if (!form) {
      return;
    }

    const nameInput = document.getElementById("championship-name");
    if (nameInput) {
      nameInput.addEventListener("input", () => {
        nameInput.setCustomValidity(nameInput.value.trim()
          ? ""
          : "Informe o nome do campeonato.");
      });
    }

    form.addEventListener("change", (event) => {
      if (event.target.name === "format") {
        updateFormatOptions();
      }
      if (event.target.name === "teamIds") {
        updateSelectedCount();
      }
      if (event.target.matches("select[data-team-id]")) {
        const teamId = event.target.dataset.teamId;
        const selectedGroup = event.target.value;
        state.draft.groupAssignments = state.draft.groupAssignments || {};
        state.draft.groupAssignments[teamId] = selectedGroup;
        render();
        const updatedSelect = Array.from(content.querySelectorAll("select[data-team-id]"))
          .find((select) => select.dataset.teamId === teamId);
        if (updatedSelect) updatedSelect.focus();
      }
    });

    const search = document.getElementById("team-search");
    if (search) {
      search.value = state.draft.teamSearch;
      updateTeamFilter(search.value);
      search.addEventListener("input", () => {
        state.draft.teamSearch = search.value;
        updateTeamFilter(search.value);
      });
    }

    const addCustomTeam = form.querySelector('[data-action="add-custom-team"]');
    if (addCustomTeam) {
      addCustomTeam.addEventListener("click", () => {
        const input = document.getElementById("custom-team-name");
        const name = input ? input.value.trim() : "";
        if (!name) {
          state.formMessage = "Informe o nome do time personalizado.";
          render();
          const updatedInput = document.getElementById("custom-team-name");
          if (updatedInput) updatedInput.focus();
          return;
        }
        const team = { id: createDraftTeamId(), name, source: "custom" };
        state.draft.customTeams.push(team);
        state.draft.selectedTeamIds.push(team.id);
        state.formMessage = "";
        render();
        const updatedInput = document.getElementById("custom-team-name");
        if (updatedInput) updatedInput.focus();
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      state.formMessage = "";
      if (state.currentStep === 1) {
        const name = form.elements.name.value.trim();
        if (!name) {
          state.formMessage = "Informe o nome do campeonato para continuar.";
          render();
          document.getElementById("championship-name").focus();
          document.getElementById("championship-name").reportValidity();
          return;
        }
        state.draft.name = name;
        state.draft.description = form.elements.description.value.trim();
        state.currentStep = 2;
      } else if (state.currentStep === 2) {
        const formatInput = form.querySelector('input[name="format"]:checked');
        if (!formatInput) {
          state.formMessage = "Escolha um formato para continuar.";
          render();
          const firstFormat = content.querySelector('input[name="format"]');
          if (firstFormat) firstFormat.focus();
          return;
        }
        if (state.draft.format !== formatInput.value ||
          state.draft.groupCount !== form.elements.groupCount.value) {
          state.draft.groupAssignments = {};
          state.draft.seed = undefined;
        }
        state.draft.format = formatInput.value;
        state.draft.groupCount = form.elements.groupCount.value;
        state.draft.doubleRound = formatInput.value !== "knockout"
          && Boolean(form.elements.doubleRound.checked);
        state.currentStep = 3;
      } else if (state.currentStep === 3) {
        updateSelectedCount();
        try {
          getDraftPreview();
        } catch (error) {
          state.formMessage = error.message;
          render();
          const message = content.querySelector('[role="alert"]');
          if (message) message.focus();
          return;
        }
        state.currentStep = 4;
      }
      render({ focusHeading: true });
    });

    form.querySelectorAll('[data-action="back"]').forEach((button) => {
      button.addEventListener("click", () => {
        if (state.currentStep > 1) {
          if (state.currentStep === 2) {
            const name = document.getElementById("championship-name");
            const description = document.getElementById("championship-description");
            if (name) state.draft.name = name.value;
            if (description) state.draft.description = description.value;
          }
          if (state.currentStep === 3) {
            const selectedFormat = form.querySelector('input[name="format"]:checked');
            if (selectedFormat) state.draft.format = selectedFormat.value;
            state.draft.groupCount = form.elements.groupCount.value;
            state.draft.doubleRound = Boolean(form.elements.doubleRound.checked);
          }
          state.currentStep -= 1;
          state.formMessage = "";
          render({ focusHeading: true });
        }
      });
    });

    const confirmButton = form.querySelector('[data-action="confirm-create"]');
    if (confirmButton) {
      confirmButton.addEventListener("click", async () => {
        try {
          window.ArenaChampionships.buildCreationArguments(
            state.draft,
            allTeams(),
            window.ArenaRules
          );
        } catch (error) {
          state.formMessage = error.message;
          render();
          const message = content.querySelector('[role="alert"]');
          if (message) message.focus();
          return;
        }

        state.saving = true;
        state.formMessage = "";
        render();
        try {
          const id = await window.ArenaChampionships.createChampionship(
            state.client,
            state.draft,
            allTeams(),
            window.ArenaRules
          );
          state.draft = {
            name: "",
            description: "",
            format: "",
            groupCount: "4",
            doubleRound: false,
            selectedTeamIds: [],
            customTeams: [],
            teamSearch: ""
          };
          state.currentStep = 1;
          state.saving = false;
          state.detail = { id: null, status: "idle", participants: [], matches: [] };
          await loadPublicData();
          window.location.hash = `#/championship/${encodeURIComponent(id)}`;
          announce("Campeonato criado e publicado.");
        } catch (error) {
          state.saving = false;
          console.error(error);
          state.formMessage = /limite de dez campeonatos ativos foi atingido/i.test(
            String(error && error.message || "")
          )
            ? "Os dez campeonatos estão ativos. Encerre um campeonato antes de criar outro; o rascunho continua disponível."
            : "Não foi possível salvar o campeonato. Verifique a conexão, a migração do Supabase e suas permissões; o rascunho continua disponível.";
          render();
          const message = content.querySelector('[role="alert"]');
          if (message) message.focus();
        }
      });
    }
  }

  function bindSharedActions() {
    const reload = content.querySelector('[data-action="reload-data"]');
    if (reload) {
      reload.addEventListener("click", () => {
        state.dataStatus = "loading";
        state.catalogStatus = "loading";
        render();
        loadPublicData();
      });
    }
    const reloadDetail = content.querySelector('[data-action="reload-detail"]');
    if (reloadDetail) {
      reloadDetail.addEventListener("click", () => {
        state.detailRequestId += 1;
        state.detail = {
          id: currentRoute().id,
          status: "loading",
          participants: [],
          matches: []
        };
        render();
        loadChampionshipDetails(state.detail.id, state.detailRequestId);
      });
    }
    const closeButton = content.querySelector('[data-action="close-championship"]');
    if (closeButton) {
      closeButton.addEventListener("click", () => handleLifecycleAction("close"));
    }
    const reopenButton = content.querySelector('[data-action="reopen-championship"]');
    if (reopenButton) {
      reopenButton.addEventListener("click", () => handleLifecycleAction("reopen"));
    }
    const deleteButton = content.querySelector('[data-action="delete-championship"]');
    if (deleteButton) {
      deleteButton.addEventListener("click", () => handleLifecycleAction("delete"));
    }
    const printButton = content.querySelector('[data-action="print-summary"]');
    if (printButton) {
      printButton.addEventListener("click", () => startPrinting());
    }
    const exitPrintButton = content.querySelector('[data-action="exit-print"]');
    if (exitPrintButton) {
      exitPrintButton.addEventListener("click", finishPrinting);
    }
    const repeatPrintButton = content.querySelector('[data-action="repeat-print"]');
    if (repeatPrintButton) {
      repeatPrintButton.addEventListener("click", repeatPrinting);
    }
  }

  function bindChampionshipMenuActions() {
    const menu = championshipMenuSlot.querySelector(".admin-menu");
    if (!menu) {
      return;
    }
    const actions = [
      ["print-summary", () => startPrinting()],
      ["close-championship", () => handleLifecycleAction("close")],
      ["reopen-championship", () => handleLifecycleAction("reopen")],
      ["delete-championship", () => handleLifecycleAction("delete")]
    ];
    actions.forEach(([action, handler]) => {
      const button = menu.querySelector(`[data-action="${action}"]`);
      if (button) {
        button.addEventListener("click", handler);
      }
    });
  }

  async function handleLifecycleAction(action) {
    const route = currentRoute();
    const championship = state.championships.find((item) => item.id === route.id);
    if (!championship || !state.client || !state.signedIn || state.adminAction) {
      announce("Não foi possível iniciar a ação. Confirme sua sessão e atualize o campeonato.");
      return;
    }

    if (action === "close" && !window.confirm(
      "Encerrar este campeonato? Ele ficará somente para consulta. Após encerrar, será aberto o resumo para impressão ou salvamento como PDF."
    )) {
      return;
    }
    if (action === "reopen" && !window.confirm(
      "Reabrir este campeonato? O estado voltará para em andamento."
    )) {
      return;
    }
    if (action === "delete" && !window.confirm(
      `Remover permanentemente “${championship.name}” e os dados associados? Times do catálogo padrão serão preservados.`
    )) {
      return;
    }

    state.adminAction = action;
    render();
    let result;
    try {
      if (action === "delete") {
        result = await state.client.rpc("delete_championship", {
          p_championship_id: championship.id
        });
      } else {
        const nextStatus = action === "close" ? "closed" : "active";
        result = await state.client.rpc("set_championship_status", {
          p_championship_id: championship.id,
          p_status: nextStatus
        });
      }
      if (result.error) {
        throw result.error;
      }
    } catch (error) {
      console.error(error);
      state.adminAction = "";
      render();
      announce("A ação não foi concluída. Atualize a página e confirme suas permissões e a migração 004.");
      return;
    }

    state.adminAction = "";
    if (action === "delete") {
      state.detailRequestId += 1;
      state.detail = {
        id: null,
        status: "idle",
        participants: [],
        matches: [],
        permissions: {},
        permissionsError: false
      };
      window.location.hash = "#/";
      await loadPublicData();
      announce(state.dataStatus === "ready"
        ? "Campeonato removido. Times do catálogo padrão foram preservados."
        : "Campeonato removido, mas não foi possível atualizar a lista. Recarregue a página.");
      return;
    }

    state.detailRequestId += 1;
    const requestId = state.detailRequestId;
    state.detail = {
      id: championship.id,
      status: "loading",
      participants: [],
      matches: [],
      permissions: {},
      permissionsError: false
    };
    await loadPublicData();
    if (state.dataStatus !== "ready" ||
      !state.championships.some((item) => item.id === championship.id)) {
      announce("A ação foi concluída, mas não foi possível atualizar o campeonato. Recarregue a página.");
      return;
    }
    await loadChampionshipDetails(championship.id, requestId);
    if (state.detail.status !== "ready") {
      announce(action === "close"
        ? "Campeonato encerrado, mas o resumo não carregou. Atualize os dados para imprimir."
        : "Campeonato reaberto, mas os detalhes não carregaram. Atualize os dados.");
      return;
    }
    if (action === "close") {
      announce("Campeonato encerrado. Use a janela de impressão para imprimir ou salvar o resumo em PDF.");
      await startPrinting();
    } else {
      announce("Campeonato reaberto. O formulário de correção de resultados ainda não está disponível nesta interface.");
    }
  }

  async function startPrinting() {
    if (!window.ArenaLifecycle || typeof window.print !== "function") {
      announce("A impressão não está disponível neste navegador.");
      return;
    }
    if (state.printing || currentRoute().page !== "championship" ||
      state.detail.status !== "ready") {
      announce("O resumo ainda não está pronto para impressão.");
      return;
    }
    state.printing = true;
    try {
      render();
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
      const images = Array.from(content.querySelectorAll("img"));
      let timeoutId;
      await Promise.race([
        Promise.all(images.map((image) => image.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          }))),
        new Promise((resolve) => {
          timeoutId = window.setTimeout(resolve, 3000);
        })
      ]);
      window.clearTimeout(timeoutId);
      window.print();
    } catch (error) {
      console.error(error);
      finishPrinting();
      announce("Não foi possível abrir a impressão. Tente novamente pelo botão do resumo.");
    }
  }

  function repeatPrinting() {
    if (!state.printing || typeof window.print !== "function") {
      announce("A impressão não está disponível neste navegador.");
      return;
    }
    try {
      window.print();
    } catch (error) {
      console.error(error);
      announce("Não foi possível abrir a impressão. Tente novamente.");
    }
  }

  function finishPrinting() {
    if (!state.printing) {
      return;
    }
    state.printing = false;
    render({ focusHeading: true });
  }

  function updateAuthControls() {
    loginButton.hidden = !state.configured || state.signedIn;
    logoutButton.hidden = !state.configured || !state.signedIn;
  }

  function reloadVisibleChampionshipDetails() {
    const route = currentRoute();
    if (!state.configured || route.page !== "championship") {
      return;
    }
    state.detailRequestId += 1;
    state.detail = {
      id: route.id,
      status: "loading",
      participants: [],
      matches: [],
      permissions: {},
      permissionsError: false
    };
    render();
    loadChampionshipDetails(route.id, state.detailRequestId);
  }

  function handleLogin() {
    state.authMode = "sign-in";
    state.authMessage = "";
    if (currentRoute().page === "create") {
      render({ focusHeading: true });
    } else {
      window.location.hash = "#/create";
    }
  }

  function authRedirectUrl() {
    const url = new URL(window.location.href);
    url.hash = "";
    return url.href;
  }

  function authErrorMessage(error, mode) {
    const detail = `${error && error.code || ""} ${error && error.message || ""}`.toLowerCase();
    if (/invalid_credentials|invalid login credentials/.test(detail)) {
      return "E-mail ou senha incorretos.";
    }
    if (/email_not_confirmed|email not confirmed/.test(detail)) {
      return "Confirme seu e-mail pelo link enviado antes de entrar.";
    }
    if (/user_already_exists|already registered/.test(detail)) {
      return "Já existe uma conta com este e-mail. Entre ou redefina a senha.";
    }
    if (/password.*(weak|short|characters)|weak_password/.test(detail)) {
      return "A senha não atende aos requisitos configurados para este projeto.";
    }
    if (mode === "sign-up") {
      return "Não foi possível criar a conta. Verifique o e-mail e os requisitos de senha.";
    }
    if (mode === "recover") {
      return "Não foi possível enviar o link. Verifique a configuração de e-mail do projeto.";
    }
    if (mode === "update-password") {
      return "Não foi possível atualizar a senha. Solicite um novo link de redefinição.";
    }
    return "Não foi possível entrar. Verifique o e-mail e a senha e tente novamente.";
  }

  function bindAuthForm() {
    const form = document.getElementById("auth-form");
    if (!form) {
      return;
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const emailInput = form.elements.email;
      const passwordInput = form.elements.password;
      const confirmationInput = form.elements.passwordConfirm;
      const email = emailInput ? emailInput.value.trim() : "";
      const password = passwordInput ? passwordInput.value : "";
      const confirmation = confirmationInput ? confirmationInput.value : "";
      const mode = state.authMode;
      state.authEmail = email;
      state.authMessage = "";

      if ((mode === "sign-up" || mode === "update-password") && password !== confirmation) {
        state.authMessage = "As senhas não correspondem.";
        state.authMessageType = "error";
        render();
        return;
      }

      const submit = form.querySelector('[type="submit"]');
      state.authBusy = true;
      if (submit) {
        submit.disabled = true;
        submit.textContent = "Aguarde…";
      }

      try {
        let result;
        if (mode === "sign-in") {
          result = await state.auth.signInWithPassword(email, password);
        } else if (mode === "sign-up") {
          result = await state.auth.signUpWithEmail(email, password, authRedirectUrl());
        } else if (mode === "recover") {
          result = await state.auth.sendPasswordReset(email, authRedirectUrl());
        } else {
          result = await state.auth.updatePassword(password);
        }
        if (result && result.error) {
          throw result.error;
        }

        if (mode === "sign-up") {
          state.authMessage = result && result.data && result.data.session
            ? "Conta criada. Você já pode continuar."
            : "Conta criada. Confira seu e-mail para confirmar o endereço antes de entrar.";
          state.authMessageType = "status";
          state.authMode = result && result.data && result.data.session ? "sign-in" : mode;
        } else if (mode === "recover") {
          state.authMessage = "Se o endereço estiver cadastrado, enviaremos um link para redefinir a senha.";
          state.authMessageType = "status";
        } else if (mode === "update-password") {
          state.authMode = "sign-in";
          announce("Senha atualizada.");
        }
      } catch (error) {
        state.authMessage = authErrorMessage(error, mode);
        state.authMessageType = "error";
      } finally {
        state.authBusy = false;
        render();
      }
    });

    content.querySelectorAll("[data-auth-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        state.authMode = button.dataset.authMode;
        state.authMessage = "";
        render({ focusHeading: true });
      });
    });
  }

  async function handleLogout() {
    if (!state.auth) {
      return;
    }
    logoutButton.disabled = true;
    try {
      const result = await state.auth.signOut();
      if (result && result.error) {
        throw result.error;
      }
      state.signedIn = false;
      state.authMode = "sign-in";
      updateAuthControls();
      announce("Sessão encerrada.");
    } catch {
      announce("Não foi possível encerrar a sessão.");
    } finally {
      logoutButton.disabled = false;
    }
  }

  async function loadPublicData() {
    if (!state.configured || !state.client) {
      state.championships = [];
      state.teams = [];
      state.dataStatus = "unavailable";
      state.catalogStatus = "unavailable";
      render();
      return;
    }

    try {
      const result = await state.client
        .from("championships")
        .select("id,name,description,status,format,group_count,double_round,random_seed,created_at,updated_at")
        .order("updated_at", { ascending: false });
      if (result.error) {
        throw result.error;
      }
      state.championships = result.data || [];
      const participantResult = await state.client
        .from("championship_teams")
        .select("championship_id");
      if (participantResult.error) {
        throw participantResult.error;
      }
      state.participantCounts = (participantResult.data || []).reduce((counts, row) => {
        counts[row.championship_id] = (counts[row.championship_id] || 0) + 1;
        return counts;
      }, {});
      state.dataStatus = "ready";
      setEnvironmentStatus("Dados públicos conectados.");
    } catch {
      state.championships = [];
      state.participantCounts = {};
      state.dataStatus = "error";
      setEnvironmentStatus("Falha ao carregar os dados públicos. Verifique a configuração e as políticas do Supabase.", "error");
    }

    try {
      const result = await state.client
        .from("standard_teams")
        .select("id,name,shield_reference")
        .eq("active", true)
        .order("name", { ascending: true });
      if (result.error) {
        throw result.error;
      }
      state.teams = (result.data || []).map((team) => ({
        id: team.id,
        name: team.name,
        source: "standard",
        shieldUrl: resolveShieldUrl(team.shield_reference)
      }));
      state.catalogStatus = "ready";
    } catch {
      state.teams = [];
      state.catalogStatus = "error";
    }

    render();
  }

  async function loadChampionshipDetails(id, requestId) {
    try {
      const participantsResult = await state.client
        .from("championship_teams")
        .select("id,team_name,group_id,position,standard_team_id,custom_team_id,standard_teams(shield_reference),custom_teams(shield_reference)")
        .eq("championship_id", id)
        .order("position", { ascending: true });
      if (participantsResult.error) {
        throw participantsResult.error;
      }
      const matchesResult = await state.client
        .from("championship_matches")
        .select("id,match_order,round_number,match_type,group_id,home_participant_id,away_participant_id,status,home_goals,away_goals,penalty_home,penalty_away,played_at")
        .eq("championship_id", id)
        .order("match_order", { ascending: true });
      if (matchesResult.error) {
        throw matchesResult.error;
      }
      if (state.detailRequestId !== requestId) {
        return;
      }
      let permissions = {};
      let permissionsError = false;
      if (state.signedIn) {
        const permissionResult = await state.client.rpc(
          "get_championship_permissions",
          { p_championship_id: id }
        );
        if (permissionResult.error) {
          console.error(permissionResult.error);
          permissionsError = true;
        } else {
          const permissionRow = Array.isArray(permissionResult.data)
            ? permissionResult.data[0]
            : permissionResult.data;
          if (permissionRow) {
            permissions = {
              canManage: permissionRow.can_manage === true,
              canClose: permissionRow.can_close === true,
              canReopen: permissionRow.can_reopen === true,
              canDelete: permissionRow.can_delete === true,
              isOwner: permissionRow.is_owner === true,
              isEditor: permissionRow.is_editor === true,
              isGlobal: permissionRow.is_global === true
            };
          }
        }
      }
      if (state.detailRequestId !== requestId) {
        return;
      }
      state.detail = {
        id,
        status: "ready",
        participants: (participantsResult.data || []).map((participant) => ({
          id: participant.id,
          name: participant.team_name,
          groupId: participant.group_id,
          position: participant.position,
          shieldUrl: getShieldUrl(participant)
        })),
        matches: (matchesResult.data || []).map((match) => ({
          id: match.id,
          matchOrder: match.match_order,
          roundNumber: match.round_number,
          matchType: match.match_type,
          groupId: match.group_id,
          homeParticipantId: match.home_participant_id,
          awayParticipantId: match.away_participant_id,
          status: match.status,
          homeGoals: match.home_goals,
          awayGoals: match.away_goals,
          penaltyHome: match.penalty_home,
          penaltyAway: match.penalty_away,
          playedAt: match.played_at
        })),
        permissions,
        permissionsError
      };
    } catch (error) {
      console.error(error);
      if (state.detailRequestId !== requestId) {
        return;
      }
      state.detail = { id, status: "error", participants: [], matches: [] };
    }

    const route = currentRoute();
    if (route.page === "championship" && route.id === id) {
      render();
    }
  }

  function getShieldUrl(participant) {
    const standardTeam = Array.isArray(participant.standard_teams)
      ? participant.standard_teams[0]
      : participant.standard_teams;
    const customTeam = Array.isArray(participant.custom_teams)
      ? participant.custom_teams[0]
      : participant.custom_teams;
    const reference = standardTeam && standardTeam.shield_reference
      || customTeam && customTeam.shield_reference;
    return resolveShieldUrl(reference);
  }

  function resolveShieldUrl(reference) {
    if (!reference) {
      return null;
    }
    if (/^https:\/\//i.test(reference)) {
      return reference;
    }
    if (/^assets\/team-shields\/[a-z0-9-]+\.png$/i.test(reference)) {
      return new URL(reference, document.baseURI).href;
    }
    if (!state.client || !state.client.storage) {
      return null;
    }
    const result = state.client.storage
      .from("championship-shields")
      .getPublicUrl(reference);
    return result.data && result.data.publicUrl ? result.data.publicUrl : null;
  }

  function configureBackend() {
    const validation = window.ArenaContracts.validatePublicConfig(config);
    if (!validation.valid) {
      state.configured = false;
      state.authStatus = "unavailable";
      state.dataStatus = "unavailable";
      state.catalogStatus = "unavailable";
      setEnvironmentStatus("Supabase não configurado. Nenhum dado temporário será publicado.");
      updateAuthControls();
      return;
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      state.configured = false;
      state.authStatus = "unavailable";
      state.dataStatus = "unavailable";
      state.catalogStatus = "unavailable";
      setEnvironmentStatus("O cliente do Supabase não está disponível neste navegador.", "error");
      updateAuthControls();
      return;
    }

    state.configured = true;
    state.authStatus = "checking";
    state.client = window.supabase.createClient(config.supabase.url, config.supabase.anonKey);
    state.auth = window.ArenaAuth.createAuthAdapter(state.client);
    setEnvironmentStatus("Conectando aos dados públicos…");
    updateAuthControls();

    state.auth.getSession().then((session) => {
      const wasSignedIn = state.signedIn;
      state.signedIn = Boolean(session);
      state.authStatus = "ready";
      updateAuthControls();
      if (currentRoute().page === "create") {
        render();
      } else if (wasSignedIn !== state.signedIn) {
        reloadVisibleChampionshipDetails();
      }
    }).catch(() => {
      const wasSignedIn = state.signedIn;
      state.signedIn = false;
      state.authStatus = "ready";
      updateAuthControls();
      announce("Não foi possível verificar a sessão. As páginas públicas continuam disponíveis.");
      if (currentRoute().page === "create") {
        render();
      } else if (wasSignedIn) {
        reloadVisibleChampionshipDetails();
      }
    });

    if (state.client.auth && typeof state.client.auth.onAuthStateChange === "function") {
      state.client.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          state.authMode = "update-password";
          state.authMessage = "";
          if (currentRoute().page !== "create") {
            window.location.hash = "#/create";
          }
        }
        const wasSignedIn = state.signedIn;
        state.signedIn = Boolean(session);
        state.authStatus = "ready";
        updateAuthControls();
        if (currentRoute().page === "create") {
          render();
        } else if (wasSignedIn !== state.signedIn) {
          reloadVisibleChampionshipDetails();
        }
      });
    }
  }

  loginButton.addEventListener("click", handleLogin);
  logoutButton.addEventListener("click", handleLogout);
  window.addEventListener("hashchange", () => {
    if (state.printing) {
      finishPrinting();
    } else {
      render({ focusHeading: true });
    }
  });
  window.addEventListener("afterprint", finishPrinting);

  configureBackend();
  render();
  loadPublicData();
})();
