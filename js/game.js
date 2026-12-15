// game.js
// Bugün Tohumlanır mı? — Kahoot Tarzı Çok Oyunculu Sınıf Quizi Motoru
// Öğretmen (Host / Tahta) ve Öğrenci (Player / Telefon) akışlarını,
// puanlama ve hız eşitlik bozmayı, soru sonu İlk 3 liderlik tablosunu
// ve finalde 3 -> 2 -> 1 sıralı podyum animasyonunu yönetir.

(function () {
  const DECISIONS = window.DECISIONS;
  const QUESTIONS_BANK = window.QUESTIONS_BANK;

  const SHAPES = ["▲", "◆", "●", "■"];
  const DECISION_ICONS = {
    today: "💉",
    wait12: "🕐",
    monitor: "🔎",
    noAI: "🚫",
  };

  // Her doğru cevap 1000 taban puan + 0..48 arası hız bonusu kazandırır.
  // 20 soruda maksimum hız bonusu toplamı 20 * 48 = 960 < 1000 olduğundan,
  // daha fazla doğrusu olan öğrenci HER ZAMAN daha az doğrusu olandan üstte yer alır;
  // eşit doğru sayısında ise daha hızlı doğru cevaplayan öğrenci öne geçer.
  const BASE_CORRECT_POINTS = 1000;
  const MAX_SPEED_BONUS = 48;

  const SAMPLE_BOT_NAMES = [
    "Ayşe Yılmaz",
    "Mehmet Kaya",
    "Zeynep Demir",
    "Mustafa Şahin",
    "Elif Çelik",
    "Burak Yıldız",
    "Selin Arslan",
    "Emre Aydın",
  ];

  /* =========================================================================
     Ses Efektleri Sentezleyici (Web Audio API — Harici ses dosyası gerektirmez)
     ========================================================================= */
  const SoundFX = {
    enabled: true,
    ctx: null,
    ensure() {
      if (!this.enabled) return null;
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch (_) {
        return null;
      }
    },
    tone(freq, dur, type, gainVal, delaySec) {
      try {
        const ctx = this.ensure();
        if (!ctx) return;
        const now = ctx.currentTime + (delaySec || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(gainVal || 0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (_) {}
    },
    joinPop() {
      this.tone(523.25, 0.09, "sine", 0.12, 0);
      this.tone(659.25, 0.13, "sine", 0.14, 0.07);
    },
    tick(urgent) {
      this.tone(urgent ? 880 : 620, 0.06, "sine", urgent ? 0.11 : 0.06, 0);
    },
    countdownBeat(finalBeat) {
      this.tone(finalBeat ? 784 : 440, finalBeat ? 0.25 : 0.14, "triangle", 0.16, 0);
    },
    revealGong() {
      this.tone(392, 0.18, "triangle", 0.16, 0);
      this.tone(523.25, 0.28, "triangle", 0.18, 0.12);
    },
    leaderboardChime() {
      [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.2, "triangle", 0.14, i * 0.09));
    },
    podiumStep(rank) {
      if (rank === 3) {
        this.tone(440, 0.18, "triangle", 0.16, 0);
        this.tone(554.37, 0.32, "triangle", 0.18, 0.12);
      } else if (rank === 2) {
        this.tone(493.88, 0.18, "triangle", 0.17, 0);
        this.tone(659.25, 0.35, "triangle", 0.19, 0.12);
      } else if (rank === 1) {
        // Şampiyonluk fanfarı
        const notes = [
          [523.25, 0.14, 0],
          [659.25, 0.14, 0.12],
          [783.99, 0.16, 0.24],
          [1046.5, 0.55, 0.38],
        ];
        notes.forEach(([f, d, t]) => this.tone(f, d, "triangle", 0.22, t));
      }
    },
    playerResult(correct) {
      if (correct) {
        this.tone(587.33, 0.12, "sine", 0.15, 0);
        this.tone(880, 0.24, "sine", 0.17, 0.1);
      } else {
        this.tone(311.13, 0.16, "sawtooth", 0.1, 0);
        this.tone(233.08, 0.26, "sawtooth", 0.1, 0.14);
      }
    },
  };

  /* =========================================================================
     Konfeti Animasyonu (Final Podyumu 1. Sıra Kutlaması)
     ========================================================================= */
  const Confetti = {
    rafId: null,
    particles: [],
    burst() {
      const canvas = document.getElementById("confetti-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const colors = ["#FFE37A", "#D92648", "#1665D8", "#1F8A4C", "#A66BFF", "#FF9F1C"];
      for (let i = 0; i < 150; i++) {
        this.particles.push({
          x: canvas.width * (0.2 + Math.random() * 0.6),
          y: canvas.height * 0.32,
          vx: (Math.random() - 0.5) * 15,
          vy: -Math.random() * 14 - 4,
          size: 6 + Math.random() * 7,
          color: colors[i % colors.length],
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.25,
          life: 1,
        });
      }
      if (this.rafId) return;

      const step = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.particles = this.particles.filter((p) => p.life > 0.02 && p.y < canvas.height + 40);
        this.particles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.32;
          p.vx *= 0.99;
          p.rot += p.vrot;
          p.life -= 0.004;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          ctx.restore();
        });

        if (this.particles.length > 0) {
          this.rafId = requestAnimationFrame(step);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(step);
    },
    stop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.particles = [];
      const canvas = document.getElementById("confetti-canvas");
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    },
  };

  /* =========================================================================
     Yardımcı Fonksiyonlar
     ========================================================================= */
  function $(id) {
    return document.getElementById(id);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function formatPin(pin) {
    const clean = String(pin).replace(/\D/g, "").slice(0, 6);
    if (clean.length <= 3) return clean;
    return clean.slice(0, 3) + " " + clean.slice(3);
  }

  function normalizeFullName(raw) {
    const cleaned = String(raw || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!cleaned) return "";
    return cleaned
      .split(" ")
      .map((part) => {
        if (!part) return "";
        const first = part.charAt(0).toLocaleUpperCase("tr-TR");
        const rest = part.slice(1).toLocaleLowerCase("tr-TR");
        return first + rest;
      })
      .join(" ");
  }

  function getInitials(fullName) {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase("tr-TR");
    return (
      parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
    ).toLocaleUpperCase("tr-TR");
  }

  function difficultyLabel(level) {
    if (level === 1) return "Zorluk: Kolay";
    if (level === 2) return "Zorluk: Orta";
    return "Zorluk: Zor";
  }

  function formatPoints(n) {
    return Number(n || 0).toLocaleString("tr-TR");
  }

  function showScreen(screenId) {
    document.querySelectorAll(".screen").forEach((el) => {
      el.classList.toggle("is-active", el.id === screenId);
    });
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  /** Sıralama kriteri: 1) En çok doğru sayısı, 2) Hız puanı, 3) Daha kısa toplam doğru cevap süresi */
  function comparePlayers(a, b) {
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (b.score !== a.score) return b.score - a.score;
    if (a.totalCorrectTimeMs !== b.totalCorrectTimeMs) {
      return a.totalCorrectTimeMs - b.totalCorrectTimeMs;
    }
    return (a.joinedAt || 0) - (b.joinedAt || 0);
  }

  /* =========================================================================
     ÖĞRETMEN (HOST) DURUMU VE MANTIĞI
     ========================================================================= */
  const host = {
    active: false,
    net: null,
    hostId: "",
    pin: "",
    seq: 0,
    customBaseUrl: "",
    phase: "lobby", // lobby | countdown | question | reveal | leaderboard | podium
    durationSec: 45,
    questions: [],
    qIndex: 0,
    currentChoices: [], // ["today", "monitor", "wait12", "noAI"]
    qStartedAt: 0,
    players: [], // { id, name, joinedAt, isBot, correctCount, wrongCount, score, totalCorrectTimeMs, streak, rank, prevRank, lastChoice, lastCorrect, lastGain }
    answers: {}, // playerId -> { choice, elapsedMs }
    lastReveal: null,
    podiumStep: 0,
    timers: {
      countdown: null,
      questionTick: null,
      lobbyBroadcast: null,
      botTimeouts: [],
      podiumTimeouts: [],
    },
  };

  function clearHostTimers() {
    if (host.timers.countdown) clearInterval(host.timers.countdown);
    if (host.timers.questionTick) clearInterval(host.timers.questionTick);
    if (host.timers.lobbyBroadcast) clearTimeout(host.timers.lobbyBroadcast);
    host.timers.botTimeouts.forEach((t) => clearTimeout(t));
    host.timers.podiumTimeouts.forEach((t) => clearTimeout(t));
    host.timers.countdown = null;
    host.timers.questionTick = null;
    host.timers.lobbyBroadcast = null;
    host.timers.botTimeouts = [];
    host.timers.podiumTimeouts = [];
  }

  function getJoinBaseUrl() {
    if (host.customBaseUrl) return host.customBaseUrl.replace(/\/+$/, "");
    const saved = localStorage.getItem("btm_custom_join_url");
    if (saved) return saved.replace(/\/+$/, "");
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.toString();
  }

  function buildJoinUrl(pin) {
    const base = getJoinBaseUrl();
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}pin=${pin}`;
  }

  function renderLobbyQr() {
    const joinUrl = buildJoinUrl(host.pin);
    const displayUrl =
      window.location.protocol === "file:" && !host.customBaseUrl && !localStorage.getItem("btm_custom_join_url")
        ? "Yerel Dosya Modu (QR için 'Adresi Düzenle' ile yayın adresini girin)"
        : joinUrl;
    $("lobby-join-url").textContent = displayUrl;

    const qrContainer = $("lobby-qr");
    qrContainer.innerHTML = "";
    if (typeof window.qrcode === "function") {
      try {
        const qr = window.qrcode(0, "M");
        qr.addData(joinUrl);
        qr.make();
        qrContainer.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
        return;
      } catch (_) {}
    }
    const img = document.createElement("img");
    img.alt = "QR Kod";
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(joinUrl)}`;
    qrContainer.appendChild(img);
  }

  function getSortedPlayers() {
    return host.players.slice().sort(comparePlayers);
  }

  function recomputeRanks() {
    const sorted = getSortedPlayers();
    sorted.forEach((p, idx) => {
      p.rank = idx + 1;
    });
    return sorted;
  }

  function buildPublicState() {
    host.seq += 1;
    const sorted = recomputeRanks();
    const q = host.questions[host.qIndex] || null;
    const now = Date.now();
    const remainingSec =
      host.phase === "question" && host.durationSec > 0
        ? Math.max(0, Math.ceil((host.durationSec * 1000 - (now - host.qStartedAt)) / 1000))
        : host.durationSec;

    const top3 = sorted.slice(0, 3).map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      correct: p.correctCount,
      score: p.score,
      avgMs: p.correctCount > 0 ? Math.round(p.totalCorrectTimeMs / p.correctCount) : 0,
      streak: p.streak,
    }));

    return {
      hostId: host.hostId,
      seq: host.seq,
      pin: host.pin,
      phase: host.phase,
      qIndex: host.qIndex,
      qTotal: host.questions.length,
      durationSec: host.durationSec,
      remainingSec: remainingSec,
      answeredCount: Object.keys(host.answers).length,
      playerCount: host.players.length,
      players: sorted.map((p) => ({
        id: p.id,
        name: p.name,
        c: p.correctCount,
        s: p.score,
        r: p.rank,
        lc: host.phase === "reveal" || host.phase === "leaderboard" || host.phase === "podium" ? p.lastChoice : null,
        lok: host.phase === "reveal" || host.phase === "leaderboard" || host.phase === "podium" ? p.lastCorrect : null,
        lg: host.phase === "reveal" || host.phase === "leaderboard" || host.phase === "podium" ? p.lastGain : 0,
      })),
      question:
        q && (host.phase === "countdown" || host.phase === "question" || host.phase === "reveal" || host.phase === "leaderboard")
          ? {
              id: q.id,
              animalNo: q.animalNo,
              difficulty: q.difficulty,
              vitals: q.vitals,
              choices: host.currentChoices,
            }
          : null,
      reveal:
        host.phase === "reveal" || host.phase === "leaderboard" || host.phase === "podium"
          ? host.lastReveal
          : null,
      top3: top3,
      podiumStep: host.podiumStep,
    };
  }

  function broadcastHostState() {
    if (!host.active || !host.net) return;
    host.net.publishState(buildPublicState());
  }

  function scheduleLobbyBroadcast() {
    if (host.timers.lobbyBroadcast) return;
    host.timers.lobbyBroadcast = setTimeout(() => {
      host.timers.lobbyBroadcast = null;
      broadcastHostState();
    }, 180);
  }

  function createHostRoom() {
    SoundFX.ensure();
    clearHostTimers();
    Confetti.stop();
    if (host.net) host.net.destroy();

    const durationSec = Number($("select-duration").value);
    const qCount = Number($("select-count").value);
    const orderMode = $("select-order").value;

    let pool = QUESTIONS_BANK.slice();
    if (orderMode === "difficulty") {
      pool = shuffle(pool).sort((a, b) => a.difficulty - b.difficulty);
    } else {
      pool = shuffle(pool);
    }

    host.active = true;
    host.hostId = window.btmUid("host");
    host.pin = String(Math.floor(100000 + Math.random() * 900000));
    host.seq = 0;
    host.phase = "lobby";
    host.durationSec = durationSec;
    host.questions = pool.slice(0, clamp(qCount, 1, pool.length));
    host.qIndex = 0;
    host.currentChoices = [];
    host.players = [];
    host.answers = {};
    host.lastReveal = null;
    host.podiumStep = 0;

    $("lobby-pin").textContent = formatPin(host.pin);
    $("lobby-meta-questions").textContent = `${host.questions.length} Vaka`;
    $("lobby-meta-timer").textContent =
      durationSec > 0 ? `${durationSec} sn / soru` : "Süresiz";
    renderLobbyQr();
    renderHostLobbyRoster();

    host.net = new window.NetRoom({
      pin: host.pin,
      role: "host",
      onClientEvent: handleHostClientEvent,
      onStatus: (st) => {
        const badge = $("host-net-badge");
        const txt = $("host-net-text");
        badge.classList.toggle("is-online", st.online);
        badge.classList.toggle("is-offline", !st.online && !st.localOnly);
        if (st.online) {
          txt.textContent = "Canlı Bağlantı Aktif";
        } else if (st.localOnly) {
          txt.textContent = "Sunucuya Bağlanıyor...";
        } else {
          txt.textContent = "Bağlantı Yok";
        }
      },
    });

    showScreen("screen-host-lobby");
    broadcastHostState();
  }

  function handleHostClientEvent(ev) {
    if (!host.active) return;

    if (ev.t === "join" && ev.playerId && ev.name) {
      const cleanName = normalizeFullName(ev.name).slice(0, 42);
      if (!cleanName) return;

      let existing = host.players.find((p) => p.id === ev.playerId);
      if (existing) {
        existing.name = cleanName;
      } else {
        // Farklı bir cihaz aynı ad-soyad ile girerse karışmaması için numara ekle
        let uniqueName = cleanName;
        let suffix = 2;
        while (
          host.players.some(
            (p) => p.name.toLocaleLowerCase("tr-TR") === uniqueName.toLocaleLowerCase("tr-TR")
          )
        ) {
          uniqueName = `${cleanName} (${suffix})`;
          suffix += 1;
        }

        host.players.push({
          id: ev.playerId,
          name: uniqueName,
          joinedAt: Date.now(),
          isBot: false,
          correctCount: 0,
          wrongCount: 0,
          score: 0,
          totalCorrectTimeMs: 0,
          streak: 0,
          rank: host.players.length + 1,
          prevRank: host.players.length + 1,
          lastChoice: null,
          lastCorrect: null,
          lastGain: 0,
        });
        SoundFX.joinPop();
      }

      if (host.phase === "lobby") {
        renderHostLobbyRoster();
      } else if (host.phase === "question") {
        updateHostAnswerCounter();
      }
      scheduleLobbyBroadcast();
      return;
    }

    if (ev.t === "leave" && ev.playerId) {
      if (host.phase === "lobby") {
        host.players = host.players.filter((p) => p.id !== ev.playerId);
        renderHostLobbyRoster();
        scheduleLobbyBroadcast();
      }
      return;
    }

    if (ev.t === "answer" && ev.playerId && host.phase === "question") {
      if (ev.qIndex !== host.qIndex) return;
      if (host.answers[ev.playerId]) return; // Tek cevap hakkı
      const playerExists = host.players.some((p) => p.id === ev.playerId);
      if (!playerExists) return;
      if (!DECISIONS[ev.choice]) return;

      const elapsedMs = Math.max(1, Date.now() - host.qStartedAt);
      recordPlayerAnswer(ev.playerId, ev.choice, elapsedMs);
    }
  }

  function addTestBot() {
    if (!host.active || host.phase !== "lobby") return;
    const used = new Set(host.players.map((p) => p.name));
    const available = SAMPLE_BOT_NAMES.find((n) => !used.has(n)) || `Öğrenci ${host.players.length + 1} Yılmaz`;
    const botId = window.btmUid("bot");
    host.players.push({
      id: botId,
      name: available,
      joinedAt: Date.now(),
      isBot: true,
      correctCount: 0,
      wrongCount: 0,
      score: 0,
      totalCorrectTimeMs: 0,
      streak: 0,
      rank: host.players.length + 1,
      prevRank: host.players.length + 1,
      lastChoice: null,
      lastCorrect: null,
      lastGain: 0,
    });
    SoundFX.joinPop();
    renderHostLobbyRoster();
    broadcastHostState();
  }

  function removeLobbyPlayer(playerId) {
    host.players = host.players.filter((p) => p.id !== playerId);
    renderHostLobbyRoster();
    broadcastHostState();
  }

  function renderHostLobbyRoster() {
    const count = host.players.length;
    $("lobby-player-count").textContent = String(count);
    $("lobby-empty").hidden = count > 0;

    const listEl = $("lobby-player-list");
    listEl.innerHTML = "";
    host.players.forEach((p) => {
      const chip = document.createElement("div");
      chip.className = "player-chip";

      const av = document.createElement("span");
      av.className = "player-chip__avatar";
      av.textContent = getInitials(p.name);

      const nm = document.createElement("span");
      nm.textContent = p.name;

      const kick = document.createElement("button");
      kick.type = "button";
      kick.className = "player-chip__kick";
      kick.title = "Listeden Çıkar";
      kick.textContent = "×";
      kick.addEventListener("click", () => removeLobbyPlayer(p.id));

      chip.append(av, nm, kick);
      listEl.appendChild(chip);
    });

    const startBtn = $("btn-start-quiz");
    const startLbl = $("btn-start-quiz-label");
    startBtn.disabled = count === 0;
    startLbl.textContent =
      count === 0
        ? "Katılımcı Bekleniyor..."
        : `Herkes Girdi — Quizi Başlat (${count} Kişi)`;
  }

  function startQuizFromLobby() {
    if (host.players.length === 0) return;
    host.qIndex = 0;
    startQuestionCountdown();
  }

  function startQuestionCountdown() {
    clearHostTimers();
    const q = host.questions[host.qIndex];
    if (!q) return;

    host.phase = "countdown";
    host.answers = {};
    host.currentChoices = shuffle(["today", "wait12", "monitor", "noAI"]);

    $("cd-question-label").textContent = `Soru ${host.qIndex + 1} / ${host.questions.length}`;
    $("cd-animal-title").textContent = `Vaka ${q.animalNo}`;
    let step = 3;
    $("cd-number").textContent = String(step);

    showScreen("screen-host-countdown");
    SoundFX.countdownBeat(false);
    broadcastHostState();

    host.timers.countdown = setInterval(() => {
      step -= 1;
      if (step > 0) {
        $("cd-number").textContent = String(step);
        SoundFX.countdownBeat(step === 1);
      } else {
        clearInterval(host.timers.countdown);
        host.timers.countdown = null;
        openLiveQuestion();
      }
    }, 800);
  }

  function renderVitalCard(container, item) {
    const wrap = document.createElement("div");
    wrap.className = "vital";
    if (item.label.includes("Kızgınlık Belirtileri")) wrap.classList.add("vital--wide");

    const dt = document.createElement("dt");
    dt.className = "vital__label";
    dt.textContent = item.label;

    const dd = document.createElement("dd");
    dd.className = "vital__value";
    dd.textContent = item.value;

    wrap.append(dt, dd);
    container.appendChild(wrap);
  }

  function openLiveQuestion() {
    clearHostTimers();
    const q = host.questions[host.qIndex];
    host.phase = "question";
    host.qStartedAt = Date.now();
    host.answers = {};

    $("q-hud-pin").textContent = formatPin(host.pin);
    $("q-hud-progress").textContent = `Soru ${host.qIndex + 1} / ${host.questions.length}`;
    $("host-case-animal").textContent = q.animalNo;
    $("host-case-difficulty").textContent = difficultyLabel(q.difficulty);

    const vitalsEl = $("host-vitals-grid");
    vitalsEl.innerHTML = "";
    q.vitals.forEach((v) => renderVitalCard(vitalsEl, v));

    const choicesEl = $("host-choices-grid");
    choicesEl.innerHTML = "";
    host.currentChoices.forEach((choiceKey, idx) => {
      const tile = document.createElement("div");
      tile.className = `kahoot-tile kahoot-tile--${idx} kahoot-tile--static`;

      const shape = document.createElement("span");
      shape.className = "kahoot-tile__shape";
      shape.textContent = SHAPES[idx];

      const label = document.createElement("span");
      label.className = "kahoot-tile__label";
      label.textContent = DECISIONS[choiceKey];

      const icon = document.createElement("span");
      icon.className = "kahoot-tile__icon";
      icon.textContent = DECISION_ICONS[choiceKey];

      tile.append(shape, label, icon);
      choicesEl.appendChild(tile);
    });

    updateHostAnswerCounter();
    updateHostTimerUI(host.durationSec, 1);

    showScreen("screen-host-question");
    broadcastHostState();

    // Test botları varsa gerçekçi rastgele gecikmeyle cevap versinler
    host.players
      .filter((p) => p.isBot)
      .forEach((bot) => {
        const maxWait = host.durationSec > 0 ? Math.min(8000, host.durationSec * 650) : 4500;
        const delay = 1100 + Math.floor(Math.random() * maxWait);
        const t = setTimeout(() => {
          if (host.phase !== "question") return;
          // %68 doğruluk oranıyla simülasyon
          const pickCorrect = Math.random() < 0.68;
          const choice = pickCorrect
            ? q.correct
            : shuffle(["today", "wait12", "monitor", "noAI"].filter((k) => k !== q.correct))[0];
          recordPlayerAnswer(bot.id, choice, delay);
        }, delay);
        host.timers.botTimeouts.push(t);
      });

    if (host.durationSec > 0) {
      const totalMs = host.durationSec * 1000;
      let lastWholeSec = host.durationSec;

      host.timers.questionTick = setInterval(() => {
        const elapsed = Date.now() - host.qStartedAt;
        const remainMs = Math.max(0, totalMs - elapsed);
        const remainSec = Math.ceil(remainMs / 1000);
        const ratio = remainMs / totalMs;
        updateHostTimerUI(remainSec, ratio);

        if (remainSec !== lastWholeSec && remainSec > 0 && remainSec <= 10) {
          SoundFX.tick(remainSec <= 5);
        }
        lastWholeSec = remainSec;

        if (remainMs <= 0) {
          revealQuestionResult();
        }
      }, 150);
    } else {
      $("q-timer-box").classList.remove("is-urgent");
      $("q-timer-value").textContent = "∞";
      $("q-timer-unit").textContent = "";
      $("q-timer-bar").style.width = "100%";
    }
  }

  function updateHostTimerUI(remainSec, ratio) {
    if (host.durationSec <= 0) return;
    $("q-timer-value").textContent = String(remainSec);
    $("q-timer-unit").textContent = "sn";
    $("q-timer-box").classList.toggle("is-urgent", remainSec <= 5);
    $("q-timer-bar").style.width = `${clamp(ratio * 100, 0, 100)}%`;
  }

  function updateHostAnswerCounter() {
    const ansCount = Object.keys(host.answers).length;
    $("q-answered-count").textContent = `${ansCount} / ${host.players.length}`;
  }

  function recordPlayerAnswer(playerId, choice, elapsedMs) {
    if (host.phase !== "question" || host.answers[playerId]) return;
    host.answers[playerId] = { choice, elapsedMs };
    updateHostAnswerCounter();

    // Herkes cevapladıysa otomatik olarak sonucu aç
    if (host.players.length > 0 && Object.keys(host.answers).length >= host.players.length) {
      clearHostTimers();
      setTimeout(() => {
        if (host.phase === "question") revealQuestionResult();
      }, 420);
    }
  }

  function revealQuestionResult() {
    if (host.phase !== "question") return;
    clearHostTimers();

    const q = host.questions[host.qIndex];
    const counts = { today: 0, wait12: 0, monitor: 0, noAI: 0 };
    const durationMs = host.durationSec * 1000;

    // Eski sıraları kaydet
    recomputeRanks();
    host.players.forEach((p) => {
      p.prevRank = p.rank;
    });

    // Puanları hesapla
    host.players.forEach((p) => {
      const ans = host.answers[p.id];
      if (ans && counts[ans.choice] !== undefined) {
        counts[ans.choice] += 1;
      }

      if (ans && ans.choice === q.correct) {
        const speedRatio =
          durationMs > 0
            ? clamp(1 - ans.elapsedMs / durationMs, 0, 1)
            : Math.exp(-ans.elapsedMs / 30000);
        const bonus = Math.round(MAX_SPEED_BONUS * speedRatio);
        const gain = BASE_CORRECT_POINTS + bonus;

        p.correctCount += 1;
        p.score += gain;
        p.totalCorrectTimeMs += ans.elapsedMs;
        p.streak += 1;
        p.lastChoice = ans.choice;
        p.lastCorrect = true;
        p.lastGain = gain;
      } else {
        p.wrongCount += 1;
        p.streak = 0;
        p.lastChoice = ans ? ans.choice : null;
        p.lastCorrect = false;
        p.lastGain = 0;
      }
    });

    recomputeRanks();

    host.lastReveal = {
      correct: q.correct,
      explanation: q.explanation,
      counts: counts,
    };
    host.phase = "reveal";
    SoundFX.revealGong();

    // Host Reveal ekranını doldur
    const isLastQuestion = host.qIndex >= host.questions.length - 1;
    $("rev-hud-progress").textContent = `Soru ${host.qIndex + 1} / ${host.questions.length} Sonucu`;
    $("rev-animal-badge").textContent = `Vaka ${q.animalNo}`;
    $("rev-correct-text").textContent = DECISIONS[q.correct];
    $("rev-explanation-text").textContent = q.explanation;
    $("btn-to-leaderboard-label").textContent = isLastQuestion
      ? "Final Podyumunu Başlat (3 → 2 → 1) 🏆"
      : "İlk 3 Sıralamayı Gör";

    const totalAnswers = Math.max(1, Object.keys(host.answers).length);
    const barsEl = $("rev-dist-bars");
    barsEl.innerHTML = "";
    host.currentChoices.forEach((choiceKey, idx) => {
      const c = counts[choiceKey] || 0;
      const pct = Math.round((c / totalAnswers) * 100);
      const isRight = choiceKey === q.correct;

      const row = document.createElement("div");
      row.className = `dist-row dist-row--${idx}` + (isRight ? " is-correct" : "");

      const top = document.createElement("div");
      top.className = "dist-row__top";

      const title = document.createElement("span");
      title.textContent = `${SHAPES[idx]} ${DECISIONS[choiceKey]}${isRight ? "  ✓" : ""}`;

      const badge = document.createElement("span");
      badge.className = "dist-row__count";
      badge.textContent = `${c} kişi (%${Object.keys(host.answers).length > 0 ? pct : 0})`;

      top.append(title, badge);

      const barBg = document.createElement("div");
      barBg.className = "dist-row__bar-bg";
      const barFill = document.createElement("div");
      barFill.className = "dist-row__bar-fill";
      barFill.style.width = `${Object.keys(host.answers).length > 0 ? pct : 0}%`;
      barBg.appendChild(barFill);

      row.append(top, barBg);
      barsEl.appendChild(row);
    });

    showScreen("screen-host-reveal");
    broadcastHostState();
  }

  function showPerQuestionTop3() {
    const isLastQuestion = host.qIndex >= host.questions.length - 1;
    if (isLastQuestion) {
      startFinalPodium();
      return;
    }

    host.phase = "leaderboard";
    SoundFX.leaderboardChime();

    const sorted = getSortedPlayers();
    const top3 = sorted.slice(0, 3);
    const qTotalDone = host.qIndex + 1;

    $("lb-eyebrow").textContent = `Soru ${qTotalDone} / ${host.questions.length} Sonunda`;
    const listEl = $("lb-top3-list");
    listEl.innerHTML = "";

    const medals = ["🥇", "🥈", "🥉"];
    top3.forEach((p, idx) => {
      const card = document.createElement("div");
      card.className = "top3-card";

      const medal = document.createElement("div");
      medal.className = "top3-card__medal";
      medal.textContent = medals[idx];

      const info = document.createElement("div");
      info.className = "top3-card__info";

      const name = document.createElement("div");
      name.className = "top3-card__name";
      name.textContent = `${idx + 1}. ${p.name}`;

      const avgSec =
        p.correctCount > 0 ? (p.totalCorrectTimeMs / p.correctCount / 1000).toFixed(1) : null;
      const streakTxt = p.streak >= 2 ? ` • 🔥 ${p.streak} seri` : "";
      const moveDiff = (p.prevRank || idx + 1) - (idx + 1);
      const moveTxt = moveDiff > 0 ? ` • ▲ ${moveDiff} yükseldi` : "";

      const meta = document.createElement("div");
      meta.className = "top3-card__meta";
      meta.textContent =
        (avgSec ? `Ort. hız: ${avgSec} sn` : "Henüz doğru cevap yok") + streakTxt + moveTxt;

      info.append(name, meta);

      const metrics = document.createElement("div");
      metrics.className = "top3-card__metrics";

      const correctPill = document.createElement("span");
      correctPill.className = "top3-card__correct";
      correctPill.textContent = `${p.correctCount} / ${qTotalDone} Doğru`;

      const pts = document.createElement("span");
      pts.className = "top3-card__points";
      pts.textContent = `${formatPoints(p.score)} Puan`;

      metrics.append(correctPill, pts);
      card.append(medal, info, metrics);
      listEl.appendChild(card);
    });

    const correctThisRound = host.players.filter((p) => p.lastCorrect).length;
    $("lb-footer-stats").textContent = `Toplam ${host.players.length} katılımcı • Bu soruda ${correctThisRound} doğru yanıt`;

    showScreen("screen-host-leaderboard");
    broadcastHostState();
  }

  function advanceToNextQuestion() {
    if (host.qIndex + 1 < host.questions.length) {
      host.qIndex += 1;
      startQuestionCountdown();
    } else {
      startFinalPodium();
    }
  }

  /** Final Podyumu: 3., 2. ve 1. sırayla sahneye çıkar! */
  function startFinalPodium() {
    clearHostTimers();
    Confetti.stop();

    host.phase = "podium";
    host.podiumStep = 0;

    const sorted = getSortedPlayers();
    const totalQ = host.questions.length;
    const p1 = sorted[0] || null;
    const p2 = sorted[1] || null;
    const p3 = sorted[2] || null;

    function fillSlot(num, player) {
      const slot = $(`podium-slot-${num}`);
      slot.classList.remove("is-revealed");
      slot.classList.toggle("is-empty", !player);
      $(`podium-name-${num}`).textContent = player ? player.name : "—";
      $(`podium-correct-${num}`).textContent = player
        ? `${player.correctCount} / ${totalQ} Doğru`
        : "—";
      $(`podium-score-${num}`).textContent = player
        ? `${formatPoints(player.score)} Puan`
        : "";
    }

    fillSlot(3, p3);
    fillSlot(2, p2);
    fillSlot(1, p1);

    $("podium-controls").classList.remove("is-visible");
    $("full-standings").hidden = true;
    renderFullStandingsTable(sorted, totalQ);

    $("podium-cue").textContent = "🥁 Nefesler tutuldu... Dereceler sırayla açıklanıyor!";
    showScreen("screen-host-podium");
    broadcastHostState();

    const queue = [];
    if (p3) {
      queue.push({
        delay: 1100,
        run: () => {
          $("podium-slot-3").classList.add("is-revealed");
          $("podium-cue").textContent = `🥉 3. Sıra: ${p3.name} (${p3.correctCount} Doğru)`;
          SoundFX.podiumStep(3);
          host.podiumStep = 1;
          broadcastHostState();
        },
      });
    }
    if (p2) {
      queue.push({
        delay: p3 ? 3300 : 1100,
        run: () => {
          $("podium-slot-2").classList.add("is-revealed");
          $("podium-cue").textContent = `🥈 2. Sıra: ${p2.name} (${p2.correctCount} Doğru)`;
          SoundFX.podiumStep(2);
          host.podiumStep = 2;
          broadcastHostState();
        },
      });
    }
    if (p1) {
      const d1 = p3 ? 5800 : p2 ? 3400 : 1200;
      queue.push({
        delay: d1 - 800,
        run: () => {
          $("podium-cue").textContent = "🥁 Ve Yarışmanın Şampiyonu...";
        },
      });
      queue.push({
        delay: d1,
        run: () => {
          $("podium-slot-1").classList.add("is-revealed");
          $("podium-cue").textContent = `👑 1. Sıra: ${p1.name} — ${p1.correctCount} / ${totalQ} Doğru!`;
          SoundFX.podiumStep(1);
          Confetti.burst();
          $("podium-controls").classList.add("is-visible");
          host.podiumStep = 3;
          broadcastHostState();
        },
      });
    } else {
      $("podium-controls").classList.add("is-visible");
    }

    queue.forEach((step) => {
      const t = setTimeout(step.run, step.delay);
      host.timers.podiumTimeouts.push(t);
    });
  }

  function renderFullStandingsTable(sorted, totalQ) {
    const tbody = $("full-standings-body");
    tbody.innerHTML = "";
    sorted.forEach((p, idx) => {
      const tr = document.createElement("tr");
      const wrongOrEmpty = Math.max(0, totalQ - p.correctCount);
      const pct = totalQ > 0 ? Math.round((p.correctCount / totalQ) * 100) : 0;

      const cells = [
        `${idx + 1}.`,
        p.name,
        `${p.correctCount} / ${totalQ}`,
        String(wrongOrEmpty),
        `%${pct}`,
        formatPoints(p.score),
      ];
      cells.forEach((val) => {
        const td = document.createElement("td");
        td.textContent = val;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  function exportResultsCsv() {
    const sorted = getSortedPlayers();
    const totalQ = host.questions.length;
    const rows = [
      ["Sıra", "Adı Soyadı", "Doğru Sayısı", "Toplam Soru", "Başarı (%)", "Hız Puanı", "Ort. Süre (sn)"],
    ];
    sorted.forEach((p, idx) => {
      const pct = totalQ > 0 ? Math.round((p.correctCount / totalQ) * 100) : 0;
      const avgSec =
        p.correctCount > 0 ? (p.totalCorrectTimeMs / p.correctCount / 1000).toFixed(2) : "-";
      rows.push([
        String(idx + 1),
        p.name,
        String(p.correctCount),
        String(totalQ),
        String(pct),
        String(p.score),
        avgSec,
      ]);
    });

    const csvContent =
      "\uFEFF" +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bugun_tohumlanir_mi_sonuclar_${host.pin}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function leaveHostRoom() {
    clearHostTimers();
    Confetti.stop();
    if (host.net) {
      host.net.closeRoom(host.hostId, host.seq + 10);
      host.net = null;
    }
    host.active = false;
    showScreen("screen-home");
  }

  /* =========================================================================
     ÖĞRENCİ (PLAYER) DURUMU VE MANTIĞI
     ========================================================================= */
  const player = {
    active: false,
    net: null,
    pin: "",
    playerId: "",
    name: "",
    joinedConfirmed: false,
    answeredQIndex: -1,
    chosenKey: null,
    lastResultPlayedQ: -1,
    localTimer: null,
    joinRetryInterval: null,
    joinTimeout: null,
  };

  function clearPlayerTimers() {
    if (player.localTimer) clearInterval(player.localTimer);
    if (player.joinRetryInterval) clearInterval(player.joinRetryInterval);
    if (player.joinTimeout) clearTimeout(player.joinTimeout);
    player.localTimer = null;
    player.joinRetryInterval = null;
    player.joinTimeout = null;
  }

  function showJoinError(msg) {
    const el = $("join-alert");
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.textContent = msg;
    el.hidden = false;
  }

  function handleJoinSubmit(ev) {
    ev.preventDefault();
    SoundFX.ensure();
    showJoinError("");

    const pinClean = $("input-pin").value.replace(/\D/g, "");
    const fullName = normalizeFullName($("input-fullname").value);

    if (pinClean.length !== 6) {
      showJoinError("Lütfen tahtadaki 6 haneli Oyun PIN kodunu eksiksiz girin.");
      $("input-pin").focus();
      return;
    }

    const nameParts = fullName.split(" ").filter(Boolean);
    if (nameParts.length < 2 || nameParts[0].length < 2 || nameParts[1].length < 2) {
      showJoinError("Lütfen hem Adınızı hem Soyadınızı girin (Örn: Ayşe Yılmaz).");
      $("input-fullname").focus();
      return;
    }

    startPlayerSession(pinClean, fullName);
  }

  function startPlayerSession(pin, fullName) {
    clearPlayerTimers();
    if (player.net) player.net.destroy();

    // Aynı sekmede yenileme yapılırsa aynı playerId korunsun (puan kaybolmasın)
    let savedId = null;
    try {
      const prevPin = sessionStorage.getItem("btm_pin");
      if (prevPin === pin) {
        savedId = sessionStorage.getItem("btm_player_id");
      }
    } catch (_) {}

    player.active = true;
    player.pin = pin;
    player.name = fullName;
    player.playerId = savedId || window.btmUid("pl");
    player.joinedConfirmed = false;
    player.answeredQIndex = -1;
    player.chosenKey = null;
    player.lastResultPlayedQ = -1;

    try {
      sessionStorage.setItem("btm_pin", pin);
      sessionStorage.setItem("btm_player_id", player.playerId);
      localStorage.setItem("btm_last_fullname", fullName);
    } catch (_) {}

    $("btn-join").disabled = true;
    $("btn-join-text").textContent = "Odaya Bağlanılıyor...";

    const sendJoinPacket = () => {
      if (!player.active || !player.net) return;
      player.net.sendClientEvent({
        t: "join",
        playerId: player.playerId,
        name: player.name,
      });
    };

    player.net = new window.NetRoom({
      pin: pin,
      role: "player",
      onState: handlePlayerIncomingState,
      onStatus: (st) => {
        if (st.online && !player.joinedConfirmed) {
          sendJoinPacket();
        }
      },
    });

    sendJoinPacket();

    player.joinRetryInterval = setInterval(() => {
      if (!player.joinedConfirmed) {
        sendJoinPacket();
      } else {
        clearInterval(player.joinRetryInterval);
        player.joinRetryInterval = null;
      }
    }, 1100);

    player.joinTimeout = setTimeout(() => {
      if (!player.joinedConfirmed) {
        leavePlayerSession(
          "Bu PIN koduna ait aktif bir yarışma odası bulunamadı. Lütfen tahtadaki PIN kodunu kontrol edin."
        );
      }
    }, 8500);
  }

  function leavePlayerSession(errorMsg) {
    if (player.net && player.joinedConfirmed) {
      player.net.sendClientEvent({ t: "leave", playerId: player.playerId });
    }
    clearPlayerTimers();
    if (player.net) {
      player.net.destroy();
      player.net = null;
    }
    player.active = false;
    player.joinedConfirmed = false;

    $("btn-join").disabled = false;
    $("btn-join-text").textContent = "Lobiye Katıl";
    showScreen("screen-home");
    if (errorMsg) showJoinError(errorMsg);
  }

  function renderMiniTop3(containerId, listId, top3) {
    const box = $(containerId);
    const list = $(listId);
    if (!top3 || top3.length === 0) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    list.innerHTML = "";
    const medals = ["🥇", "🥈", "🥉"];
    top3.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "pl-mini-row";
      const left = document.createElement("span");
      left.textContent = `${medals[idx]} ${idx + 1}. ${item.name}`;
      const right = document.createElement("span");
      right.textContent = `${item.correct} Doğru`;
      row.append(left, right);
      list.appendChild(row);
    });
  }

  function handlePlayerIncomingState(st) {
    if (!player.active || st.pin !== player.pin) return;

    if (st.phase === "closed") {
      leavePlayerSession("Öğretmen yarışma odasını kapattı.");
      return;
    }

    const me = (st.players || []).find((p) => p.id === player.playerId);
    if (!me) {
      // Oda aktif ama oyuncumuz henüz listede yok; hemen join gönder
      if (player.net) {
        player.net.sendClientEvent({
          t: "join",
          playerId: player.playerId,
          name: player.name,
        });
      }
      return;
    }

    // Oyuncu odaya başarıyla kabul edildi!
    if (!player.joinedConfirmed) {
      player.joinedConfirmed = true;
      $("btn-join").disabled = false;
      $("btn-join-text").textContent = "Lobiye Katıl";
      if (player.joinTimeout) {
        clearTimeout(player.joinTimeout);
        player.joinTimeout = null;
      }
    }

    if (st.phase === "lobby") {
      $("pl-avatar").textContent = getInitials(me.name);
      $("pl-lobby-pin").textContent = formatPin(st.pin);
      $("pl-lobby-name").textContent = me.name;
      $("pl-lobby-count").textContent = `Sınıfta ${st.playerCount} katılımcı hazır`;
      showScreen("screen-player-lobby");
      return;
    }

    if (st.phase === "countdown") {
      $("pl-avatar").textContent = "⏳";
      $("pl-lobby-pin").textContent = `Soru ${st.qIndex + 1} / ${st.qTotal}`;
      $("pl-lobby-name").textContent = me.name;
      $("pl-lobby-count").textContent = "Yeni vaka ekrana geliyor, hazır ol!";
      showScreen("screen-player-lobby");
      return;
    }

    if (st.phase === "question" && st.question) {
      if (player.answeredQIndex === st.qIndex) {
        showScreen("screen-player-waiting");
        return;
      }
      renderPlayerQuestionScreen(st, me);
      return;
    }

    if (st.phase === "reveal" || st.phase === "leaderboard") {
      if (player.localTimer) {
        clearInterval(player.localTimer);
        player.localTimer = null;
      }

      const isCorrect = Boolean(me.lok);
      if (player.lastResultPlayedQ !== st.qIndex) {
        player.lastResultPlayedQ = st.qIndex;
        SoundFX.playerResult(isCorrect);
      }

      const banner = $("pl-result-banner");
      banner.className = "pl-result-banner " + (isCorrect ? "is-correct" : "is-wrong");
      $("pl-result-icon").textContent = isCorrect ? "✓" : "✕";
      $("pl-result-title").textContent = isCorrect
        ? "Doğru Karar!"
        : me.lc
        ? "Yanlış Karar"
        : "Süre Doldu";
      $("pl-result-gain").textContent = isCorrect
        ? `+${formatPoints(me.lg)} Puan`
        : "+0 Puan";

      $("pl-stat-correct").textContent = `${me.c} / ${st.qIndex + 1}`;
      $("pl-stat-rank").textContent = `${me.r}.`;
      $("pl-stat-score").textContent = formatPoints(me.s);

      if (st.reveal) {
        $("pl-correct-decision").textContent = `✓ Doğru Karar: ${DECISIONS[st.reveal.correct]}`;
        $("pl-explain-text").textContent = st.reveal.explanation;
      }

      if (st.phase === "leaderboard") {
        renderMiniTop3("pl-mini-top3", "pl-mini-top3-list", st.top3);
      } else {
        $("pl-mini-top3").hidden = true;
      }

      showScreen("screen-player-feedback");
      return;
    }

    if (st.phase === "podium") {
      if (player.localTimer) {
        clearInterval(player.localTimer);
        player.localTimer = null;
      }

      const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
      $("pl-final-medal").textContent = medals[me.r] || "🎖️";
      $("pl-final-title").textContent = me.name;
      $("pl-final-rank").textContent =
        me.r <= 3
          ? `Tebrikler! Podyumda ${me.r}. Sıradasın!`
          : `Yarışmayı ${me.r}. Sırada Tamamladın`;
      $("pl-final-correct").textContent = `${me.c} / ${st.qTotal}`;
      $("pl-final-score").textContent = formatPoints(me.s);

      // Podyumda 1. sıra da açıklandığında öğrenci telefonunda da İlk 3 görünür
      if (st.podiumStep >= 3) {
        renderMiniTop3("pl-final-top3", "pl-final-top3-list", st.top3);
      } else {
        $("pl-final-top3").hidden = true;
      }

      showScreen("screen-player-final");
    }
  }

  function renderPlayerQuestionScreen(st, me) {
    const q = st.question;
    $("pl-hud-name").textContent = me.name;
    $("pl-hud-correct").textContent = `${me.c} Doğru`;
    $("pl-hud-qnum").textContent = `${st.qIndex + 1} / ${st.qTotal}`;

    $("pl-case-title").textContent = `Vaka ${q.animalNo} (${difficultyLabel(q.difficulty)})`;
    const vitalsBox = $("pl-case-vitals");
    vitalsBox.innerHTML = "";
    q.vitals.forEach((v) => {
      const line = document.createElement("div");
      line.className = "mobile-vital-line";
      const b = document.createElement("strong");
      b.textContent = v.label + ": ";
      const span = document.createElement("span");
      span.textContent = v.value;
      line.append(b, span);
      vitalsBox.appendChild(line);
    });

    const grid = $("pl-choices-grid");
    grid.innerHTML = "";
    (q.choices || []).forEach((choiceKey, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `kahoot-tile kahoot-tile--${idx}`;

      const shape = document.createElement("span");
      shape.className = "kahoot-tile__shape";
      shape.textContent = `${SHAPES[idx]}`;

      const label = document.createElement("span");
      label.className = "kahoot-tile__label";
      label.textContent = `${DECISION_ICONS[choiceKey]} ${DECISIONS[choiceKey]}`;

      btn.append(shape, label);
      btn.addEventListener("click", () => submitPlayerAnswer(st.qIndex, choiceKey, idx));
      grid.appendChild(btn);
    });

    if (player.localTimer) clearInterval(player.localTimer);
    if (st.durationSec > 0) {
      let rem = typeof st.remainingSec === "number" ? st.remainingSec : st.durationSec;
      $("pl-hud-timer").textContent = `${rem} sn`;
      player.localTimer = setInterval(() => {
        rem = Math.max(0, rem - 1);
        $("pl-hud-timer").textContent = `${rem} sn`;
      }, 1000);
    } else {
      $("pl-hud-timer").textContent = "∞";
    }

    showScreen("screen-player-question");
  }

  function submitPlayerAnswer(qIndex, choiceKey, tileIdx) {
    if (!player.active || !player.net || player.answeredQIndex === qIndex) return;
    player.answeredQIndex = qIndex;
    player.chosenKey = choiceKey;

    const colors = ["var(--tile-0)", "var(--tile-1)", "var(--tile-2)", "var(--tile-3)"];
    const badge = $("pl-locked-badge");
    badge.textContent = SHAPES[tileIdx];
    badge.style.background = colors[tileIdx];
    $("pl-locked-text").textContent = DECISIONS[choiceKey];

    player.net.sendClientEvent({
      t: "answer",
      playerId: player.playerId,
      qIndex: qIndex,
      choice: choiceKey,
    });

    SoundFX.joinPop();
    showScreen("screen-player-waiting");
  }

  /* =========================================================================
     OLAY DİNLEYİCİLERİ VE BAŞLANGIÇ KURULUMU
     ========================================================================= */
  function initEvents() {
    // PIN formatlama
    const pinInput = $("input-pin");
    pinInput.addEventListener("input", () => {
      const digits = pinInput.value.replace(/\D/g, "").slice(0, 6);
      pinInput.value = formatPin(digits);
    });

    $("form-join").addEventListener("submit", handleJoinSubmit);
    $("btn-create-room").addEventListener("click", createHostRoom);

    // Nasıl oynanır modalı
    $("btn-open-howto").addEventListener("click", () => $("howto-modal").classList.add("is-active"));
    $("btn-close-howto").addEventListener("click", () => $("howto-modal").classList.remove("is-active"));

    // QR URL düzenleme modalı
    $("btn-edit-url").addEventListener("click", () => {
      $("input-custom-url").value = getJoinBaseUrl();
      $("url-modal").classList.add("is-active");
    });
    $("btn-cancel-url").addEventListener("click", () => $("url-modal").classList.remove("is-active"));
    $("btn-save-url").addEventListener("click", () => {
      const val = $("input-custom-url").value.trim();
      if (val) {
        host.customBaseUrl = val;
        try {
          localStorage.setItem("btm_custom_join_url", val);
        } catch (_) {}
      } else {
        host.customBaseUrl = "";
        try {
          localStorage.removeItem("btm_custom_join_url");
        } catch (_) {}
      }
      $("url-modal").classList.remove("is-active");
      renderLobbyQr();
    });

    // Kopyalama butonları
    $("btn-copy-pin").addEventListener("click", () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(host.pin).then(() => {
        $("btn-copy-pin").textContent = "✓ Kopyalandı";
        setTimeout(() => ($("btn-copy-pin").textContent = "PIN Kopyala"), 1600);
      });
    });

    $("btn-copy-link").addEventListener("click", () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(buildJoinUrl(host.pin)).then(() => {
        $("btn-copy-link").textContent = "✓ Bağlantı Kopyalandı";
        setTimeout(() => ($("btn-copy-link").textContent = "Bağlantıyı Kopyala"), 1600);
      });
    });

    // Ses aç/kapat
    $("btn-toggle-sound").addEventListener("click", () => {
      SoundFX.enabled = !SoundFX.enabled;
      $("btn-toggle-sound").textContent = SoundFX.enabled ? "🔊 Ses Açık" : "🔇 Ses Kapalı";
    });

    // Host kontrolleri
    $("btn-host-cancel").addEventListener("click", leaveHostRoom);
    $("btn-add-bot").addEventListener("click", addTestBot);
    $("btn-start-quiz").addEventListener("click", startQuizFromLobby);
    $("btn-end-question").addEventListener("click", revealQuestionResult);
    $("btn-to-leaderboard").addEventListener("click", showPerQuestionTop3);
    $("btn-next-question").addEventListener("click", advanceToNextQuestion);

    // Podyum kontrolleri
    $("btn-replay-podium").addEventListener("click", startFinalPodium);
    $("btn-toggle-fulltable").addEventListener("click", () => {
      const box = $("full-standings");
      box.hidden = !box.hidden;
      if (!box.hidden) {
        box.scrollIntoView({ behavior: "smooth" });
      }
    });
    $("btn-export-csv").addEventListener("click", exportResultsCsv);
    $("btn-podium-new").addEventListener("click", () => {
      leaveHostRoom();
      createHostRoom();
    });

    // Öğrenci çıkış / ana ekran
    $("btn-player-leave").addEventListener("click", () => leavePlayerSession());
    $("btn-player-home").addEventListener("click", () => leavePlayerSession());

    // URL'de ?pin=XXXXXX varsa otomatik doldur ve öğrenci görünümüne odakla
    const params = new URLSearchParams(window.location.search);
    const urlPin = (params.get("pin") || "").replace(/\D/g, "").slice(0, 6);
    if (urlPin.length === 6) {
      document.body.classList.add("is-qr-join");
      pinInput.value = formatPin(urlPin);
      setTimeout(() => $("input-fullname").focus(), 100);
    }

    // Daha önce girilmiş ad-soyad varsa kolaylık için doldur
    try {
      const savedName = localStorage.getItem("btm_last_fullname");
      if (savedName && !$("input-fullname").value) {
        $("input-fullname").value = savedName;
      }
    } catch (_) {}
  }

  initEvents();
})();
