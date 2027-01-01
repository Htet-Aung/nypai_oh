const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "nyp-sit-admin-dev";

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

function parseArgs(argv) {
  const args = {
    players: 70,
    durationSeconds: 60,
    baseUrl: (process.env.BASE_URL || "http://localhost:3100").replace(/\/+$/, ""),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--players" && argv[i + 1]) {
      args.players = Math.max(1, Number.parseInt(argv[i + 1], 10) || 70);
      i += 1;
    } else if (token === "--duration-seconds" && argv[i + 1]) {
      args.durationSeconds = Math.max(5, Number.parseInt(argv[i + 1], 10) || 60);
      i += 1;
    } else if (token === "--base-url" && argv[i + 1]) {
      args.baseUrl = argv[i + 1].replace(/\/+$/, "");
      i += 1;
    }
  }

  return args;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitteredDelay(baseMs, jitterMs) {
  return Math.max(50, baseMs + Math.round((Math.random() * 2 - 1) * jitterMs));
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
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

function buildPayloadForQuestion(q) {
  const sec = q?.secretConfig || {};
  if (q?.questionType === "mcq") {
    return { optionId: sec.correctOptionId || "a" };
  }
  if (q?.questionType === "short_text") {
    const accepted = Array.isArray(sec.acceptedAnswers) ? sec.acceptedAnswers : [];
    return { answer: accepted[0] || "answer" };
  }
  if (q?.questionType === "drag_match") {
    return { pairs: sec.correctPairs || {} };
  }
  if (q?.questionType === "drag_order") {
    return { orderedIds: Array.isArray(sec.correctOrder) ? sec.correctOrder : [] };
  }
  return {
    answer:
      "At this SIT booth I observed the live demo and learned how the team evaluates real-world inputs.",
  };
}

async function main() {
  const config = parseArgs(process.argv.slice(2));
  const stats = {
    totalRequests: 0,
    statusCounts: new Map(),
    count5xx: 0,
    networkErrors: 0,
    stateLatenciesMs: [],
    secretLeaks: [],
  };

  async function apiRequest(path, options = {}) {
    const {
      method = "GET",
      body,
      cookie,
      playerToken,
      trackStateLatency = false,
      sampleSecrets = false,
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

    const t0 = performance.now();
    let response;
    try {
      response = await fetch(`${config.baseUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      stats.totalRequests += 1;
      stats.networkErrors += 1;
      return { status: 0, json: null, cookie: "" };
    }
    const elapsedMs = performance.now() - t0;

    stats.totalRequests += 1;
    stats.statusCounts.set(
      response.status,
      (stats.statusCounts.get(response.status) ?? 0) + 1
    );
    if (response.status >= 500) {
      stats.count5xx += 1;
    }
    if (trackStateLatency) {
      stats.stateLatenciesMs.push(elapsedMs);
    }

    let json = null;
    const text = await response.text();
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (sampleSecrets && json) {
      const leaks = scanForbiddenKeys(json);
      if (leaks.length > 0) {
        stats.secretLeaks.push(`${path}: ${leaks.slice(0, 3).join(", ")}`);
      }
    }

    return {
      status: response.status,
      json,
      cookie: extractCookieHeader(response),
    };
  }

  const loginRes = await apiRequest("/api/admin/auth/login", {
    method: "POST",
    body: { credential: ADMIN_PASSWORD },
  });
  if (loginRes.status !== 200 || !loginRes.cookie) {
    console.error(`Admin login failed (${loginRes.status})`);
    process.exit(1);
  }
  const adminCookie = loginRes.cookie;

  const [questionsRes, createSessionRes] = await Promise.all([
    apiRequest("/api/admin/questions", { cookie: adminCookie }),
    apiRequest("/api/admin/sessions", {
      method: "POST",
      cookie: adminCookie,
      body: {
        name: `LoadTest ${config.players}p ${new Date().toISOString().slice(11, 19)}`,
        returnRoomLocation: "SIT Block L, Level 3",
        playerDurationMinutes: 20,
        walkBackBufferMinutes: 15,
        returnByAt: Date.now() + 90 * 60_000,
      },
    }),
  ]);

  if (questionsRes.status !== 200 || createSessionRes.status !== 201) {
    console.error(
      `Setup failed: questions=${questionsRes.status}, session=${createSessionRes.status}`
    );
    process.exit(1);
  }

  const questionsById = new Map(questionsRes.json.data.map((q) => [q.id, q]));
  const activeBoothIds = new Set(
    questionsRes.json.data.filter((q) => q.isActive).map((q) => q.boothId)
  );
  const expectedBoothCount = Math.min(6, activeBoothIds.size);

  const session = createSessionRes.json.data;
  const actRes = await apiRequest(`/api/admin/sessions/${session.id}`, {
    method: "PATCH",
    cookie: adminCookie,
    body: { action: "activate" },
  });
  if (actRes.status !== 200) {
    console.error(`Session activate failed (${actRes.status})`);
    process.exit(1);
  }

  const testStartedAt = performance.now();
  const virtualPlayers = [];
  const staggerWindowMs = Math.min(6000, Math.max(1000, config.players * 50));
  const batchSize = 5;

  for (let start = 0; start < config.players; start += batchSize) {
    const batch = [];
    for (let i = start; i < Math.min(config.players, start + batchSize); i += 1) {
      batch.push(
        (async () => {
          const joinRes = await apiRequest("/api/sessions/join", {
            method: "POST",
            body: { joinCode: session.joinCode, nickname: `LoadP${i + 1}` },
            sampleSecrets: i < 5,
          });
          if (joinRes.status !== 201 || !joinRes.json?.data?.authToken) {
            return null;
          }
          const token = joinRes.json.data.authToken;
          const startRes = await apiRequest("/api/sessions/start", {
            method: "POST",
            playerToken: token,
            sampleSecrets: i < 5,
          });
          if (startRes.status !== 200 || !startRes.json?.data?.assignments) {
            return null;
          }
          return {
            index: i,
            id: joinRes.json.data.player.id,
            token,
            assignments: startRes.json.data.assignments,
          };
        })()
      );
    }
    const created = await Promise.all(batch);
    for (const p of created) {
      if (p) virtualPlayers.push(p);
    }
    if (start + batchSize < config.players) {
      const pauseMs = Math.round(staggerWindowMs / Math.ceil(config.players / batchSize));
      await sleep(pauseMs);
    }
  }

  const endAt = performance.now() + config.durationSeconds * 1000;

  async function runPlayerLoop(vp) {
    let nextSubmitIdx = 0;
    let pollCount = 0;
    const submitIntervalPolls = Math.max(
      1,
      Math.floor((config.durationSeconds / 2) / Math.max(1, vp.assignments.length))
    );

    await sleep(Math.round(Math.random() * 1500));

    while (performance.now() < endAt) {
      pollCount += 1;
      await apiRequest("/api/state", {
        playerToken: vp.token,
        trackStateLatency: true,
        sampleSecrets: vp.index < 5 && pollCount === 1,
      });

      if (
        nextSubmitIdx < vp.assignments.length &&
        pollCount % submitIntervalPolls === 0 &&
        performance.now() < endAt
      ) {
        const assignment = vp.assignments[nextSubmitIdx];
        nextSubmitIdx += 1;

        await apiRequest(`/api/questions/${assignment.assignmentId}`, {
          playerToken: vp.token,
          sampleSecrets: vp.index < 3 && nextSubmitIdx === 1,
        });

        const adminQ = questionsById.get(assignment.questionId);
        await apiRequest(`/api/questions/${assignment.assignmentId}/submit`, {
          method: "POST",
          playerToken: vp.token,
          body: { payload: buildPayloadForQuestion(adminQ) },
        });
      }

      const waitMs = jitteredDelay(2000, 300);
      const remaining = endAt - performance.now();
      if (remaining <= 0) break;
      await sleep(Math.min(waitMs, remaining));
    }
  }

  async function runPartySubset() {
    const subset = virtualPlayers.slice(0, Math.min(6, virtualPlayers.length));
    if (subset.length < 2) return;

    await sleep(Math.min(3000, Math.floor(config.durationSeconds * 150)));
    if (performance.now() >= endAt) return;

    const started = await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "start", gameSlug: "death_by_ai" },
    });
    const gameId = started.json?.data?.activeGame?.id;
    const roundId = started.json?.data?.activeGame?.currentRound?.id;
    if (!gameId || !roundId) return;

    await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });

    const entryIds = [];
    for (let i = 0; i < subset.length; i += 1) {
      const sub = await apiRequest("/api/party/submit", {
        method: "POST",
        playerToken: subset[i].token,
        body: {
          partyRoundId: roundId,
          action: "submit",
          payload: { survivalPlan: `Load test survival plan #${i + 1} via SIT lab` },
        },
      });
      if (sub.status === 200 && sub.json?.data?.entryId) {
        entryIds.push({ player: subset[i], entryId: sub.json.data.entryId });
      }
    }

    await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });

    await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });

    if (entryIds.length >= 2) {
      for (let i = 0; i < entryIds.length; i += 1) {
        const target = entryIds[(i + 1) % entryIds.length];
        await apiRequest("/api/party/submit", {
          method: "POST",
          playerToken: entryIds[i].player.token,
          body: {
            partyRoundId: roundId,
            action: "vote",
            payload: { entryId: target.entryId },
          },
        });
      }
    }

    await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "advance", partyGameId: gameId },
    });

    await apiRequest("/api/admin/party", {
      method: "POST",
      cookie: adminCookie,
      body: { sessionId: session.id, action: "end", partyGameId: gameId },
    });
  }

  await Promise.all([
    ...virtualPlayers.map((vp) => runPlayerLoop(vp)),
    runPartySubset(),
  ]);

  const totalWallSec = Math.max(0.001, (performance.now() - testStartedAt) / 1000);
  const sortedState = [...stats.stateLatenciesMs].sort((a, b) => a - b);
  const p50 = Math.round(percentile(sortedState, 50));
  const p95 = Math.round(percentile(sortedState, 95));
  const p99 = Math.round(percentile(sortedState, 99));
  const maxState = sortedState.length > 0 ? Math.round(sortedState[sortedState.length - 1]) : 0;
  const throughput = (stats.totalRequests / totalWallSec).toFixed(1);

  const histogram = Array.from(stats.statusCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([code, count]) => `${code}:${count}`)
    .join(", ");

  let assignmentInvariantOk = true;
  for (const vp of virtualPlayers) {
    const boothSet = new Set(vp.assignments.map((a) => a.boothId));
    if (vp.assignments.length !== expectedBoothCount || boothSet.size !== expectedBoothCount) {
      assignmentInvariantOk = false;
      break;
    }
  }

  const failures = [];
  if (virtualPlayers.length !== config.players) {
    failures.push(`Expected ${config.players} players created, got ${virtualPlayers.length}`);
  }
  if (!assignmentInvariantOk) {
    failures.push(`Not every player received 1 assignment per active booth (${expectedBoothCount})`);
  }
  if (stats.secretLeaks.length > 0) {
    failures.push(`Secret keys leaked: ${stats.secretLeaks.join("; ")}`);
  }
  if (stats.count5xx > 0) {
    failures.push(`Observed ${stats.count5xx} 5xx responses`);
  }
  if (stats.networkErrors > 0) {
    failures.push(`Observed ${stats.networkErrors} network errors`);
  }

  console.log("--- Load Test Summary ---");
  console.log(`Target: ${config.baseUrl} | Players: ${virtualPlayers.length}/${config.players} | Duration: ${config.durationSeconds}s`);
  console.log(`Total requests: ${stats.totalRequests} | Throughput: ${throughput} req/s`);
  console.log(`Status histogram: ${histogram}`);
  console.log(`5xx count: ${stats.count5xx} | Network errors: ${stats.networkErrors}`);
  console.log(`/api/state latency (n=${sortedState.length}): p50=${p50}ms p95=${p95}ms p99=${p99}ms max=${maxState}ms`);
  console.log(`Invariants: players=${virtualPlayers.length === config.players ? "PASS" : "FAIL"}, booths=${assignmentInvariantOk ? "PASS" : "FAIL"}, secrets=${stats.secretLeaks.length === 0 ? "PASS" : "FAIL"}, zero5xx=${stats.count5xx === 0 ? "PASS" : "FAIL"}`);

  if (failures.length > 0) {
    for (const f of failures) {
      console.error(`FAIL: ${f}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal load test error:", err);
  process.exit(1);
});
