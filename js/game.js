// game.js
// Bugün Tohumlanır mı? — Oyun Motoru
// Ekran yönetimi, zamanlayıcı, puanlama, geri bildirim ve sonuç mantığını içerir.

import { questions, DECISIONS } from "./questions.js";

/* =========================================================
   Sabitler
   ========================================================= */
const TIME_PER_CASE = 45; // saniye
const POINTS_CORRECT = 10;
const POINTS_WRONG = -5;
const RATE_STEP = 4; // her doğru/yanlış kararda gebelik oranı değişimi
const TIMER_RADIUS = 27;
const TIMER_CIRCUMFERENCE = 2 * Math.PI * TIMER_RADIUS;

// Karar seçenekleri: her vaka için sırası karıştırılarak render edilir.
// Bu sayede öğrenci butonların sabit konumuna göre değil, klinik tabloya
// göre karar vermek zorunda kalır (ölçme-değerlendirme güvenilirliği).
const CHOICE_DEFS = [
  { value: "today", icon: "💉", cls: "decision-btn--today" },
  { value: "wait12", icon: "🕐", cls: "decision-btn--wait12" },
  { value: "monitor", icon: "🔎", cls: "decision-btn--monitor" },
  { value: "noAI", icon: "🚫", cls: "decision-btn--no" },
];

const RANKS = [
  {
    min: 85,
    icon: "🏆",
    title: "Mükemmel Veteriner Teknikeri",
    desc: "Klinik değerlendirme becerileriniz üst düzeyde. Sahadaki kararlarınız güvenle uygulanabilir.",
  },
  {
    min: 60,
    icon: "🎖️",
    title: "Başarılı Tekniker",
    desc: "Klinik tabloyu genel olarak doğru okuyorsunuz. Bazı ayrıntılara daha dikkat ederek uzmanlaşabilirsiniz.",
  },
  {
    min: 0,
    icon: "📘",
    title: "Gelişmeye Açık",
    desc: "Temel kavramları pekiştirmeye devam edin. Vaka geri bildirimlerini tekrar gözden geçirmeniz önerilir.",
  },
];

/* =========================================================
   Oyun Durumu
   ========================================================= */
const state = {
  order: [],       // karıştırılmış vaka sırası (index dizisi)
  currentIndex: 0, // order içindeki pozisyon
  score: 0,
  pregnancyRate: 50, // % olarak başlar
  correctCount: 0,
  wrongCount: 0,
  timeLeft: TIME_PER_CASE,
  timerId: null,
  answered: false,
  lastAnswerWasTimeout: false,
};

/* =========================================================
   DOM Referansları
   ========================================================= */
const dom = {
  screens: {
    menu: document.getElementById("screen-menu"),
    howto: document.getElementById("screen-howto"),
    game: document.getElementById("screen-game"),
    results: document.getElementById("screen-results"),
  },
  btnStart: document.getElementById("btn-start"),
  btnHowToPlay: document.getElementById("btn-how-to-play"),
  btnHowtoStart: document.getElementById("btn-howto-start"),
  btnHowtoBack: document.getElementById("btn-howto-back"),
  btnRestart: document.getElementById("btn-restart"),
  btnResultsMenu: document.getElementById("btn-results-menu"),
  btnNextCase: document.getElementById("btn-next-case"),

  hudScore: document.getElementById("hud-score"),
  hudRate: document.getElementById("hud-rate"),
  hudCase: document.getElementById("hud-case"),
  hudTimer: document.getElementById("hud-timer"),
  timerWrap: document.querySelector(".hud__timer"),
  timerProgress: document.getElementById("timer-progress"),
  progressFill: document.getElementById("progress-fill"),

  caseAnimal: document.getElementById("case-animal"),
  caseDifficulty: document.getElementById("case-difficulty"),
  vitalsGrid: document.getElementById("vitals-grid"),
  decisionButtons: document.getElementById("decision-buttons"),

  feedbackOverlay: document.getElementById("feedback-overlay"),
  feedbackBadge: document.getElementById("feedback-badge"),
  feedbackBadgeIcon: document.getElementById("feedback-badge-icon"),
  feedbackTitle: document.getElementById("feedback-title"),
  feedbackPoints: document.getElementById("feedback-points"),
  feedbackCorrectAnswer: document.getElementById("feedback-correct-answer"),
  feedbackExplanation: document.getElementById("feedback-explanation"),
  btnNextCaseLabel: document.getElementById("btn-next-case-label"),

  resultsRankIcon: document.getElementById("results-rank-icon"),
  resultsRankTitle: document.getElementById("results-rank-title"),
  resultsRankDesc: document.getElementById("results-rank-desc"),
  resScore: document.getElementById("res-score"),
  resSuccess: document.getElementById("res-success"),
  resCorrect: document.getElementById("res-correct"),
  resWrong: document.getElementById("res-wrong"),
  resRate: document.getElementById("res-rate"),
  resultsBarFill: document.getElementById("results-bar-fill"),
};

