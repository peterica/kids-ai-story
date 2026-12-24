/* ==========================================================================
   패카스쿨 웹 학습지
   - worksheets.json: 20편 × 3레벨 × 3문항, 트랙 A/B 미션, 스티커
   - 프로필·레벨·진도는 이 브라우저 localStorage에만 저장한다 (서버 전송 없음)
   - js/app.js와는 해시(#01-01)와 hashchange 이벤트로만 연결된다
   ========================================================================== */
(() => {
  'use strict';

  const STORE_KEY = 'pecaSchool.worksheets.v1';
  const PROFILE_IDS = ['별1', '별2', '별3'];
  const LEVEL_IDS = ['lv1', 'lv2', 'lv3'];
  const NICKNAME_MAX = 12;
  const STAR_COLOR = '#FFDF48';

  const TEXT = {
    loading: '학습지를 불러오는 중이에요…',
    loadError: '학습지를 불러오지 못했어요. 잠시 후 새로고침해 주세요.',
    noEpisode: '이 편의 학습지는 준비 중이에요.',
    noQuestions: '이 레벨의 문항은 준비 중이에요.',
    privacy: '이름과 진도는 이 기기 브라우저에만 저장돼요 · 서버로 보내지 않아요',
    noStorage: '이 브라우저에서는 진도가 저장되지 않아요',
  };

  // meta.levels가 빠졌을 때만 쓰는 예비값
  const FALLBACK_LEVELS = [
    { id: 'lv1', label: 'Lv.1 새싹 (7세·예비초)', short: 'Lv.1 새싹', audience: '7세·예비초' },
    { id: 'lv2', label: 'Lv.2 줄기 (초등 저학년)', short: 'Lv.2 줄기', audience: '초등 저학년' },
    { id: 'lv3', label: 'Lv.3 열매 (초등 고학년)', short: 'Lv.3 열매', audience: '초등 고학년' },
  ];

  const state = {
    loaded: false,
    loadError: false,
    levels: FALLBACK_LEVELS,
    episodes: [],
    byId: new Map(),
    store: null,
    storageOk: true,
    open: false,
    view: 'board', // 'board' | 'episode'
    episodeId: null,
    quiz: null,
    renaming: false,
    opener: null,
  };

  const els = {};

  /* ---------------------------------------------------------------------
     DOM 도우미 — 모든 문자열은 textContent로만 넣는다
     --------------------------------------------------------------------- */

  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    children.forEach((child) => {
      if (child !== null && child !== undefined && child !== '') node.append(child);
    });
    return node;
  }

  function deco(text, className) {
    const node = el('span', className, text);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function button(className, action, value, ...children) {
    const node = el('button', className, ...children);
    node.type = 'button';
    node.dataset.wsAction = action;
    if (value !== null && value !== undefined) node.dataset.wsValue = String(value);
    return node;
  }

  function star(className) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ws-star' + (className ? ' ' + className : ''));
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M12 2.2l3 6.2 6.8.9-5 4.7 1.3 6.8L12 17.5l-6.1 3.3 1.3-6.8-5-4.7 6.8-.9z');
    path.setAttribute('fill', STAR_COLOR);
    svg.append(path);
    return svg;
  }

  function printButton() {
    return button('ws-btn ws-btn-ghost ws-print-btn', 'print', null, deco('🖨 '), '인쇄하기');
  }

  /* ---------------------------------------------------------------------
     저장소
     --------------------------------------------------------------------- */

  const isObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

  function cleanNickname(value) {
    return Array.from(String(value).trim()).slice(0, NICKNAME_MAX).join('').trim();
  }

  function normalizeEpisode(raw) {
    const levels = {};
    LEVEL_IDS.forEach((lv) => {
      const rec = isObject(raw.levels) ? raw.levels[lv] : null;
      if (!isObject(rec) || !Array.isArray(rec.answers)) return;
      levels[lv] = {
        answers: rec.answers.map((a) => (Number.isInteger(a) ? a : null)),
        score: Number.isInteger(rec.score) ? rec.score : 0,
        completedAt: typeof rec.completedAt === 'string' ? rec.completedAt : null,
      };
    });
    return {
      done: raw.done === true,
      stickerAt: typeof raw.stickerAt === 'string' ? raw.stickerAt : null,
      trackA: raw.trackA === true,
      trackB: raw.trackB === true,
      levels,
    };
  }

  // 저장값이 없거나 깨졌어도 항상 온전한 기본 형태를 돌려준다.
  function loadStore() {
    let raw = null;
    try {
      raw = JSON.parse(window.localStorage.getItem(STORE_KEY));
    } catch (err) {
      raw = null;
    }
    const source = isObject(raw) && isObject(raw.profiles) ? raw.profiles : {};
    const store = { v: 1, activeProfile: PROFILE_IDS[0], profiles: {} };
    if (isObject(raw) && PROFILE_IDS.includes(raw.activeProfile)) store.activeProfile = raw.activeProfile;

    PROFILE_IDS.forEach((id) => {
      const saved = isObject(source[id]) ? source[id] : {};
      const episodes = {};
      if (isObject(saved.episodes)) {
        Object.keys(saved.episodes).forEach((epId) => {
          if (isObject(saved.episodes[epId])) episodes[epId] = normalizeEpisode(saved.episodes[epId]);
        });
      }
      store.profiles[id] = {
        nickname: (typeof saved.nickname === 'string' && cleanNickname(saved.nickname)) || id,
        level: LEVEL_IDS.includes(saved.level) ? saved.level : 'lv1',
        episodes,
      };
    });
    return store;
  }

  function saveStore() {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(state.store));
      state.storageOk = true;
    } catch (err) {
      state.storageOk = false; // 메모리 상태로만 계속 동작
    }
    const note = els.body && els.body.querySelector('.ws-privacy-note');
    if (note) note.textContent = state.storageOk ? TEXT.privacy : TEXT.noStorage;
  }

  /* ---------------------------------------------------------------------
     프로필 · 레벨 · 진도
     --------------------------------------------------------------------- */

  const activeProfile = () => state.store.profiles[state.store.activeProfile];

  function episodeRecord(epId) {
    return activeProfile().episodes[epId] || normalizeEpisode({});
  }

  function ensureEpisodeRecord(epId) {
    const profile = activeProfile();
    if (!profile.episodes[epId]) profile.episodes[epId] = normalizeEpisode({});
    return profile.episodes[epId];
  }

  function isDone(profile, epId) {
    return Boolean(profile.episodes[epId] && profile.episodes[epId].done);
  }

  function rewardOf(ep) {
    return Number.isInteger(ep.rewardStar) ? ep.rewardStar : 1;
  }

  function starCount(profile) {
    return state.episodes.reduce((sum, ep) => sum + (isDone(profile, ep.id) ? rewardOf(ep) : 0), 0);
  }

  function starTotal() {
    return state.episodes.reduce((sum, ep) => sum + rewardOf(ep), 0);
  }

  function doneCount(profile) {
    return state.episodes.filter((ep) => isDone(profile, ep.id)).length;
  }

  function setActiveProfile(id) {
    if (!PROFILE_IDS.includes(id)) return;
    state.store.activeProfile = id;
    state.renaming = false;
    state.quiz = null;
    saveStore();
  }

  function setLevel(lv) {
    if (!LEVEL_IDS.includes(lv)) return;
    activeProfile().level = lv;
    state.quiz = null;
    saveStore();
  }

  function renameProfile(id, name) {
    const next = cleanNickname(name);
    if (!next || !state.store.profiles[id]) return;
    state.store.profiles[id].nickname = next;
    saveStore();
  }

  function levelInfo(lv) {
    return state.levels.find((item) => item.id === lv) || FALLBACK_LEVELS.find((item) => item.id === lv);
  }

  function questionsOf(ep, lv) {
    const list = isObject(ep.levels) && Array.isArray(ep.levels[lv]) ? ep.levels[lv] : [];
    return list.filter(
      (q) => isObject(q) && q.question && Array.isArray(q.options) && q.options[q.answer] !== undefined
    );
  }

  /* ---------------------------------------------------------------------
     공통 상단 바
     --------------------------------------------------------------------- */

  function buildBar() {
    const activeId = state.store.activeProfile;
    const profile = activeProfile();
    const bar = el('div', 'ws-bar');

    const row = el('div', 'ws-profiles');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', '프로필 고르기');
    PROFILE_IDS.forEach((id) => {
      const active = id === activeId;
      const chip = button(
        'ws-profile-chip' + (active ? ' is-active' : ''),
        'profile',
        id,
        el('span', 'ws-profile-name', state.store.profiles[id].nickname),
        el('span', 'ws-profile-key', id)
      );
      chip.setAttribute('aria-pressed', String(active));
      row.append(chip);
    });

    if (state.renaming) {
      const form = el('form', 'ws-rename-form');
      const input = el('input', 'ws-rename-input');
      input.type = 'text';
      input.maxLength = NICKNAME_MAX;
      input.autocomplete = 'off';
      input.value = profile.nickname;
      input.setAttribute('aria-label', activeId + ' 새 이름 (최대 ' + NICKNAME_MAX + '자)');
      const save = el('button', 'ws-btn ws-btn-primary', '저장');
      save.type = 'submit';
      form.append(input, save, button('ws-btn ws-btn-ghost', 'rename-cancel', null, '취소'));
      row.append(form);
    } else {
      row.append(button('ws-rename-btn', 'rename', null, deco('✏️ '), '이름 바꾸기'));
    }

    const stars = starCount(profile);
    const total = starTotal();
    const counter = el('p', 'ws-star-count', star(), el('span', '', stars + ' / ' + total));
    counter.setAttribute('role', 'img');
    counter.setAttribute('aria-label', '모은 별 ' + stars + '개, 모두 ' + total + '개');

    bar.append(row, counter, el('p', 'ws-privacy-note', state.storageOk ? TEXT.privacy : TEXT.noStorage));
    return bar;
  }

  function refreshBar() {
    const bar = els.body.querySelector('.ws-bar');
    if (bar) bar.replaceWith(buildBar());
  }

  /* ---------------------------------------------------------------------
     뷰 A — 편 학습지
     --------------------------------------------------------------------- */

  function buildEpisodeHead(ep) {
    const line = el('p', 'ws-ep-line', el('span', 'ws-ep-badge', 'EP ' + ep.number));
    if (ep.isGuide) line.append(el('span', 'ws-guide-tag', '가이드'));
    return el(
      'div',
      'ws-ep-head',
      deco(ep.stickerIcon || '', 'ws-ep-sticker'),
      el('div', 'ws-ep-text', line, el('h3', 'ws-ep-title', ep.title), el('p', 'ws-ep-summary', ep.summaryOneLine))
    );
  }

  function buildLevels() {
    const current = activeProfile().level;
    const row = el('div', 'ws-levels');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', '레벨 고르기');
    LEVEL_IDS.forEach((lv) => {
      const info = levelInfo(lv);
      const active = lv === current;
      const node = button(
        'ws-level-btn' + (active ? ' is-active' : ''),
        'level',
        lv,
        el('span', 'ws-level-short', info.short),
        el('span', 'ws-level-aud', info.audience)
      );
      node.setAttribute('aria-pressed', String(active));
      row.append(node);
    });
    return row;
  }

  const TRACK_LABEL = { trackA: '말했어요!', trackB: '읽었어요!' };

  function paintTrackButton(node, key, done) {
    node.classList.toggle('is-done', done);
    node.setAttribute('aria-pressed', String(done));
    node.replaceChildren(...(done ? [deco('✓ '), TRACK_LABEL[key]] : [TRACK_LABEL[key]]));
  }

  function trackButton(key, epId) {
    const node = button('ws-check-btn', 'track', key);
    paintTrackButton(node, key, episodeRecord(epId)[key]);
    return node;
  }

  function toggleTrack(key, node) {
    if (!TRACK_LABEL[key]) return;
    const record = ensureEpisodeRecord(state.episodeId);
    record[key] = !record[key];
    saveStore();
    paintTrackButton(node, key, record[key]);
  }

  function english(tag, className, text) {
    const node = el(tag, className, text);
    node.lang = 'en';
    return node;
  }

  function buildTrackA(ep) {
    const data = ep.trackA_ko;
    if (!isObject(data)) return null;
    const keywords = el('ul', 'ws-keywords');
    (data.keywords || []).forEach((word) => keywords.append(el('li', 'ws-keyword', word)));
    return el(
      'section',
      'ws-track-card ws-track-card-a',
      el('h3', 'ws-track-tag', '트랙 A · 한국어 말하기 미션'),
      el('p', 'ws-track-mission', data.mission),
      keywords,
      trackButton('trackA', ep.id)
    );
  }

  function buildTrackB(ep) {
    const data = ep.trackB_en;
    if (!isObject(data)) return null;
    const words = el('ul', 'ws-words');
    (data.words || []).forEach((word) => {
      words.append(el('li', 'ws-word', english('span', 'ws-word-en', word.en), el('span', 'ws-word-ko', word.ko)));
    });
    return el(
      'section',
      'ws-track-card ws-track-card-b',
      el('h3', 'ws-track-tag', '트랙 B · 영어 표현'),
      words,
      english('p', 'ws-sentence', data.sentence),
      el('p', 'ws-sentence-ko', data.sentenceKo),
      trackButton('trackB', ep.id)
    );
  }

  function renderEpisodeView(episodeId) {
    const ep = state.byId.get(episodeId);
    state.view = 'episode';
    if (state.episodeId !== episodeId) state.quiz = null;
    state.episodeId = episodeId;

    if (!ep) {
      els.heading.textContent = '학습지';
      renderMessage(TEXT.noEpisode);
      return;
    }
    els.heading.textContent = 'EP ' + ep.number + ' 학습지';
    els.body.replaceChildren(
      ...[
        buildBar(),
        buildEpisodeHead(ep),
        buildLevels(),
        buildTrackA(ep),
        buildTrackB(ep),
        buildQuiz(ep),
        el('div', 'ws-ep-actions', printButton()),
      ].filter(Boolean)
    );
  }

  /* ---------------------------------------------------------------------
     퀴즈 상태 머신: play(1문항씩) → result(완료) / review(복습)
     --------------------------------------------------------------------- */

  function startQuiz(ep, retry) {
    const level = activeProfile().level;
    const questions = questionsOf(ep, level);
    const saved = episodeRecord(ep.id).levels[level];
    const answers = questions.map((q, i) => {
      const picked = !retry && saved ? saved.answers[i] : null;
      return q.options[picked] !== undefined ? picked : null;
    });
    const firstEmpty = answers.indexOf(null);
    const complete = Boolean(!retry && saved && saved.completedAt) && firstEmpty === -1;
    state.quiz = {
      episodeId: ep.id,
      level,
      questions,
      answers,
      index: firstEmpty === -1 ? Math.max(0, questions.length - 1) : firstEmpty,
      phase: complete ? 'review' : 'play',
      finished: complete,
      firstReward: false,
    };
  }

  function quizScore(quiz) {
    return quiz.questions.filter((q, i) => quiz.answers[i] === q.answer).length;
  }

  function saveQuiz(quiz, completedAt) {
    ensureEpisodeRecord(quiz.episodeId).levels[quiz.level] = {
      answers: quiz.answers.slice(),
      score: quizScore(quiz),
      completedAt,
    };
  }

  function buildQuiz(ep) {
    const level = activeProfile().level;
    if (!state.quiz || state.quiz.episodeId !== ep.id || state.quiz.level !== level) startQuiz(ep, false);
    const quiz = state.quiz;
    const card = el('section', 'ws-quiz');
    card.setAttribute('aria-label', '퀴즈');
    if (!quiz.questions.length) {
      card.append(el('p', 'ws-message', TEXT.noQuestions));
    } else if (quiz.phase === 'play') {
      fillPlay(card, quiz);
    } else if (quiz.phase === 'result') {
      fillResult(card, quiz, ep);
    } else {
      fillReview(card, quiz);
    }
    return card;
  }

  function refreshQuiz(focusSelector) {
    const ep = state.byId.get(state.episodeId);
    const old = els.body.querySelector('.ws-quiz');
    if (!ep || !old) return;
    const card = buildQuiz(ep);
    old.replaceWith(card);
    const target = card.querySelector(focusSelector);
    if (target) target.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'start' });
  }

  function quizHead(quiz) {
    const total = quiz.questions.length;
    const head = el('div', 'ws-quiz-head', el('h3', 'ws-quiz-title', '퀴즈 · ' + total + '문항'));
    if (quiz.phase !== 'play') return head;
    const dots = el('span', 'ws-quiz-dots');
    dots.setAttribute('aria-hidden', 'true');
    quiz.questions.forEach((q, i) => {
      const done = quiz.answers[i] !== null;
      const current = i === quiz.index && !done;
      dots.append(el('span', 'ws-dot' + (done ? ' is-done' : current ? ' is-current' : ''), done ? '✓' : current ? '●' : '○'));
    });
    head.append(el('span', 'ws-quiz-progress', quiz.index + 1 + ' / ' + total), dots);
    return head;
  }

  function fillPlay(card, quiz) {
    const q = quiz.questions[quiz.index];
    const isOx = q.type === 'ox';
    const question = el('p', 'ws-question', q.question);
    question.tabIndex = -1;

    const options = el('div', 'ws-options' + (isOx ? ' ws-options-ox' : ''));
    q.options.forEach((text, i) => {
      const node = button('ws-option' + (isOx ? ' ws-option-ox' : ''), 'answer', i);
      if (isOx) node.append(deco(i === 0 ? '⭕ ' : '❌ '));
      node.append(el('span', 'ws-option-text', text));
      options.append(node);
    });

    // 해설 자리를 먼저 만들어 둬야 화면 낭독기가 새 내용을 읽어 준다.
    const live = el('div', 'ws-explain-slot');
    live.setAttribute('aria-live', 'polite');
    card.append(quizHead(quiz), question, options, live, el('div', 'ws-quiz-next-slot'));
    if (quiz.answers[quiz.index] !== null) showGrading(card, quiz);
  }

  // 채점 결과를 지금 문항에 표시하고 잠근다.
  function showGrading(card, quiz) {
    const q = quiz.questions[quiz.index];
    const picked = quiz.answers[quiz.index];
    const correct = picked === q.answer;

    card.querySelectorAll('.ws-option').forEach((node, i) => {
      node.disabled = true;
      const isAnswer = i === q.answer;
      if (!isAnswer && i !== picked) return;
      node.classList.add(isAnswer ? 'is-correct' : 'is-wrong');
      const mark = el('span', 'ws-option-mark', isAnswer ? '✓' : '✕');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', isAnswer ? '정답' : '내가 고른 답');
      node.append(mark);
    });

    const lead = correct ? '정답이에요!' : '아쉬워요! 정답은 "' + q.options[q.answer] + '"이에요.';
    card.querySelector('.ws-explain-slot').replaceChildren(
      el('div', 'ws-explain ' + (correct ? 'is-correct' : 'is-wrong'), el('strong', '', lead), el('p', '', q.explain))
    );

    const last = quiz.index >= quiz.questions.length - 1;
    card.querySelector('.ws-quiz-next-slot').replaceChildren(
      last
        ? button('ws-btn ws-btn-primary ws-quiz-next', 'finish', null, quiz.questions.length + '문항 결과 보기 ', deco('🎉'))
        : button('ws-btn ws-btn-primary ws-quiz-next', 'next', null, '다음 문제 →')
    );
  }

  function answerQuestion(value) {
    const quiz = state.quiz;
    if (!quiz || quiz.phase !== 'play' || quiz.answers[quiz.index] !== null) return;
    if (quiz.questions[quiz.index].options[value] === undefined) return;
    quiz.answers[quiz.index] = value;
    saveQuiz(quiz, null);
    saveStore();

    const card = els.body.querySelector('.ws-quiz');
    showGrading(card, quiz);
    card.querySelector('.ws-quiz-head').replaceWith(quizHead(quiz));
    const next = card.querySelector('.ws-quiz-next');
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
  }

  function nextQuestion() {
    const quiz = state.quiz;
    if (!quiz || quiz.answers[quiz.index] === null || quiz.index >= quiz.questions.length - 1) return;
    quiz.index += 1;
    refreshQuiz('.ws-question');
  }

  function finishQuiz() {
    const quiz = state.quiz;
    if (!quiz || quiz.finished || quiz.answers.includes(null)) return;
    const now = new Date().toISOString();
    const record = ensureEpisodeRecord(quiz.episodeId);
    quiz.finished = true;
    quiz.phase = 'result';
    quiz.firstReward = !record.done;
    saveQuiz(quiz, now);
    // 별·스티커는 편마다 처음 한 번만 준다.
    if (!record.done) {
      record.done = true;
      record.stickerAt = now;
    }
    saveStore();
    refreshBar();
    refreshQuiz('.ws-result-title');
  }

  function fillResult(card, quiz, ep) {
    const total = quiz.questions.length;
    const title = el('p', 'ws-result-title', deco('🎉 '), total + '문항 완료! ' + quizScore(quiz) + ' / ' + total);
    title.tabIndex = -1;
    const stamp = el('div', 'ws-result-stamp', deco(ep.stickerIcon || '', 'ws-result-sticker'), star('ws-result-star'));
    const message = el('div', 'ws-result-message');
    if (quiz.firstReward) {
      message.append(
        el('p', '', '별 ' + rewardOf(ep) + '개를 받았어요! ', star()),
        el('p', '', '스티커 도장판에 붙였어요!')
      );
    } else {
      message.append(el('p', '', '이미 받은 별이에요. ' + levelInfo(quiz.level).short.split(' ')[0] + '도 완료!'));
    }
    card.append(
      quizHead(quiz),
      el(
        'div',
        'ws-result',
        title,
        stamp,
        message,
        el(
          'div',
          'ws-result-actions',
          button('ws-btn ws-btn-ghost', 'retry', null, '다시 풀기'),
          button('ws-btn ws-btn-primary', 'board', null, '스티커 도장판 보기'),
          button('ws-btn ws-btn-ghost', 'close', null, '닫기')
        )
      )
    );
  }

  function fillReview(card, quiz) {
    const total = quiz.questions.length;
    card.append(
      quizHead(quiz),
      el('p', 'ws-review-lead', levelInfo(quiz.level).short + ' 완료 · ' + quizScore(quiz) + ' / ' + total)
    );
    quiz.questions.forEach((q, i) => {
      const picked = quiz.answers[i];
      const correct = picked === q.answer;
      const item = el(
        'div',
        'ws-review-item',
        el('p', 'ws-review-question', i + 1 + '. ' + q.question),
        el('p', 'ws-review-answer ' + (correct ? 'is-correct' : 'is-wrong'), deco(correct ? '✓ ' : '✕ '), '내가 고른 답: ' + q.options[picked])
      );
      if (!correct) item.append(el('p', 'ws-review-answer is-correct', deco('✓ '), '정답: ' + q.options[q.answer]));
      item.append(el('p', 'ws-review-explain', q.explain));
      card.append(item);
    });
    card.append(button('ws-btn ws-btn-primary', 'retry', null, '다시 풀기'));
  }

  function retryQuiz() {
    const ep = state.byId.get(state.episodeId);
    if (!ep) return;
    startQuiz(ep, true);
    refreshQuiz('.ws-question');
  }

  /* ---------------------------------------------------------------------
     뷰 B — 스티커 도장판
     --------------------------------------------------------------------- */

  function renderBoardView() {
    state.view = 'board';
    state.episodeId = null;
    state.quiz = null;
    els.heading.textContent = '내 스티커 도장판';

    const profile = activeProfile();
    const total = state.episodes.length;
    const done = doneCount(profile);

    const fill = el('span', 'ws-progress-fill');
    fill.style.width = (total ? (done / total) * 100 : 0) + '%';
    const track = el('div', 'ws-progress-bar', fill);
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', '완료한 편');
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', String(total));
    track.setAttribute('aria-valuenow', String(done));

    const board = el('div', 'ws-board');
    state.episodes.forEach((ep) => {
      const finished = isDone(profile, ep.id);
      const cell = button(
        'ws-board-cell' + (finished ? ' is-done' : ''),
        'cell',
        ep.id,
        el('span', 'ws-cell-num', ep.number),
        el('span', 'ws-cell-icon', ep.stickerIcon),
        el('span', 'ws-cell-title', ep.title)
      );
      if (ep.isGuide) cell.append(el('span', 'ws-cell-guide', '가이드'));
      if (finished) cell.append(star('ws-cell-star'));
      cell.setAttribute(
        'aria-label',
        ep.number + ' ' + ep.title + (ep.isGuide ? ', 가이드' : '') + (finished ? ', 완료' : ', 아직 안 풀었어요')
      );
      board.append(cell);
    });

    els.body.replaceChildren(
      buildBar(),
      el('p', 'ws-board-head', total + '편을 하나씩 풀 때마다 스티커가 붙어요.'),
      el(
        'div',
        'ws-board-actions',
        el('div', 'ws-progress', el('span', 'ws-progress-text', done + ' / ' + total), track),
        printButton()
      ),
      board
    );
  }

  /* ---------------------------------------------------------------------
     인쇄 요약 (A4 1장)
     --------------------------------------------------------------------- */

  function buildPrintSummary(episodeId) {
    const profile = activeProfile();
    const now = new Date();
    const total = state.episodes.length;

    const grid = el('div', 'ws-print-grid');
    state.episodes.forEach((ep) => {
      const finished = isDone(profile, ep.id);
      grid.append(
        el(
          'div',
          'ws-print-cell' + (finished ? ' is-done' : ''),
          el('span', 'ws-print-num', ep.number),
          el('span', 'ws-print-icon', finished ? ep.stickerIcon : '○'),
          el('span', 'ws-print-title', ep.title)
        )
      );
    });

    const nodes = [
      el(
        'div',
        'ws-print-head',
        el('strong', '', '패카스쿨 | Peca School'),
        el('span', '', '웹 학습지 요약'),
        el('span', '', now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일')
      ),
      el(
        'p',
        'ws-print-meta',
        el('strong', '', profile.nickname),
        ' · ' + levelInfo(profile.level).label + ' · ',
        star(),
        ' ' + starCount(profile) + ' / ' + starTotal() + ' · 완료 ' + doneCount(profile) + ' / ' + total
      ),
      grid,
    ];

    const ep = episodeId ? state.byId.get(episodeId) : null;
    if (ep) {
      const record = episodeRecord(ep.id);
      const check = (value, label) => el('p', 'ws-print-check', (value ? '✓ ' : '☐ ') + label);
      const block = el(
        'div',
        'ws-print-ep',
        el('h2', '', 'EP ' + ep.number + ' · ' + ep.title),
        el('p', '', ep.summaryOneLine)
      );
      if (isObject(ep.trackA_ko)) {
        block.append(
          el(
            'div',
            'ws-print-track',
            el('h3', '', '트랙 A · 한국어 말하기 미션'),
            el('p', '', ep.trackA_ko.mission),
            el('p', '', '키워드: ' + (ep.trackA_ko.keywords || []).join(' · ')),
            check(record.trackA, '말했어요')
          )
        );
      }
      if (isObject(ep.trackB_en)) {
        block.append(
          el(
            'div',
            'ws-print-track',
            el('h3', '', '트랙 B · 영어 표현'),
            el('p', '', (ep.trackB_en.words || []).map((w) => w.en + ' (' + w.ko + ')').join(' · ')),
            el('p', '', english('strong', '', ep.trackB_en.sentence), ' — ' + ep.trackB_en.sentenceKo),
            check(record.trackB, '읽었어요')
          )
        );
      }
      const results = LEVEL_IDS.filter((lv) => record.levels[lv] && record.levels[lv].completedAt).map(
        (lv) => levelInfo(lv).short.split(' ')[0] + ' ' + record.levels[lv].score + '/' + record.levels[lv].answers.length
      );
      if (results.length) block.append(el('p', 'ws-print-quiz', '퀴즈 결과: ' + results.join(' · ')));
      nodes.push(block);
    }

    nodes.push(el('p', 'ws-print-foot', '이 요약은 이 기기의 브라우저에만 저장된 기록으로 만든 것이에요.'));
    els.print.replaceChildren(...nodes);
  }

  // 학습지가 열려 있을 때만 요약을 인쇄한다. 닫혀 있으면 기존 본문 인쇄가 그대로 동작한다.
  function preparePrint() {
    if (!els.print) return;
    if (!state.open || !state.loaded) {
      els.print.replaceChildren();
      return;
    }
    buildPrintSummary(state.view === 'episode' ? state.episodeId : currentHashEpisodeId());
  }

  /* ---------------------------------------------------------------------
     렌더링 · 라우팅 연동
     --------------------------------------------------------------------- */

  function renderMessage(text) {
    const node = el('p', 'ws-message', text);
    node.setAttribute('role', 'status');
    els.body.replaceChildren(node);
  }

  function render(view, episodeId) {
    if (!state.loaded) {
      state.view = view;
      state.episodeId = episodeId;
      els.heading.textContent = view === 'board' ? '내 스티커 도장판' : '학습지';
      renderMessage(state.loadError ? TEXT.loadError : TEXT.loading);
    } else if (view === 'episode') {
      renderEpisodeView(episodeId);
    } else {
      renderBoardView();
    }
  }

  // 같은 화면을 다시 그리되 스크롤 위치와 누른 버튼의 포커스는 지킨다.
  function rerender(action, value) {
    const top = els.body.scrollTop;
    render(state.view, state.episodeId);
    els.body.scrollTop = top;
    if (!action) return;
    const target = Array.from(els.body.querySelectorAll('[data-ws-action="' + action + '"]')).find(
      (node) => value === undefined || node.dataset.wsValue === value
    );
    if (target) target.focus({ preventScroll: true });
  }

  function showView(view, episodeId) {
    state.renaming = false;
    render(view, episodeId);
    els.body.scrollTop = 0;
    els.sheet.focus({ preventScroll: true });
  }

  function rawHash() {
    const raw = window.location.hash.replace(/^#/, '').trim();
    try {
      return decodeURIComponent(raw);
    } catch (err) {
      return raw;
    }
  }

  function currentHashEpisodeId() {
    const id = rawHash();
    return state.byId.has(id) ? id : null;
  }

  // 지금 화면에 보이는 편 id. 학습지 데이터에 없는 편도 그대로 돌려줘 '준비 중'을 안내한다.
  function visibleEpisodeId() {
    const article = document.getElementById('episode');
    if (!article || article.hidden) return null;
    const active = document.querySelector('.toc-item.is-active');
    return currentHashEpisodeId() || (active && active.dataset.id) || rawHash() || null;
  }

  function onHashChange() {
    if (!state.open) return;
    const id = currentHashEpisodeId();
    if (id) {
      if (state.view !== 'episode' || state.episodeId !== id) showView('episode', id);
    } else if (['', 'hub', 'starter-kit'].includes(rawHash())) {
      if (state.view !== 'board') showView('board', null);
    }
  }

  /* ---------------------------------------------------------------------
     오버레이
     --------------------------------------------------------------------- */

  function openOverlay(view, episodeId) {
    if (!state.open) state.opener = document.activeElement;
    state.open = true;
    els.overlay.hidden = false;
    document.body.classList.add('ws-open');
    showView(view, episodeId);
  }

  function closeOverlay() {
    if (!state.open) return;
    state.open = false;
    state.quiz = null;
    els.overlay.hidden = true;
    document.body.classList.remove('ws-open');
    // 누른 버튼이 화면 전환으로 숨었으면 지금 보이는 버튼으로 돌아간다.
    const visible = (node) => node && node !== document.body && node.getClientRects().length > 0;
    const target = [state.opener, document.getElementById('wsEpisodeBtn'), document.getElementById('content')].find(visible);
    if (target) target.focus({ preventScroll: true });
    state.opener = null;
  }

  function onKeydown(event) {
    if (!state.open) return;
    if (event.key === 'Escape') {
      if (event.isComposing) return;
      event.preventDefault();
      event.stopPropagation(); // 뒤의 목차 서랍까지 함께 닫히지 않게
      closeOverlay();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = Array.from(els.sheet.querySelectorAll('button:not([disabled]), input, a[href]')).filter(
      (node) => node.getClientRects().length > 0
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    if (event.shiftKey && (current === first || current === els.sheet)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onBodyClick(event) {
    const node = event.target.closest('[data-ws-action]');
    if (!node || node.disabled) return;
    const value = node.dataset.wsValue;
    switch (node.dataset.wsAction) {
      case 'profile':
        setActiveProfile(value);
        rerender('profile', value);
        break;
      case 'rename': {
        state.renaming = true;
        refreshBar();
        const input = els.body.querySelector('.ws-rename-input');
        input.focus();
        input.select();
        break;
      }
      case 'rename-cancel':
        closeRename();
        break;
      case 'level':
        setLevel(value);
        rerender('level', value);
        break;
      case 'track':
        toggleTrack(value, node);
        break;
      case 'answer':
        answerQuestion(Number(value));
        break;
      case 'next':
        nextQuestion();
        break;
      case 'finish':
        finishQuiz();
        break;
      case 'retry':
        retryQuiz();
        break;
      case 'board':
        showView('board', null);
        break;
      case 'close':
        closeOverlay();
        break;
      case 'cell':
        showView('episode', value);
        window.location.hash = '#' + value;
        break;
      case 'print':
        preparePrint();
        window.print();
        break;
      default:
    }
  }

  function closeRename() {
    state.renaming = false;
    refreshBar();
    const node = els.body.querySelector('.ws-rename-btn');
    if (node) node.focus({ preventScroll: true });
  }

  /* ---------------------------------------------------------------------
     시작
     --------------------------------------------------------------------- */

  function bind(id, handler) {
    const node = document.getElementById(id);
    if (node) {
      node.addEventListener('click', () => {
        node.focus({ preventScroll: true }); // 사파리는 클릭해도 버튼에 포커스를 주지 않는다
        handler();
      });
    }
  }

  function openForCurrentPage() {
    const id = visibleEpisodeId();
    openOverlay(id ? 'episode' : 'board', id);
  }

  async function loadWorksheets() {
    try {
      const res = await fetch('./worksheets.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('worksheets.json ' + res.status);
      const data = await res.json();
      const episodes = Array.isArray(data.episodes) ? data.episodes.filter((ep) => isObject(ep) && ep.id) : [];
      if (!episodes.length) throw new Error('worksheets.json empty');
      state.episodes = episodes;
      state.byId = new Map(episodes.map((ep) => [ep.id, ep]));
      if (isObject(data.meta) && Array.isArray(data.meta.levels)) {
        state.levels = data.meta.levels.filter((lv) => isObject(lv) && lv.short && lv.label);
      }
      state.loaded = true;
    } catch (err) {
      state.loadError = true;
    }
    if (state.open) rerender();
  }

  function init() {
    els.overlay = document.getElementById('wsOverlay');
    els.sheet = document.getElementById('wsSheet');
    els.body = document.getElementById('wsSheetBody');
    els.heading = document.getElementById('wsSheetHeading');
    els.print = document.getElementById('wsPrint');
    if (!els.overlay || !els.sheet || !els.body || !els.heading) return;

    state.store = loadStore();
    saveStore();

    bind('wsEpisodeBtn', openForCurrentPage);
    bind('wsTopBtn', openForCurrentPage);
    bind('wsSidebarBtn', () => openOverlay('board', null));
    bind('wsHubBoardBtn', () => openOverlay('board', null));
    bind('wsCloseBtn', closeOverlay);

    // 허브의 '1편부터 학습지 풀기': 링크 이동(#00)은 그대로 두고 학습지도 함께 연다.
    const hubLink = document.querySelector('.ws-hub-link');
    if (hubLink) {
      hubLink.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        openOverlay('episode', hubLink.getAttribute('href').replace(/^#/, ''));
      });
    }

    els.body.addEventListener('click', onBodyClick);
    els.body.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = els.body.querySelector('.ws-rename-input');
      if (!input) return;
      renameProfile(state.store.activeProfile, input.value);
      closeRename();
    });
    els.overlay.addEventListener('click', (event) => {
      if (event.target === els.overlay) closeOverlay();
    });
    document.addEventListener('keydown', onKeydown, true);
    // 편을 바꿀 때 app.js가 본문으로 옮긴 포커스를 시트로 되돌린다.
    document.addEventListener('focusin', (event) => {
      if (state.open && !els.sheet.contains(event.target)) els.sheet.focus({ preventScroll: true });
    });
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('beforeprint', preparePrint);
    // 다른 탭에서 바뀐 진도를 덮어쓰지 않도록 다시 읽는다.
    window.addEventListener('storage', (event) => {
      if (event.key !== STORE_KEY && event.key !== null) return;
      state.store = loadStore();
      state.quiz = null;
      if (state.open) rerender();
    });

    loadWorksheets();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
