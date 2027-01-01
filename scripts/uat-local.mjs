const BASE_URL = (process.env.BASE_URL || "http://localhost:3100").replace(/\/+$/, "");
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "nyp-sit-admin-dev";
const BOOTH_PIN = process.env.BOOTH_PIN || "2027";

const FORBIDDEN_PUBLIC_KEYS = new Set([
  "secretConfigJson",
  "boothReferenceFacts",
  "rubricCriteria",
  "acceptedAnswers",
  "correctOptionId",
  "correctPairs",
  "correctOrder",
  "aiHintContext",
]);

const metrics = {
  totalRequests: 0,
  slowestMs: 0,
  slowestLabel: "",
  unexpected5xx: [],
  statusCounts: new Map(),
};

const results = [];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function scanForbiddenKeys(value, path = "$") {
  const found = [];
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      found.push(...scanForbiddenKeys(value[i], `${path}[${i}]`));
    }
    return found;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      const nextPath = `${path}.${k}`;
      if (FORBIDDEN_PUBLIC_KEYS.has(k)) {
        found.push(nextPath);
      }
      found.push(...scanForbiddenKeys(v, nextPath));
    }
  }
  return found;
}

function extractCookieHeader(response) {
  const setCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    return setCookies.map((c) => c.split(";")[0]).join("; ");
  }
  const single = response.headers.get("set-cookie");
  return single ? single.split(";")[0] : "";
}

async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    cookie,
    playerToken,
    allow5xx = false,
  } = options;

  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (cookie) {
    headers.Cookie = cookie;
  }
  if (playerToken) {
    headers["X-Player-Token"] = playerToken;
  }

  const startedAt = performance.now();
  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const elapsedMs = performance.now() - startedAt;

  metrics.totalRequests += 1;
  metrics.statusCounts.set(
    response.status,
    (metrics.statusCounts.get(response.status) ?? 0) + 1
  );
  if (elapsedMs > metrics.slowestMs) {
    metrics.slowestMs = elapsedMs;
    metrics.slowestLabel = `${method} ${path} (${response.status})`;
  }
  if (response.status >= 500 && !allow5xx) {
    metrics.unexpected5xx.push(`${method} ${path} -> ${response.status}`);
  }

  let json = null;
  const text = await response.text();
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }

  return {
    status: response.status,
    json,
    cookie: extractCookieHeader(response),
    elapsedMs,
  };
}

