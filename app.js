(() => {
  'use strict';

  const TOTAL_QUESTIONS = 5;
  const TIME_LIMIT_SECONDS = 60;
  const DEFAULT_RGB = { r: 128, g: 128, b: 128 };

  const state = {
    difficulty: 'EASY',
    currentIndex: 0,
    questions: [],
    isRetryAttempt: false,
    currentRgb: { ...DEFAULT_RGB },
    timerId: null,
    endTimeMs: 0,
    isRoundActive: false
  };

  // DOM Elements
  const screens = {
    start: document.getElementById('screen-start'),
    game: document.getElementById('screen-game'),
    result: document.getElementById('screen-result'),
    final: document.getElementById('screen-final')
  };

  // Start screen
  const diffButtons = document.querySelectorAll('.diff-btn');
  const btnStart = document.getElementById('btn-start');

  // Game screen
  const gameDiffBadge = document.getElementById('game-diff-badge');
  const gameRetryBadge = document.getElementById('game-retry-badge');
  const gameProgress = document.getElementById('game-progress');
  const timerDisplay = document.getElementById('timer-display');
  const timerText = document.getElementById('timer-text');
  const timerFill = document.getElementById('timer-fill');
  const colorStage = document.getElementById('color-stage');
  const targetColorBox = document.getElementById('target-color-box');
  const playerColorPanel = document.getElementById('player-color-panel');
  const playerColorBox = document.getElementById('player-color-box');
  const btnSubmit = document.getElementById('btn-submit');

  const channels = ['r', 'g', 'b'];
  const inputs = {
    r: document.getElementById('input-r'),
    g: document.getElementById('input-g'),
    b: document.getElementById('input-b')
  };
  const sliders = {
    r: document.getElementById('slider-r'),
    g: document.getElementById('slider-g'),
    b: document.getElementById('slider-b')
  };
  const stepButtons = document.querySelectorAll('.step-btn');

  // Result screen
  const resultProgress = document.getElementById('result-progress');
  const resultDiffBadge = document.getElementById('result-diff-badge');
  const resultTimeupBadge = document.getElementById('result-timeup-badge');
  const resultScore = document.getElementById('result-score');
  const resultRank = document.getElementById('result-rank');
  const resultRankLabel = document.getElementById('result-rank-label');
  const resultFirstNote = document.getElementById('result-first-note');
  const resTargetBox = document.getElementById('res-target-box');
  const resPlayerBox = document.getElementById('res-player-box');
  const resTargetRgb = document.getElementById('res-target-rgb');
  const resPlayerRgb = document.getElementById('res-player-rgb');
  const btnRetry = document.getElementById('btn-retry');
  const btnNext = document.getElementById('btn-next');

  // Final screen
  const finalDiffBadge = document.getElementById('final-diff-badge');
  const finalRank = document.getElementById('final-rank');
  const finalRankLabel = document.getElementById('final-rank-label');
  const finalRankComment = document.getElementById('final-rank-comment');
  const finalAvg = document.getElementById('final-avg');
  const finalTotal = document.getElementById('final-total');
  const finalQuestionList = document.getElementById('final-question-list');
  const btnPlayAgain = document.getElementById('btn-play-again');

  // Utilities
  function clampByte(val) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.max(0, Math.min(255, Math.round(num)));
  }

  function rgbCss(rgb) {
    return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  function formatRgb(rgb) {
    return `RGB(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  function formatTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function hslToRgb(h, s, l) {
    const sNorm = s / 100;
    const lNorm = l / 100;
    const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = lNorm - c / 2;

    let r1 = 0;
    let g1 = 0;
    let b1 = 0;

    if (h < 60) {
      r1 = c; g1 = x; b1 = 0;
    } else if (h < 120) {
      r1 = x; g1 = c; b1 = 0;
    } else if (h < 180) {
      r1 = 0; g1 = c; b1 = x;
    } else if (h < 240) {
      r1 = 0; g1 = x; b1 = c;
    } else if (h < 300) {
      r1 = x; g1 = 0; b1 = c;
    } else {
      r1 = c; g1 = 0; b1 = x;
    }

    return {
      r: Math.round((r1 + m) * 255),
      g: Math.round((g1 + m) * 255),
      b: Math.round((b1 + m) * 255)
    };
  }

  function generateVividQuestions(count) {
    // 5つの色相帯をシャッフルして鮮やかでバラエティ豊かなVividカラーを生成
    const bands = [0, 72, 144, 216, 288];
    for (let i = bands.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bands[i], bands[j]] = [bands[j], bands[i]];
    }

    const list = [];
    for (let i = 0; i < count; i++) {
      const baseHue = bands[i % bands.length];
      const hue = (baseHue + Math.floor(Math.random() * 64)) % 360;
      const sat = 84 + Math.floor(Math.random() * 17); // 84% - 100%
      const light = 44 + Math.floor(Math.random() * 15); // 44% - 58%
      list.push({
        target: hslToRgb(hue, sat, light),
        firstAttempt: null,
        finalAttempt: null,
        retried: false
      });
    }
    return list;
  }

  function calcScore(target, answer) {
    return (
      Math.abs(target.r - answer.r) +
      Math.abs(target.g - answer.g) +
      Math.abs(target.b - answer.b)
    );
  }

  function getRankInfo(score) {
    if (score <= 15) {
      return {
        rank: 'S',
        className: 'rank-s',
        label: '神の絶対色感',
        comment: '驚くべき色の解像度です！RGBが完全に見えています。'
      };
    }
    if (score <= 45) {
      return {
        rank: 'A',
        className: 'rank-a',
        label: 'プロ級の色感',
        comment: '非常に高精度です！デザイナーレベルの色彩感覚を持っています。'
      };
    }
    if (score <= 90) {
      return {
        rank: 'B',
        className: 'rank-b',
        label: 'グッドセンス',
        comment: '素晴らしい感覚です！あと少し微調整を磨けばAランク目前です。'
      };
    }
    if (score <= 150) {
      return {
        rank: 'C',
        className: 'rank-c',
        label: 'まずまずの感覚',
        comment: '色の大まかなバランスは掴めています。R/G/Bの比率を意識してみましょう！'
      };
    }
    return {
      rank: 'D',
      className: 'rank-d',
      label: 'もう一歩！',
      comment: '再挑戦やEASYモードでRGBの混ざり方に慣れていきましょう！'
    };
  }

  function showScreen(name) {
    Object.values(screens).forEach((el) => el.classList.remove('active'));
    screens[name].classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function applyDifficultyBadge(el, difficulty) {
    el.textContent = difficulty;
    el.classList.remove('badge-easy', 'badge-hard');
    el.classList.add(difficulty === 'HARD' ? 'badge-hard' : 'badge-easy');
  }

  // RGB Controls Sync
  function syncRgbUI() {
    channels.forEach((ch) => {
      const val = state.currentRgb[ch];
      sliders[ch].value = String(val);
      inputs[ch].value = String(val);
    });
    if (state.difficulty === 'EASY') {
      playerColorBox.style.backgroundColor = rgbCss(state.currentRgb);
    }
  }

  function setChannelValue(ch, val, syncInputEl = true) {
    const clamped = clampByte(val);
    state.currentRgb[ch] = clamped;
    sliders[ch].value = String(clamped);
    if (syncInputEl) {
      inputs[ch].value = String(clamped);
    }
    if (state.difficulty === 'EASY') {
      playerColorBox.style.backgroundColor = rgbCss(state.currentRgb);
    }
  }

  // Timer Management
  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateTimerDisplay(remainingMs) {
    const remainingSec = Math.ceil(remainingMs / 1000);
    const ratio = Math.max(0, Math.min(1, remainingMs / (TIME_LIMIT_SECONDS * 1000)));

    timerText.textContent = formatTime(remainingSec);
    timerFill.style.width = `${(ratio * 100).toFixed(2)}%`;

    timerDisplay.classList.remove('warning', 'danger');
    timerFill.classList.remove('warning', 'danger');

    if (remainingSec <= 10) {
      timerDisplay.classList.add('danger');
      timerFill.classList.add('danger');
    } else if (remainingSec <= 20) {
      timerDisplay.classList.add('warning');
      timerFill.classList.add('warning');
    }
  }

  function startTimer() {
    stopTimer();
    state.endTimeMs = Date.now() + TIME_LIMIT_SECONDS * 1000;
    updateTimerDisplay(TIME_LIMIT_SECONDS * 1000);

    state.timerId = setInterval(() => {
      if (!state.isRoundActive) {
        stopTimer();
        return;
      }
      const remainingMs = Math.max(0, state.endTimeMs - Date.now());
      updateTimerDisplay(remainingMs);
      if (remainingMs <= 0) {
        stopTimer();
        submitAnswer(true);
      }
    }, 100);
  }

  // Game Flow
  function startNewGame() {
    state.currentIndex = 0;
    state.questions = generateVividQuestions(TOTAL_QUESTIONS);
    startRound(false);
  }

  function startRound(isRetry) {
    state.isRetryAttempt = isRetry;
    state.isRoundActive = true;
    state.currentRgb = { ...DEFAULT_RGB };

    const question = state.questions[state.currentIndex];

    // Header
    applyDifficultyBadge(gameDiffBadge, state.difficulty);
    gameProgress.textContent = `第${state.currentIndex + 1}問 / ${TOTAL_QUESTIONS}問`;
    gameRetryBadge.classList.toggle('hidden', !isRetry);

    // Color Stage (EASY shows player color, HARD hides it)
    targetColorBox.style.backgroundColor = rgbCss(question.target);
    if (state.difficulty === 'HARD') {
      playerColorPanel.classList.add('hidden');
      colorStage.classList.add('single-color');
    } else {
      playerColorPanel.classList.remove('hidden');
      colorStage.classList.remove('single-color');
    }

    syncRgbUI();
    showScreen('game');
    startTimer();
  }

  function submitAnswer(isTimeUp) {
    if (!state.isRoundActive) return;
    state.isRoundActive = false;
    stopTimer();

    // Commit any in-progress typed values cleanly
    channels.forEach((ch) => {
      const raw = inputs[ch].value;
      if (raw !== '') {
        state.currentRgb[ch] = clampByte(raw);
      }
    });

    const answerRgb = { ...state.currentRgb };
    const question = state.questions[state.currentIndex];
    const score = calcScore(question.target, answerRgb);

    const attempt = {
      rgb: answerRgb,
      score,
      isTimeUp
    };

    if (!state.isRetryAttempt) {
      question.firstAttempt = attempt;
      question.finalAttempt = attempt;
    } else {
      question.retried = true;
      question.finalAttempt = attempt;
    }

    renderQuestionResult(question, attempt);
    showScreen('result');
  }

  function renderQuestionResult(question, attempt) {
    resultProgress.textContent = `第${state.currentIndex + 1}問 / ${TOTAL_QUESTIONS}問`;
    applyDifficultyBadge(resultDiffBadge, state.difficulty);
    resultTimeupBadge.classList.toggle('hidden', !attempt.isTimeUp);

    resultScore.textContent = String(attempt.score);
    const rankInfo = getRankInfo(attempt.score);
    resultRank.textContent = rankInfo.rank;
    resultRank.className = `rank-badge ${rankInfo.className}`;
    resultRankLabel.textContent = rankInfo.label;

    if (state.isRetryAttempt && question.firstAttempt) {
      resultFirstNote.textContent = `初回スコア: ${question.firstAttempt.score} → 再挑戦: ${attempt.score}（正式スコア確定）`;
      resultFirstNote.classList.remove('hidden');
    } else {
      resultFirstNote.classList.add('hidden');
    }

    resTargetBox.style.backgroundColor = rgbCss(question.target);
    resPlayerBox.style.backgroundColor = rgbCss(attempt.rgb);
    resTargetRgb.textContent = formatRgb(question.target);
    resPlayerRgb.textContent = formatRgb(attempt.rgb);

    channels.forEach((ch) => {
      const t = question.target[ch];
      const p = attempt.rgb[ch];
      const d = Math.abs(t - p);
      document.getElementById(`diff-target-${ch}`).textContent = String(t);
      document.getElementById(`diff-player-${ch}`).textContent = String(p);

      const deltaEl = document.getElementById(`diff-delta-${ch}`);
      deltaEl.textContent = d === 0 ? '±0 完全一致' : `差分 ${d}`;
      deltaEl.classList.toggle('exact', d === 0);
    });

    // Retry button is shown only if retry has not been used on this question yet
    const canRetry = !question.retried && !state.isRetryAttempt;
    btnRetry.classList.toggle('hidden', !canRetry);

    const isLast = state.currentIndex >= TOTAL_QUESTIONS - 1;
    btnNext.textContent = isLast ? '最終結果を見る' : '次の問題へ';
  }

  function renderFinalResult() {
    applyDifficultyBadge(finalDiffBadge, state.difficulty);

    const totalScore = state.questions.reduce((sum, q) => sum + q.finalAttempt.score, 0);
    const avgScore = totalScore / TOTAL_QUESTIONS;
    const rankInfo = getRankInfo(avgScore);

    finalRank.textContent = rankInfo.rank;
    finalRank.className = `rank-badge rank-lg ${rankInfo.className}`;
    finalRankLabel.textContent = rankInfo.label;
    finalRankComment.textContent = rankInfo.comment;
    finalAvg.textContent = avgScore.toFixed(1);
    finalTotal.textContent = String(totalScore);

    finalQuestionList.innerHTML = '';
    state.questions.forEach((q, idx) => {
      const item = document.createElement('div');
      item.className = 'q-item';

      const left = document.createElement('div');
      left.className = 'q-left';

      const swatches = document.createElement('div');
      swatches.className = 'q-swatches';
      const swTarget = document.createElement('div');
      swTarget.className = 'q-swatch';
      swTarget.title = `正解: ${formatRgb(q.target)}`;
      swTarget.style.backgroundColor = rgbCss(q.target);
      const swPlayer = document.createElement('div');
      swPlayer.className = 'q-swatch';
      swPlayer.title = `回答: ${formatRgb(q.finalAttempt.rgb)}`;
      swPlayer.style.backgroundColor = rgbCss(q.finalAttempt.rgb);
      swatches.append(swTarget, swPlayer);

      const info = document.createElement('div');
      info.className = 'q-info';

      const titleRow = document.createElement('div');
      titleRow.className = 'q-title-row';

      const numSpan = document.createElement('span');
      numSpan.className = 'q-num';
      numSpan.textContent = `第${idx + 1}問`;
      titleRow.appendChild(numSpan);

      if (q.retried) {
        const retryTag = document.createElement('span');
        retryTag.className = 'q-mini-tag';
        retryTag.textContent = '再挑戦';
        titleRow.appendChild(retryTag);
      }

      if (q.finalAttempt.isTimeUp) {
        const tuTag = document.createElement('span');
        tuTag.className = 'q-mini-tag timeup';
        tuTag.textContent = 'TIME UP';
        titleRow.appendChild(tuTag);
      }

      const rgbSub = document.createElement('div');
      rgbSub.className = 'q-rgb-sub mono';
      const targetLine = document.createElement('span');
      targetLine.textContent = `正解: ${q.target.r}, ${q.target.g}, ${q.target.b}`;
      const playerLine = document.createElement('span');
      playerLine.textContent = `回答: ${q.finalAttempt.rgb.r}, ${q.finalAttempt.rgb.g}, ${q.finalAttempt.rgb.b}`;
      rgbSub.append(targetLine, playerLine);

      info.append(titleRow, rgbSub);
      left.append(swatches, info);

      const right = document.createElement('div');
      right.className = 'q-right';

      const scoreEl = document.createElement('span');
      scoreEl.className = 'q-score mono';
      scoreEl.textContent = `${q.finalAttempt.score}`;
      right.appendChild(scoreEl);

      if (q.retried && q.firstAttempt) {
        const firstSub = document.createElement('span');
        firstSub.className = 'q-first-sub mono';
        firstSub.textContent = `初回: ${q.firstAttempt.score}`;
        right.appendChild(firstSub);
      }

      item.append(left, right);
      finalQuestionList.appendChild(item);
    });
  }

  // Event Listeners
  diffButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.difficulty = btn.dataset.difficulty;
      diffButtons.forEach((b) => {
        const selected = b === btn;
        b.classList.toggle('selected', selected);
        b.setAttribute('aria-pressed', String(selected));
      });
    });
  });

  btnStart.addEventListener('click', () => {
    startNewGame();
  });

  channels.forEach((ch) => {
    sliders[ch].addEventListener('input', (e) => {
      setChannelValue(ch, e.target.value, true);
    });

    inputs[ch].addEventListener('input', (e) => {
      const raw = e.target.value.trim();
      if (raw === '') return;
      const num = Number(raw);
      if (Number.isNaN(num)) return;
      const clamped = clampByte(num);
      state.currentRgb[ch] = clamped;
      sliders[ch].value = String(clamped);
      if (num > 255 || num < 0) {
        e.target.value = String(clamped);
      }
      if (state.difficulty === 'EASY') {
        playerColorBox.style.backgroundColor = rgbCss(state.currentRgb);
      }
    });

    inputs[ch].addEventListener('blur', (e) => {
      if (e.target.value.trim() === '') {
        setChannelValue(ch, state.currentRgb[ch], true);
      } else {
        setChannelValue(ch, e.target.value, true);
      }
    });

    inputs[ch].addEventListener('focus', (e) => {
      e.target.select();
    });
  });

  stepButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = btn.dataset.channel;
      const delta = Number(btn.dataset.delta);
      setChannelValue(ch, state.currentRgb[ch] + delta, true);
    });
  });

  btnSubmit.addEventListener('click', () => {
    submitAnswer(false);
  });

  btnRetry.addEventListener('click', () => {
    const question = state.questions[state.currentIndex];
    if (question.retried) return;
    startRound(true);
  });

  btnNext.addEventListener('click', () => {
    if (state.currentIndex < TOTAL_QUESTIONS - 1) {
      state.currentIndex += 1;
      startRound(false);
    } else {
      renderFinalResult();
      showScreen('final');
    }
  });

  btnPlayAgain.addEventListener('click', () => {
    stopTimer();
    showScreen('start');
  });
})();