/* =========================================================
   Yardımcı Fonksiyonlar
   ========================================================= */

/** Fisher-Yates ile diziyi karıştırır. */
function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Bir ekranı aktif eder, diğerlerini gizler. */
function showScreen(name) {
  Object.entries(dom.screens).forEach(([key, el]) => {
    el.classList.toggle("is-active", key === name);
  });
}

/** 0-100 arası sınırlar. */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function difficultyLabel(level) {
  if (level === 1) return "Zorluk: Kolay";
  if (level === 2) return "Zorluk: Orta";
  return "Zorluk: Zor";
}

function currentCase() {
  const dataIndex = state.order[state.currentIndex];
  return questions[dataIndex];
}

/* =========================================================
   Vaka Render
   ========================================================= */
function renderVital(container, item) {
  const wrap = document.createElement("div");
  wrap.className = "vital";
  if (item.status === "flag") wrap.classList.add("vital--flag");
  if (item.status === "ok") wrap.classList.add("vital--ok");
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

function renderDecisionButtons() {
  const order = shuffle(CHOICE_DEFS);
  dom.decisionButtons.innerHTML = "";

  order.forEach((choice) => {
    const btn = document.createElement("button");
    btn.className = `decision-btn ${choice.cls}`;
    btn.dataset.choice = choice.value;
    btn.disabled = false;

    const icon = document.createElement("span");
    icon.className = "decision-btn__icon";
    icon.textContent = choice.icon;

    const text = document.createElement("span");
    text.className = "decision-btn__text";
    text.textContent = DECISIONS[choice.value];

    btn.append(icon, text);
    dom.decisionButtons.appendChild(btn);
  });
}

function renderCase() {
  const q = currentCase();

  dom.caseAnimal.textContent = q.animalNo ?? `Vaka #${q.id}`;
  dom.caseDifficulty.textContent = difficultyLabel(q.difficulty);

  dom.vitalsGrid.innerHTML = "";
  q.vitals.forEach((item) => renderVital(dom.vitalsGrid, item));

  // Karar butonlarını her vakada karıştırılmış sırayla yeniden oluştur
  renderDecisionButtons();

  dom.hudCase.textContent = `${state.currentIndex + 1} / ${state.order.length}`;
  dom.progressFill.style.width = `${((state.currentIndex) / state.order.length) * 100}%`;

  state.answered = false;
  state.lastAnswerWasTimeout = false;
  startTimer();
}

/* =========================================================
   Zamanlayıcı
   ========================================================= */
function startTimer() {
  stopTimer();
  state.timeLeft = TIME_PER_CASE;
  updateTimerDisplay();

  state.timerId = window.setInterval(() => {
    state.timeLeft -= 1;
    updateTimerDisplay();

    if (state.timeLeft <= 0) {
      stopTimer();
      handleTimeout();
    }
  }, 1000);
}

function stopTimer() {
  if (state.timerId) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function updateTimerDisplay() {
  dom.hudTimer.textContent = String(Math.max(state.timeLeft, 0));
  const fraction = clamp(state.timeLeft / TIME_PER_CASE, 0, 1);
  dom.timerProgress.style.strokeDasharray = String(TIMER_CIRCUMFERENCE);
  dom.timerProgress.style.strokeDashoffset = String(TIMER_CIRCUMFERENCE * (1 - fraction));
  dom.timerWrap.classList.toggle("is-urgent", state.timeLeft <= 10);
}

function handleTimeout() {
  if (state.answered) return;
  state.answered = true;
  state.lastAnswerWasTimeout = true;
  applyResult(false, null);
  highlightAnswers(null);
  openFeedback(false, true);
}

/* =========================================================
   Karar Değerlendirme
   ========================================================= */
function handleDecision(choice) {
  if (state.answered) return;
  state.answered = true;
  stopTimer();

  const q = currentCase();
  const isCorrect = choice === q.correct;
  applyResult(isCorrect, choice);
  highlightAnswers(choice);
  openFeedback(isCorrect, false);
}

function applyResult(isCorrect, chosen) {
  if (isCorrect) {
    state.score += POINTS_CORRECT;
    state.correctCount += 1;
    state.pregnancyRate = clamp(state.pregnancyRate + RATE_STEP, 0, 100);
  } else {
    state.score += POINTS_WRONG;
    state.wrongCount += 1;
    state.pregnancyRate = clamp(state.pregnancyRate - RATE_STEP, 0, 100);
  }
  dom.hudScore.textContent = String(state.score);
  dom.hudRate.textContent = `%${Math.round(state.pregnancyRate)}`;
}

function highlightAnswers(chosen) {
  const q = currentCase();
  const buttons = dom.decisionButtons.querySelectorAll(".decision-btn");
  buttons.forEach((btn) => {
    btn.disabled = true;
    const value = btn.dataset.choice;
    if (value === q.correct) {
      btn.classList.add("is-correct");
    } else if (value === chosen) {
      btn.classList.add("is-wrong");
    } else {
      btn.classList.add("is-dimmed");
    }
  });
}

/* =========================================================
   Geri Bildirim Popup
   ========================================================= */
function openFeedback(isCorrect, wasTimeout) {
  const q = currentCase();

  dom.feedbackBadge.className = "feedback-modal__badge " + (isCorrect ? "feedback-modal__badge--correct" : "feedback-modal__badge--wrong");
  dom.feedbackBadgeIcon.textContent = isCorrect ? "✓" : "✕";
  dom.feedbackTitle.textContent = wasTimeout ? "Süre Doldu" : isCorrect ? "Doğru" : "Yanlış";
  dom.feedbackPoints.textContent = isCorrect ? `+${POINTS_CORRECT} Puan` : `${POINTS_WRONG} Puan`;
  dom.feedbackCorrectAnswer.textContent = DECISIONS[q.correct];
  dom.feedbackExplanation.textContent = q.explanation;

  const isLastCase = state.currentIndex >= state.order.length - 1;
  dom.btnNextCaseLabel.textContent = isLastCase ? "Sonuçları Gör" : "Sonraki Vaka";

  dom.feedbackOverlay.classList.add("is-active");
}

function closeFeedback() {
  dom.feedbackOverlay.classList.remove("is-active");
}

function goToNextCase() {
  closeFeedback();
  const isLastCase = state.currentIndex >= state.order.length - 1;
  if (isLastCase) {
    dom.progressFill.style.width = "100%";
    showResults();
    return;
  }
  state.currentIndex += 1;
  renderCase();
}

/* =========================================================
   Sonuç Ekranı
   ========================================================= */
function computeRank(successPercent) {
  return RANKS.find((rank) => successPercent >= rank.min) ?? RANKS[RANKS.length - 1];
}

function showResults() {
  stopTimer();

  const total = state.order.length;
  const successPercent = total > 0 ? Math.round((state.correctCount / total) * 100) : 0;
  const rank = computeRank(successPercent);

  dom.resultsRankIcon.textContent = rank.icon;
  dom.resultsRankTitle.textContent = rank.title;
  dom.resultsRankDesc.textContent = rank.desc;

  dom.resScore.textContent = String(state.score);
  dom.resSuccess.textContent = `%${successPercent}`;
  dom.resCorrect.textContent = String(state.correctCount);
  dom.resWrong.textContent = String(state.wrongCount);
  dom.resRate.textContent = `%${Math.round(state.pregnancyRate)}`;

  dom.resultsBarFill.style.width = "0%";
  requestAnimationFrame(() => {
    dom.resultsBarFill.style.width = `${state.pregnancyRate}%`;
  });

  showScreen("results");
}

/* =========================================================
   Oyun Akışı
   ========================================================= */
function startNewGame() {
  state.order = shuffle(questions.map((_, i) => i));
  state.currentIndex = 0;
  state.score = 0;
  state.pregnancyRate = 50;
  state.correctCount = 0;
  state.wrongCount = 0;

  dom.hudScore.textContent = "0";
  dom.hudRate.textContent = "%50";

  showScreen("game");
  renderCase();
}

/* =========================================================
   Olay Dinleyicileri
   ========================================================= */
dom.btnStart.addEventListener("click", startNewGame);
dom.btnHowToPlay.addEventListener("click", () => showScreen("howto"));
dom.btnHowtoStart.addEventListener("click", startNewGame);
dom.btnHowtoBack.addEventListener("click", () => showScreen("menu"));
dom.btnRestart.addEventListener("click", startNewGame);
dom.btnResultsMenu.addEventListener("click", () => showScreen("menu"));
dom.btnNextCase.addEventListener("click", goToNextCase);

dom.decisionButtons.addEventListener("click", (event) => {
  const btn = event.target.closest(".decision-btn");
  if (!btn) return;
  handleDecision(btn.dataset.choice);
});

// Erişilebilirlik: Enter/Space ile popup'ta sonraki vakaya geçiş zaten buton odaklı çalışır.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && dom.feedbackOverlay.classList.contains("is-active")) {
    // Geri bildirim popup'ı kasıtlı olarak ESC ile kapatılmaz;
    // öğrencinin açıklamayı okuması teşvik edilir.
  }
});

// Başlangıç ekranı
showScreen("menu");