async function runCheck(name, fn) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    const ms = Math.round(performance.now() - t0);
    results.push({ name, ok: true, ms, detail: detail || "" });
    console.log(`PASS [${ms}ms] ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    const ms = Math.round(performance.now() - t0);
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, ok: false, ms, detail: msg });
    console.error(`FAIL [${ms}ms] ${name} — ${msg}`);
  }
}

function buildPayloadsForQuestion(q) {
  const pub = q.publicConfig || {};
  const sec = q.secretConfig || {};

  if (q.questionType === "mcq") {
    const correctId = sec.correctOptionId;
    const options = Array.isArray(pub.options) ? pub.options : [];
    const wrongOpt = options.find((o) => o.id !== correctId);
    return {
      correct: { optionId: correctId },
      wrong: { optionId: wrongOpt ? wrongOpt.id : "__wrong__" },
    };
  }

  if (q.questionType === "short_text") {
    const accepted = Array.isArray(sec.acceptedAnswers) ? sec.acceptedAnswers : [];
    return {
      correct: { answer: accepted[0] || "answer" },
      wrong: { answer: "__uat_definitely_wrong_answer_999__" },
    };
  }

  if (q.questionType === "drag_match") {
    const correctPairs = sec.correctPairs || {};
    const keys = Object.keys(correctPairs);
    const vals = Object.values(correctPairs);
    const wrongPairs = {};
    for (let i = 0; i < keys.length; i += 1) {
      wrongPairs[keys[i]] = vals[(i + 1) % vals.length];
    }
    return {
      correct: { pairs: correctPairs },
      wrong: { pairs: wrongPairs },
    };
  }

  if (q.questionType === "drag_order") {
    const correctOrder = Array.isArray(sec.correctOrder) ? sec.correctOrder : [];
    const wrongOrder = [...correctOrder].reverse();
    return {
      correct: { orderedIds: correctOrder },
      wrong: { orderedIds: wrongOrder },
    };
  }

  return {
    correct: {
      answer:
        "At this SIT booth I observed the interactive demo, discussed how the system validates inputs, and saw the architecture in action.",
    },
    wrong: { answer: "short" },
  };
}

async function main() {
  const scriptStartedAt = performance.now();
  let adminCookie = "";
  let boothCookie = "";
  let session = null;
  const players = [];
  let adminQuestionsById = new Map();
  let startedStates = [];

  await runCheck("1. GET /api/health returns ok", async () => {
    const res = await apiRequest("/api/health");
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(res.json?.ok === true, "Expected ok: true");
    assert(res.json?.data?.status === "ok", "Expected data.status === 'ok'");
    return `serverNow=${res.json.data.serverNow}`;
  });

  await runCheck("2. Staff login and booth role boundary", async () => {
    const adminLogin = await apiRequest("/api/admin/auth/login", {
      method: "POST",
      body: { credential: ADMIN_PASSWORD },
    });
    assert(adminLogin.status === 200, `Admin login expected 200, got ${adminLogin.status}`);
    assert(adminLogin.json?.data?.role === "admin", "Expected admin role");
    adminCookie = adminLogin.cookie;
    assert(adminCookie.length > 0, "Expected admin cookie");

    const boothLogin = await apiRequest("/api/admin/auth/login", {
      method: "POST",
      body: { credential: BOOTH_PIN },
    });
    assert(boothLogin.status === 200, `Booth login expected 200, got ${boothLogin.status}`);
    assert(boothLogin.json?.data?.role === "booth", "Expected booth role");
    boothCookie = boothLogin.cookie;
    assert(boothCookie.length > 0, "Expected booth cookie");

    const forbidden = await apiRequest("/api/admin/sessions", { cookie: boothCookie });
    assert(forbidden.status === 403, `Booth on /api/admin/sessions expected 403, got ${forbidden.status}`);

    const allowed = await apiRequest("/api/admin/verify/sessions", { cookie: boothCookie });
    assert(allowed.status === 200, `Booth on /api/admin/verify/sessions expected 200, got ${allowed.status}`);
    return "admin=200, booth->sessions=403, booth->verify=200";
  });

  await runCheck("3. Create & activate session, 8 not_started players hide assignments and secrets", async () => {
    const returnByAt = Date.now() + 25 * 60_000;
    const createRes = await apiRequest("/api/admin/sessions", {
      method: "POST",
      cookie: adminCookie,
      body: {
        name: `UAT Local ${new Date().toISOString().slice(11, 19)}`,
        returnRoomLocation: "SIT Block L, Level 3",
        playerDurationMinutes: 20,
        walkBackBufferMinutes: 15,
        returnByAt,
      },
    });
    assert(createRes.status === 201, `Create session expected 201, got ${createRes.status}`);
    session = createRes.json.data;

    const actRes = await apiRequest(`/api/admin/sessions/${session.id}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { action: "activate" },
    });
    assert(actRes.status === 200, `Activate session expected 200, got ${actRes.status}`);
    session = actRes.json.data.session;
    assert(session.status === "active", "Session must be active");

    for (let i = 1; i <= 8; i += 1) {
      const joinRes = await apiRequest("/api/sessions/join", {
        method: "POST",
        body: { joinCode: session.joinCode, nickname: `UATPlayer${i}` },
      });
      assert(joinRes.status === 201, `Join player ${i} expected 201, got ${joinRes.status}`);
      const leaks = scanForbiddenKeys(joinRes.json);
      assert(leaks.length === 0, `Secret leak in join response: ${leaks.join(", ")}`);
      players.push({
        token: joinRes.json.data.authToken,
        id: joinRes.json.data.player.id,
        playerCode: joinRes.json.data.player.playerCode,
        nickname: joinRes.json.data.player.nickname,
      });

      const stateRes = await apiRequest("/api/state", { playerToken: joinRes.json.data.authToken });
      assert(stateRes.status === 200, `State player ${i} expected 200, got ${stateRes.status}`);
      assert(stateRes.json.data.player.runStatus === "not_started", "Expected not_started");
      assert(
        Array.isArray(stateRes.json.data.assignments) && stateRes.json.data.assignments.length === 0,
        "Expected empty assignments while not_started"
      );
      const stateLeaks = scanForbiddenKeys(stateRes.json);
      assert(stateLeaks.length === 0, `Secret leak in not_started /api/state: ${stateLeaks.join(", ")}`);
    }

    return `session=${session.joinCode}, 8 players joined, 0 secret leaks`;
  });

  await runCheck("4. Starting 8 players caps runEndsAt to hardPlayCutoffAt (20m run)", async () => {
    startedStates = [];
    for (const p of players) {
      const startRes = await apiRequest("/api/sessions/start", {
        method: "POST",
        playerToken: p.token,
      });
      assert(startRes.status === 200, `Start ${p.nickname} expected 200, got ${startRes.status}`);
      const leaks = scanForbiddenKeys(startRes.json);
      assert(leaks.length === 0, `Secret leak in /api/sessions/start: ${leaks.join(", ")}`);
      const st = startRes.json.data;
      assert(st.player.runStatus === "running", "Expected running after start");
      assert(
        st.player.runEndsAt === session.hardPlayCutoffAt,
        `Expected runEndsAt (${st.player.runEndsAt}) === hardPlayCutoffAt (${session.hardPlayCutoffAt})`
      );
      assert(
        st.player.runEndsAt < st.player.runStartedAt + 20 * 60_000,
        "Expected runEndsAt < runStartedAt + 20m"
      );
      startedStates.push(st);
    }

    const sampleAssignmentId = startedStates[0].assignments[0]?.assignmentId;
    assert(sampleAssignmentId, "Expected at least 1 assignment after start");
    const detailRes = await apiRequest(`/api/questions/${sampleAssignmentId}`, {
      playerToken: players[0].token,
    });
    assert(detailRes.status === 200, `Question detail expected 200, got ${detailRes.status}`);
    const detailLeaks = scanForbiddenKeys(detailRes.json);
    assert(detailLeaks.length === 0, `Secret leak in /api/questions/[id]: ${detailLeaks.join(", ")}`);

    return `capped to hardPlayCutoffAt=${session.hardPlayCutoffAt}`;
  });

  await runCheck("5. 12 active booths deal 6 random booths/player and cover all 48 variants", async () => {
    const boothVariants = new Map();
    const orderSignatures = new Set();

    for (const st of startedStates) {
      assert(st.assignments.length === 6, `Expected 6 assignments, got ${st.assignments.length}`);
      const uniqueBoothsForPlayer = new Set(st.assignments.map((a) => a.boothId));
      assert(uniqueBoothsForPlayer.size === 6, "Expected 6 distinct booths per player");
      const sorted = [...st.assignments].sort((a, b) => a.displayOrder - b.displayOrder);
      orderSignatures.add(sorted.map((a) => a.boothId).join(","));

      for (const a of st.assignments) {
        if (!boothVariants.has(a.boothId)) {
          boothVariants.set(a.boothId, new Set());
        }
        boothVariants.get(a.boothId).add(a.questionId);
      }
    }

    assert(boothVariants.size === 12, `Expected 12 active booths covered, got ${boothVariants.size}`);
    for (const [boothId, qIds] of boothVariants.entries()) {
      assert(
        qIds.size === 4,
        `Booth ${boothId} dealt ${qIds.size} distinct variants across 8 players (expected 4)`
      );
    }
    assert(orderSignatures.size > 1, "All 8 players received the exact same booth order");
    return `12 booths x 4 distinct variants (48 total), ${orderSignatures.size} distinct booth orders`;
  });

  await runCheck("6. Deterministic grading, cooldown 429, and -120m expiry rejection", async () => {
    const qRes = await apiRequest("/api/admin/questions", { cookie: adminCookie });
    assert(qRes.status === 200, `GET /api/admin/questions expected 200, got ${qRes.status}`);
    for (const q of qRes.json.data) {
      adminQuestionsById.set(q.id, q);
    }

    const typesToVerify = ["mcq", "short_text", "drag_match", "drag_order"];
    const solvedAssignments = new Set();

    for (const qType of typesToVerify) {
      let chosen = null;
      for (let i = 0; i < players.length; i += 1) {
        const match = startedStates[i].assignments.find(
          (a) => a.questionType === qType && !solvedAssignments.has(a.assignmentId)
        );
        if (match) {
          chosen = { player: players[i], assignment: match };
          break;
        }
      }
      assert(chosen, `No assignment found for questionType=${qType}`);
      const adminQ = adminQuestionsById.get(chosen.assignment.questionId);
      assert(adminQ, `Admin question not found for ${chosen.assignment.questionId}`);
      const payloads = buildPayloadsForQuestion(adminQ);

      const subRes = await apiRequest(`/api/questions/${chosen.assignment.assignmentId}/submit`, {
        method: "POST",
        playerToken: chosen.player.token,
        body: { payload: payloads.correct },
      });
      assert(subRes.status === 200, `Submit ${qType} expected 200, got ${subRes.status}`);
      assert(subRes.json.data.isCorrect === true, `Expected ${qType} to be solved`);
      assert(
        subRes.json.data.pointsAwarded === adminQ.maxPoints,
        `Expected ${qType} points ${adminQ.maxPoints}, got ${subRes.json.data.pointsAwarded}`
      );
      solvedAssignments.add(chosen.assignment.assignmentId);
    }

    let cooldownTarget = null;
    for (let i = 0; i < players.length; i += 1) {
      const match = startedStates[i].assignments.find(
        (a) => a.questionType !== "open_text" && !solvedAssignments.has(a.assignmentId)
      );
      if (match) {
        cooldownTarget = { player: players[i], assignment: match };
        break;
      }
    }
    assert(cooldownTarget, "No deterministic assignment available for cooldown test");
    const wrongPayload = buildPayloadsForQuestion(
      adminQuestionsById.get(cooldownTarget.assignment.questionId)
    ).wrong;

    const wrongRes = await apiRequest(`/api/questions/${cooldownTarget.assignment.assignmentId}/submit`, {
      method: "POST",
      playerToken: cooldownTarget.player.token,
      body: { payload: wrongPayload },
    });
    assert(wrongRes.status === 200, `Wrong submit expected 200, got ${wrongRes.status}`);
    assert(wrongRes.json.data.isCorrect === false, "Expected wrong answer to be marked incorrect");

    const retryRes = await apiRequest(`/api/questions/${cooldownTarget.assignment.assignmentId}/submit`, {
      method: "POST",
      playerToken: cooldownTarget.player.token,
      body: { payload: wrongPayload },
    });
    assert(retryRes.status === 429, `Immediate retry expected 429, got ${retryRes.status}`);
    assert(
      retryRes.json?.error?.code === "COOLDOWN_ACTIVE",
      `Expected COOLDOWN_ACTIVE, got ${retryRes.json?.error?.code}`
    );

    const p3 = players[2];
    const expRes = await apiRequest(`/api/admin/players/${p3.id}/timer`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { action: "adjust", deltaMinutes: -120, reason: "UAT expire run test" },
    });
    assert(expRes.status === 200, `Adjust -120m expected 200, got ${expRes.status}`);

    const p3Assign = startedStates[2].assignments[0];
    const p3Payloads = buildPayloadsForQuestion(adminQuestionsById.get(p3Assign.questionId));
    const afterExpRes = await apiRequest(`/api/questions/${p3Assign.assignmentId}/submit`, {
      method: "POST",
      playerToken: p3.token,
      body: { payload: p3Payloads.correct },
    });
    assert(afterExpRes.status === 403, `Expired submit expected 403, got ${afterExpRes.status}`);
    const expCode = afterExpRes.json?.error?.code;
    assert(
      expCode === "TIME_EXPIRED" || expCode === "RUN_ENDED",
      `Expected TIME_EXPIRED or RUN_ENDED, got ${expCode}`
    );

    return `4 formats solved, cooldown=429, expire=${expCode}`;
  });

  await runCheck("7. open_text pending_review -> flag -> admin grading queue -> override + audit", async () => {
    let target = null;
    for (let i = 0; i < 2; i += 1) {
      const match = startedStates[i].assignments.find((a) => a.questionType === "open_text");
      if (match) {
        target = { player: players[i], assignment: match };
        break;
      }
    }
    assert(target, "No open_text assignment found on active players");

    const subRes = await apiRequest(`/api/questions/${target.assignment.assignmentId}/submit`, {
      method: "POST",
      playerToken: target.player.token,
      body: {
        payload: {
          answer:
            "I visited this SIT booth and saw the live project demo, including how the team tests edge cases with real users.",
        },
      },
    });
    assert(subRes.status === 200, `open_text submit expected 200, got ${subRes.status}`);
    assert(
      subRes.json.data.gradingStatus === "pending_review",
      `Expected pending_review, got ${subRes.json.data.gradingStatus}`
    );
    const submissionId = subRes.json.data.submissionId;

    const flagRes = await apiRequest(`/api/questions/${target.assignment.assignmentId}/flag`, {
      method: "POST",
      playerToken: target.player.token,
      body: { submissionId, reason: "Flagging for facilitator review in UAT" },
    });
    assert(flagRes.status === 200, `Flag expected 200, got ${flagRes.status}`);
    assert(flagRes.json.data.flagStatus === "player_flagged", "Expected player_flagged");

    const queueRes = await apiRequest(`/api/admin/grading?sessionId=${encodeURIComponent(session.id)}`, {
      cookie: adminCookie,
    });
    assert(queueRes.status === 200, `Grading queue expected 200, got ${queueRes.status}`);
    const foundInQueue = queueRes.json.data.items.some((it) => it.submissionId === submissionId);
    assert(foundInQueue, "Flagged submission not found in GET /api/admin/grading");

    const overrideRes = await apiRequest(`/api/admin/grading/${submissionId}/override`, {
      method: "POST",
      cookie: adminCookie,
      body: { overridePoints: 90, note: "Verified in UAT override", markSolved: true },
    });
    assert(overrideRes.status === 200, `Override expected 200, got ${overrideRes.status}`);
    assert(overrideRes.json.data.pointsAwarded === 90, "Expected override points 90");

    const auditRes = await apiRequest(
      `/api/admin/logs?tab=audit&sessionId=${encodeURIComponent(session.id)}`,
      { cookie: adminCookie }
    );
    assert(auditRes.status === 200, `Audit logs expected 200, got ${auditRes.status}`);
    const hasOverrideLog = auditRes.json.data.items.some(
      (log) => log.action === "GRADE_OVERRIDE" && log.targetId === submissionId
    );
    assert(hasOverrideLog, "GRADE_OVERRIDE audit log not found");

    return `submissionId=${submissionId}, overridden to 90 pts`;
  });

  await runCheck("8. Hint confirmation gate (409) and no-key 503 leaves aiAssistedCluesCount at 0", async () => {
    const p1 = players[0];
    const p1State = await apiRequest("/api/state", { playerToken: p1.token });
    assert(p1State.status === 200, `Pre-hint state expected 200, got ${p1State.status}`);
    const assign =
      p1State.json.data.assignments.find((a) => !a.isSolved && a.questionType !== "open_text") ||
      p1State.json.data.assignments.find((a) => !a.isSolved);
    assert(assign, "Expected an unsolved assignment on player 1 for hint check");

    const firstHint = await apiRequest(`/api/questions/${assign.assignmentId}/hints`, {
      method: "POST",
      playerToken: p1.token,
      body: { message: "Can you point me in the right direction?" },
    });
    assert(firstHint.status === 409, `First hint without confirmUnlock expected 409, got ${firstHint.status}`);
    assert(
      firstHint.json?.error?.code === "CONFIRMATION_REQUIRED",
      `Expected CONFIRMATION_REQUIRED, got ${firstHint.json?.error?.code}`
    );

    const confirmedHint = await apiRequest(`/api/questions/${assign.assignmentId}/hints`, {
      method: "POST",
      playerToken: p1.token,
      body: { message: "Can you point me in the right direction?", confirmUnlock: true },
      allow5xx: true,
    });
    assert(confirmedHint.status === 503, `Confirmed hint without key expected 503, got ${confirmedHint.status}`);
    assert(
      confirmedHint.json?.error?.code === "AI_HINT_UNAVAILABLE",
      `Expected AI_HINT_UNAVAILABLE, got ${confirmedHint.json?.error?.code}`
    );

    const stateRes = await apiRequest("/api/state", { playerToken: p1.token });
    assert(stateRes.status === 200, `State after failed hint expected 200, got ${stateRes.status}`);
    assert(
      stateRes.json.data.progress.aiAssistedCluesCount === 0,
      `Expected aiAssistedCluesCount 0, got ${stateRes.json.data.progress.aiAssistedCluesCount}`
    );

    return "409 CONFIRMATION_REQUIRED -> 503 AI_HINT_UNAVAILABLE, hints=0";
  });

  await runCheck("9. Admin pause/resume/adjust +5 and rescue-player with audit logs", async () => {
    const p2 = players[1];
    const p2State = await apiRequest("/api/state", { playerToken: p2.token });
    assert(p2State.status === 200, `Pre-pause state expected 200, got ${p2State.status}`);
    const p2Assign =
      p2State.json.data.assignments.find((a) => !a.isSolved && a.questionType !== "open_text") ||
      p2State.json.data.assignments.find((a) => !a.isSolved) ||
      startedStates[1].assignments[0];
    const p2Payloads = buildPayloadsForQuestion(adminQuestionsById.get(p2Assign.questionId));

    const pauseRes = await apiRequest(`/api/admin/players/${p2.id}/timer`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { action: "pause", reason: "UAT pause test" },
    });
    assert(pauseRes.status === 200, `Pause expected 200, got ${pauseRes.status}`);

    const whilePaused = await apiRequest(`/api/questions/${p2Assign.assignmentId}/submit`, {
      method: "POST",
      playerToken: p2.token,
      body: { payload: p2Payloads.correct },
    });
    assert(whilePaused.status === 403, `Submit while paused expected 403, got ${whilePaused.status}`);
    assert(
      whilePaused.json?.error?.code === "RUN_PAUSED",
      `Expected RUN_PAUSED, got ${whilePaused.json?.error?.code}`
    );

    const resumeRes = await apiRequest(`/api/admin/players/${p2.id}/timer`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { action: "resume", reason: "UAT resume test" },
    });
    assert(resumeRes.status === 200, `Resume expected 200, got ${resumeRes.status}`);
    const beforeAdjustEndsAt = resumeRes.json.data.player.runEndsAt;

    const afterResume = await apiRequest(`/api/questions/${p2Assign.assignmentId}/submit`, {
      method: "POST",
      playerToken: p2.token,
      body: { payload: p2Payloads.correct },
    });
    assert(afterResume.status === 200, `Submit after resume expected 200, got ${afterResume.status}`);

    const adjustRes = await apiRequest(`/api/admin/players/${p2.id}/timer`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { action: "adjust", deltaMinutes: 5, reason: "UAT +5m test" },
    });
    assert(adjustRes.status === 200, `Adjust +5 expected 200, got ${adjustRes.status}`);
    assert(
      adjustRes.json.data.player.runEndsAt > beforeAdjustEndsAt,
      "Expected runEndsAt to increase after +5m adjust"
    );

    const excludedBoothId = startedStates[1].assignments[0].boothId;
    const rescueRes = await apiRequest(`/api/admin/sessions/${session.id}/rescue-player`, {
      method: "POST",
      cookie: adminCookie,
      body: {
        nickname: "RescuedUAT",
        remainingMinutes: 14,
        seededPoints: 250,
        seededSolvedCount: 3,
        excludedBoothIds: [excludedBoothId],
        supersedePlayerId: p2.id,
        reason: "UAT rescue phone died",
      },
    });
    assert(rescueRes.status === 201, `Rescue expected 201, got ${rescueRes.status}`);
    assert(Boolean(rescueRes.json.data.reconnectToken), "Expected reconnectToken");
    assert(rescueRes.json.data.supersededPlayerId === p2.id, "Expected supersededPlayerId === p2.id");
    assert(rescueRes.json.data.excludedBoothCount === 1, "Expected excludedBoothCount === 1");

    const oldSubmit = await apiRequest(`/api/questions/${p2Assign.assignmentId}/submit`, {
      method: "POST",
      playerToken: p2.token,
      body: { payload: p2Payloads.correct },
    });
    assert(oldSubmit.status === 403, `Superseded player submit expected 403, got ${oldSubmit.status}`);
    assert(
      oldSubmit.json?.error?.code === "PLAYER_SUPERSEDED",
      `Expected PLAYER_SUPERSEDED, got ${oldSubmit.json?.error?.code}`
    );

    const auditRes = await apiRequest(
      `/api/admin/logs?tab=audit&sessionId=${encodeURIComponent(session.id)}`,
      { cookie: adminCookie }
    );
    const actions = new Set(auditRes.json.data.items.map((l) => l.action));
    for (const reqAction of ["PLAYER_PAUSE", "PLAYER_RESUME", "PLAYER_TIMER_ADJUST", "PLAYER_RESCUE_RUN"]) {
      assert(actions.has(reqAction), `Missing audit log action: ${reqAction}`);
    }

    return `pause/resume/+5m ok, rescue token issued, old player superseded`;
  });

  await runCheck("10. Death by AI full round lifecycle without changing quest scores or hints", async () => {
    const partyPlayers = [players[0], players[2]];
    const beforeSnapshots = [];
    for (const p of partyPlayers) {
      const st = await apiRequest("/api/state", { playerToken: p.token });
      assert(st.status === 200, `Pre-party state expected 200, got ${st.status}`);
      beforeSnapshots.push({
        totalPoints: st.json.data.progress.scoreBreakdown.totalPoints,
        aiHints: st.json.data.progress.aiAssistedCluesCount,
      });
    }

    const startParty = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "start", gameSlug: "death_by_ai" },
    });
    assert(startParty.status === 200, `Party start expected 200, got ${startParty.status}`);
    const gameId = startParty.json.data.activeGame?.id;
    const roundId = startParty.json.data.activeGame?.currentRound?.id;
    assert(gameId && roundId, "Expected active party game and round");
    assert(startParty.json.data.activeGame.currentRound.phase === "prompting", "Expected prompting phase");

    const toSubmitting = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toSubmitting.status === 200, `Advance to submitting expected 200, got ${toSubmitting.status}`);
    assert(toSubmitting.json.data.activeGame.currentRound.phase === "submitting", "Expected submitting phase");

    const entryIds = [];
    for (let i = 0; i < partyPlayers.length; i += 1) {
      const sub = await apiRequest("/api/party/submit", {
        method: "POST",
        playerToken: partyPlayers[i].token,
        body: {
          partyRoundId: roundId,
          action: "submit",
          payload: { survivalPlan: `Build an emergency bypass router and escape via Block L stairs #${i + 1}` },
        },
      });
      assert(sub.status === 200, `Party submit ${i + 1} expected 200, got ${sub.status}`);
      entryIds.push(sub.json.data.entryId);
    }

    const toReveal = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toReveal.status === 200, `Advance to reveal expected 200, got ${toReveal.status}`);
    assert(toReveal.json.data.activeGame.currentRound.phase === "reveal", "Expected reveal phase");
    const verdicts = toReveal.json.data.activeGame.currentRound.results?.verdicts || [];
    assert(verdicts.length === 2, `Expected 2 fallback verdicts, got ${verdicts.length}`);

    const toVoting = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toVoting.status === 200, `Advance to voting expected 200, got ${toVoting.status}`);
    assert(toVoting.json.data.activeGame.currentRound.phase === "voting", "Expected voting phase");

    const vote0 = await apiRequest("/api/party/submit", {
      method: "POST",
      playerToken: partyPlayers[0].token,
      body: { partyRoundId: roundId, action: "vote", payload: { entryId: entryIds[1] } },
    });
    assert(vote0.status === 200, `Vote 1 expected 200, got ${vote0.status}`);

    const vote1 = await apiRequest("/api/party/submit", {
      method: "POST",
      playerToken: partyPlayers[1].token,
      body: { partyRoundId: roundId, action: "vote", payload: { entryId: entryIds[0] } },
    });
    assert(vote1.status === 200, `Vote 2 expected 200, got ${vote1.status}`);

    const toResults = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toResults.status === 200, `Advance to results expected 200, got ${toResults.status}`);
    assert(toResults.json.data.activeGame.currentRound.phase === "results", "Expected results phase");

    const endParty = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "end", partyGameId: gameId },
    });
    assert(endParty.status === 200, `End party expected 200, got ${endParty.status}`);
    assert(endParty.json.data.activeGame === null, "Expected activeGame to be null after end");

    for (let i = 0; i < partyPlayers.length; i += 1) {
      const st = await apiRequest("/api/state", { playerToken: partyPlayers[i].token });
      assert(st.status === 200, `Post-party state expected 200, got ${st.status}`);
      assert(
        st.json.data.progress.scoreBreakdown.totalPoints === beforeSnapshots[i].totalPoints,
        "Party game changed player quest score"
      );
      assert(
        st.json.data.progress.aiAssistedCluesCount === beforeSnapshots[i].aiHints,
        "Party game changed player AI hint count"
      );
    }

    return "prompting -> submitting -> reveal (fallback) -> voting -> results -> end, quest scores unchanged";
  });

  await runCheck("11. Parent-friendly safety filter + Human or AI? full lifecycle & zero DevTools leak", async () => {
    const hostPlayers = [players[0], players[2]];
    // Add a spectator (joins session without submitting in Human or AI? to verify open voting).
    const specJoin = await apiRequest("/api/sessions/join", {
      method: "POST",
      body: { joinCode: session.joinCode, nickname: "ParentSpec" },
    });
    assert(specJoin.status === 201, `Spectator join expected 201, got ${specJoin.status}`);
    const spectator = {
      token: specJoin.json.data.authToken,
      id: specJoin.json.data.player.id,
    };

    const beforeSnapshots = [];
    for (const p of hostPlayers) {
      const st = await apiRequest("/api/state", { playerToken: p.token });
      assert(st.status === 200, `Pre-HAI state expected 200, got ${st.status}`);
      beforeSnapshots.push({
        totalPoints: st.json.data.progress.scoreBreakdown.totalPoints,
        aiHints: st.json.data.progress.aiAssistedCluesCount,
      });
    }

    const startHai = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "start", gameSlug: "human_or_ai" },
    });
    assert(startHai.status === 200, `HAI start expected 200, got ${startHai.status}`);
    const gameId = startHai.json.data.activeGame?.id;
    const roundId = startHai.json.data.activeGame?.currentRound?.id;
    assert(gameId && roundId, "Expected active HAI game and round");
    assert(startHai.json.data.activeGame.gameSlug === "human_or_ai", "Expected gameSlug=human_or_ai");

    const toSubmitting = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toSubmitting.status === 200, `HAI advance to submitting expected 200, got ${toSubmitting.status}`);
    assert(toSubmitting.json.data.activeGame.currentRound.phase === "submitting", "Expected submitting");

    // Layer 1 PG safety filter checks (profanity, SG vulgarity, link).
    for (const bad of ["what the fuck bro", "knn this bot lah", "visit https://spam.example.com"]) {
      const badRes = await apiRequest("/api/party/submit", {
        method: "POST",
        playerToken: hostPlayers[0].token,
        body: { partyRoundId: roundId, action: "submit", payload: { responseText: bad } },
      });
      assert(badRes.status === 400, `Unsafe submit expected 400, got ${badRes.status} for "${bad}"`);
      assert(
        badRes.json?.error?.code === "INAPPROPRIATE_CONTENT",
        `Expected INAPPROPRIATE_CONTENT, got ${badRes.json?.error?.code}`
      );
    }

    const safeAnswers = [
      "Send one friend ahead to chop a table with a tissue packet lah.",
      "Pretend I am checking an urgent spreadsheet so I look busy.",
    ];
    const entryIds = [];
    for (let i = 0; i < hostPlayers.length; i += 1) {
      const sub = await apiRequest("/api/party/submit", {
        method: "POST",
        playerToken: hostPlayers[i].token,
        body: {
          partyRoundId: roundId,
          action: "submit",
          payload: { responseText: safeAnswers[i] },
        },
      });
      assert(sub.status === 200, `HAI safe submit ${i + 1} expected 200, got ${sub.status}`);
      entryIds.push(sub.json.data.entryId);
    }

    // Check public state strips non-self payloads during submitting.
    const subState = await apiRequest("/api/party/state", { playerToken: hostPlayers[0].token });
    assert(subState.status === 200, "HAI state during submitting expected 200");
    const otherEntry = subState.json.data.entries.find((e) => e.playerId !== hostPlayers[0].id);
    assert(otherEntry, "Expected other player entry in list");
    assert(
      otherEntry.payload?.responseText === undefined && otherEntry.payload?.submitted === true,
      "Expected non-self payload stripped in submitting"
    );

    // Advance -> reveal (lineupPublishedToTv must start false for Host Safety Check).
    const toReveal = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toReveal.status === 200, `HAI advance to reveal expected 200, got ${toReveal.status}`);
    assert(toReveal.json.data.activeGame.currentRound.phase === "reveal", "Expected reveal");
    assert(
      toReveal.json.data.activeGame.currentRound.results.lineupPublishedToTv === false,
      "Expected lineupPublishedToTv === false at start of reveal"
    );

    const hiddenRevealPub = await apiRequest("/api/party/state", { playerToken: spectator.token });
    assert(
      hiddenRevealPub.json.data.activeGame.currentRound.results.lineup.length === 0,
      "Expected empty public lineup before host publishes"
    );

    // Verify admin CAN see the AI badge privately in Host Safety Check.
    const adminLineup = toReveal.json.data.activeGame.currentRound.results.lineup;
    assert(adminLineup.length === 3, `Expected 3 lineup cards (2 humans + 1 AI), got ${adminLineup.length}`);
    assert(adminLineup.filter((c) => c.isAi === true).length === 1, "Expected exactly 1 AI impostor card");

    // Advance -> voting (auto-publishes lineup).
    const toVoting = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toVoting.status === 200, `HAI advance to voting expected 200, got ${toVoting.status}`);
    assert(toVoting.json.data.activeGame.currentRound.phase === "voting", "Expected voting");

    // Zero DevTools leak on /api/party/state AND /api/admin/sessions/[id]/projector during voting!
    const voteStatePub = await apiRequest("/api/party/state", { playerToken: spectator.token });
    const projPub = await apiRequest(`/api/admin/sessions/${session.id}/projector`, {
      cookie: adminCookie,
    });
    assert(projPub.status === 200, "Projector state expected 200");
    for (const [label, payload] of [
      ["party/state", voteStatePub.json.data.activeGame.currentRound.results],
      ["projector", projPub.json.data.activePartyGame.currentRound.results],
    ]) {
      assert(payload.aiCardId === undefined, `${label} leaked aiCardId during voting`);
      assert(payload.detectivePlayerIds === undefined, `${label} leaked detectivePlayerIds`);
      assert(payload.topBlufferCardId === undefined, `${label} leaked topBlufferCardId`);
      assert(payload.hiddenEntryIds === undefined, `${label} leaked hiddenEntryIds`);
      assert(payload.lineup.length === 3, `${label} expected 3 anonymized cards`);
      for (const card of payload.lineup) {
        assert(card.isAi === undefined, `${label} leaked card.isAi`);
        assert(card.playerId === undefined, `${label} leaked card.playerId`);
        assert(card.playerCode === undefined, `${label} leaked card.playerCode`);
        assert(card.nickname === undefined, `${label} leaked card.nickname`);
        assert(card.entryId === undefined, `${label} leaked card.entryId`);
      }
    }

    // Spectator voting works even without submitting an entry!
    const specLineup = voteStatePub.json.data.activeGame.currentRound.results.lineup;
    const specVote = await apiRequest("/api/party/submit", {
      method: "POST",
      playerToken: spectator.token,
      body: { partyRoundId: roundId, action: "vote", payload: { entryId: specLineup[0].cardId } },
    });
    assert(specVote.status === 200, `Spectator vote expected 200, got ${specVote.status}`);

    // Host moderate hide removes card from public lineup + Safe Screen toggle works.
    const hideRes = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "moderate", partyGameId: gameId, entryId: entryIds[0], hidden: true },
    });
    assert(hideRes.status === 200, `Moderate hide expected 200, got ${hideRes.status}`);
    const afterHidePub = await apiRequest("/api/party/state", { playerToken: spectator.token });
    assert(
      afterHidePub.json.data.activeGame.currentRound.results.lineup.length === 2,
      `Expected 2 cards left after hiding 1, got ${afterHidePub.json.data.activeGame.currentRound.results.lineup.length}`
    );

    const safeOn = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "toggle_safe_screen", partyGameId: gameId, safeScreenActive: true },
    });
    assert(safeOn.status === 200 && safeOn.json.data.activeGame.currentRound.results.safeScreenActive === true, "Safe screen ON failed");

    const projSafe = await apiRequest(`/api/admin/sessions/${session.id}/projector`, { cookie: adminCookie });
    assert(projSafe.json.data.activePartyGame.currentRound.results.safeScreenActive === true, "Projector did not reflect safeScreenActive");

    // Advance -> results unmasks AI + leaderboard.
    const toResults = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });
    assert(toResults.status === 200, `HAI advance to results expected 200, got ${toResults.status}`);
    const resObj = toResults.json.data.activeGame.currentRound.results;
    assert(resObj.aiCardId === "ai_impostor_1", "Expected aiCardId unmasked at results");
    assert(typeof resObj.fooledPercent === "number", "Expected fooledPercent at results");

    const endHai = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "end", partyGameId: gameId },
    });
    assert(endHai.status === 200 && endHai.json.data.activeGame === null, "Expected HAI ended cleanly");

    // Verify quest scores & AI hint counts untouched.
    for (let i = 0; i < hostPlayers.length; i += 1) {
      const st = await apiRequest("/api/state", { playerToken: hostPlayers[i].token });
      assert(st.json.data.progress.scoreBreakdown.totalPoints === beforeSnapshots[i].totalPoints, "HAI changed quest score");
      assert(st.json.data.progress.aiAssistedCluesCount === beforeSnapshots[i].aiHints, "HAI changed hint count");
    }

    return "PG filter blocked 3/3 bad inputs, 0 DevTools leaks, spectator vote, moderate hide, safe screen & unmask ok";
  });

  const totalWallMs = Math.round(performance.now() - scriptStartedAt);
  const failedChecks = results.filter((r) => !r.ok);
  const statusSummary = Array.from(metrics.statusCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([code, count]) => `${code}:${count}`)
    .join(", ");

  console.log("\n--- UAT Summary ---");
  console.log(`Checks: ${results.length - failedChecks.length}/${results.length} passed`);
  console.log(`Requests: ${metrics.totalRequests} (${statusSummary})`);
  console.log(`Unexpected 5xx: ${metrics.unexpected5xx.length}`);
  console.log(`Slowest request: ${Math.round(metrics.slowestMs)}ms (${metrics.slowestLabel})`);
  console.log(`Total wall time: ${totalWallMs}ms`);

  if (metrics.unexpected5xx.length > 0) {
    console.error("Unexpected 5xx responses:", metrics.unexpected5xx.join("; "));
    process.exit(1);
  }
  if (failedChecks.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal UAT error:", err);
  process.exit(1);
});
