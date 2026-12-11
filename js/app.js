/* ============================================================
   Guanlan Pop Lab — application logic
   Vanilla ES6 · localStorage · DOM textContent only (XSS-safe)
   ============================================================ */
(function () {
  'use strict';

  var I18N = window.I18N || {};
  var root = document.documentElement;
  var lang = String(root.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';

  var LS = {
    lang: 'glj_lang',
    theme: 'glj_theme',
    sound: 'glj_sound',
    status: 'glj_status',
    quiz: 'glj_quiz_result',
    quizHistory: 'glj_quiz_history',
    votes: 'glj_votes',
    myVote: 'glj_myvote',
    notes: 'glj_notes',
    done: 'glj_done',
    forgeTpl: 'glj_forge_tpl',
    forgeSeal: 'glj_forge_seal',
    sealCount: 'glj_seal_count'
  };

  var CATS = ['learning', 'coding', 'research', 'aesthetics', 'attention', 'career'];
  var PERSONAS = ['pilot', 'hoarder', 'surfer', 'purist'];
  var SEALS = ['guanlan', 'qiuzheng', 'zixing', 'none'];
  var STAMPED_SEALS = ['guanlan', 'qiuzheng', 'zixing'];

  var CONTACT_MAIL = '2687386380@qq.com';

  /* one localStorage value may never grow past this — a bloated or hostile entry is dropped, not parsed */
  var LS_MAX_CHARS = 512 * 1024;
  var storageFailed = false;

  /* scores: [independence x, leverage y] per option */
  var QUIZ_META = [
    [{ x: 90, y: 70 }, { x: 20, y: 90 }, { x: 85, y: 30 }, { x: 70, y: 45 }],
    [{ x: 85, y: 75 }, { x: 25, y: 85 }, { x: 90, y: 25 }, { x: 55, y: 80 }],
    [{ x: 75, y: 80 }, { x: 30, y: 85 }, { x: 80, y: 20 }, { x: 35, y: 55 }],
    [{ x: 90, y: 65 }, { x: 30, y: 85 }, { x: 85, y: 15 }, { x: 65, y: 85 }],
    [{ x: 90, y: 75 }, { x: 25, y: 85 }, { x: 60, y: 30 }, { x: 50, y: 80 }],
    [{ x: 85, y: 60 }, { x: 20, y: 40 }, { x: 75, y: 15 }, { x: 60, y: 90 }]
  ];

  var quiz = {
    idx: 0,
    answers: new Array(6).fill(null),
    result: null
  };

  /* decoded from the URL hash, e.g. #quiz=pilot&x=78&y=82&lang=en */
  var shared = null;

  /* Web Audio click synth — off until the visitor turns it on */
  var sound = { on: false, ctx: null };

  var statusIndex = 0;
  var activeCat = 'all';
  var query = '';
  var votes = {};
  var myVote = {};
  var notes = {};
  var drafts = {};
  var doneEntries = [];
  var quizHistory = [];
  var sealCount = 0;

  var timer = {
    duration: 25 * 60,
    remaining: 25 * 60,
    minutes: 25,
    running: false,
    phase: 'ready',
    endAt: 0,
    tickId: null,
    task: ''
  };
  var digitEls = [];

  var forgeTpl = 'cobalt';
  var forgeSeal = 'guanlan';

  /* ---------- tiny helpers ---------- */
  function byId(id) {
    return document.getElementById(id);
  }

  function t(path) {
    return tr(path, lang);
  }

  function tr(path, langKey) {
    var node = I18N[langKey === 'en' ? 'en' : 'zh'];
    if (!node) return path;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i += 1) {
      if (node === null || node === undefined) return path;
      node = node[parts[i]];
    }
    return node === undefined ? path : node;
  }

  function setText(target, text) {
    var node = typeof target === 'string' ? byId(target) : target;
    if (node) node.textContent = text == null ? '' : String(text);
  }

  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function load(key, fallback) {
    var raw;
    try {
      raw = localStorage.getItem(key);
    } catch (err) {
      markStorageFailed();
      return fallback;
    }
    if (raw === null) return fallback;
    if (raw.length > LS_MAX_CHARS) {
      markStorageFailed();
      return fallback;
    }
    try {
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function save(key, value) {
    var raw = JSON.stringify(value);
    if (raw.length > LS_MAX_CHARS) {
      markStorageFailed();
      return false;
    }
    try {
      localStorage.setItem(key, raw);
      return true;
    } catch (err) {
      markStorageFailed();
      return false;
    }
  }

  function setRaw(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      markStorageFailed();
      return false;
    }
  }

  function getRaw(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      markStorageFailed();
      return null;
    }
  }

  function isObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  /* a silent write failure would quietly lose the visitor's records — say so instead */
  function markStorageFailed() {
    if (storageFailed) return;
    storageFailed = true;
    renderStorageNote();
  }

  function renderStorageNote() {
    var node = byId('storageNote');
    if (node) node.hidden = !storageFailed;
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function nowTime() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function fmtDate(date) {
    var d = date || new Date();
    try {
      return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'zh-CN', {
        year: 'numeric',
        month: lang === 'en' ? 'short' : 'long',
        day: 'numeric'
      }).format(d);
    } catch (err) {
      return d.toISOString().slice(0, 10);
    }
  }

  var toastTimer = null;
  function toast(message) {
    var node = byId('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      node.classList.remove('is-on');
    }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    area.remove();
    return ok;
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------- pop sound: Web Audio synth, zero audio files, off by default ---------- */
  var SOUNDS = {
    click: [{ from: 1900, to: 900, at: 0, dur: 0.07, gain: 0.05 }],
    pop: [{ from: 520, to: 1400, at: 0, dur: 0.09, gain: 0.05 }],
    swap: [
      { from: 900, to: 1500, at: 0, dur: 0.06, gain: 0.04 },
      { from: 1500, to: 2100, at: 0.07, dur: 0.06, gain: 0.04 }
    ],
    done: [
      { from: 660, to: 660, at: 0, dur: 0.12, gain: 0.05 },
      { from: 880, to: 880, at: 0.11, dur: 0.12, gain: 0.05 },
      { from: 1320, to: 1320, at: 0.22, dur: 0.2, gain: 0.05 }
    ]
  };

  function audioContext() {
    if (sound.ctx) return sound.ctx;
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      sound.ctx = new Ctor();
    } catch (err) {
      sound.ctx = null;
    }
    return sound.ctx;
  }

  function blip(kind) {
    if (!sound.on) return;
    var ctx = audioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') ctx.resume();

    var notes = SOUNDS[kind] || SOUNDS.click;
    var base = ctx.currentTime;
    notes.forEach(function (note) {
      var start = base + note.at;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(note.from, start);
      osc.frequency.exponentialRampToValueAtTime(note.to, start + note.dur * 0.6);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(note.gain, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + note.dur + 0.02);
    });
  }

  function renderSoundButton() {
    var btn = byId('soundToggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', sound.on ? 'true' : 'false');
    btn.setAttribute('title', t(sound.on ? 'nav.soundOn' : 'nav.soundOff'));
  }

  function setSound(next) {
    sound.on = Boolean(next);
    setRaw(LS.sound, sound.on ? 'on' : 'off');
    renderSoundButton();
  }

  /* ---------- pop motion feedback ---------- */
  function replay(node, className) {
    if (!node) return;
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
  }

  function flashTheme() {
    replay(byId('switchFlash'), 'is-on');
  }

  /* 落印：先显示，再让 CSS 播一次 280ms 的钤印动作；减少动态时直接静态呈现 */
  function stampSeal(node) {
    if (!node) return;
    node.hidden = false;
    if (prefersReducedMotion()) {
      node.classList.remove('is-stamped');
      return;
    }
    replay(node, 'is-stamped');
  }

  function sealText(key) {
    var value = t('seal.' + key);
    return typeof value === 'string' ? value : '';
  }

  function swapContent() {
    replay(byId('main'), 'is-swap');
  }

  var POP_COLORS = ['is-shiqing', 'is-nijin', 'is-zhusha', 'is-shilv', 'is-ink'];
  var badgeIndex = { burst: 2, issue: 4 };

  function popBadge(node, key) {
    if (!node) return;
    var next = ((badgeIndex[key] || 0) + 1) % POP_COLORS.length;
    badgeIndex[key] = next;
    POP_COLORS.forEach(function (name) { node.classList.remove(name); });
    node.classList.add(POP_COLORS[next]);
    replay(node, 'is-popping');
  }

  function cycleBurstWord() {
    var words = t('hero.burstWords');
    if (!Array.isArray(words) || !words.length) return;
    var node = byId('badgeBurstTxt');
    if (!node) return;
    var current = words.indexOf(node.textContent);
    node.textContent = words[(current + 1) % words.length];
  }

  /* ---------- global i18n ---------- */
  function applyStatic() {
    root.lang = lang === 'zh' ? 'zh-CN' : 'en';

    var textNodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i += 1) {
      var value = t(textNodes[i].getAttribute('data-i18n'));
      if (typeof value === 'string') textNodes[i].textContent = value;
    }

    var phNodes = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < phNodes.length; j += 1) {
      var ph = t(phNodes[j].getAttribute('data-i18n-ph'));
      if (typeof ph === 'string') phNodes[j].setAttribute('placeholder', ph);
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < ariaNodes.length; k += 1) {
      var label = t(ariaNodes[k].getAttribute('data-i18n-aria'));
      if (typeof label === 'string') ariaNodes[k].setAttribute('aria-label', label);
    }

    renderSoundButton();
    renderStorageNote();

    document.title = t('meta.title');
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', t('meta.description'));
    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', t('meta.title'));
    var ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', t('meta.description'));
    var twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute('content', t('meta.title'));
    var twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute('content', t('meta.description'));

    var zhBtn = byId('langZh');
    var enBtn = byId('langEn');
    if (zhBtn) zhBtn.setAttribute('aria-pressed', lang === 'zh' ? 'true' : 'false');
    if (enBtn) enBtn.setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');

    applyTheme();
  }

  function applyTheme() {
    var isNight = root.getAttribute('data-theme') === 'night';
    var label = byId('themeLabel');
    if (label) label.textContent = t(isNight ? 'nav.themeNight' : 'nav.themeSun');
    var btn = byId('themeToggle');
    if (btn) btn.setAttribute('aria-pressed', isNight ? 'true' : 'false');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isNight ? '#0D1318' : '#F3ECE0');
  }

  function setLang(next) {
    if (next !== 'zh' && next !== 'en') return;
    if (next === lang) return;
    lang = next;
    setRaw(LS.lang, lang);
    applyStatic();
    renderTicker();
    renderStatus();
    renderQuiz();
    renderShared();
    renderDebateFilters();
    renderDebate();
    renderTimer();
    renderDone();
    renderForge();
    swapContent();
  }

  /* ---------- ticker ---------- */
  function renderTicker() {
    var items = t('ticker');
    var track = byId('tickerTrack');
    if (!Array.isArray(items) || !track) return;
    clear(track);
    for (var group = 0; group < 2; group += 1) {
      var g = make('div', 'ticker__group');
      if (group === 1) g.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < items.length; i += 1) {
        g.appendChild(make('span', 'ticker__item', items[i]));
        var star = make('span', 'ticker__star', '✦');
        star.setAttribute('aria-hidden', 'true');
        g.appendChild(star);
      }
      track.appendChild(g);
    }
  }

  /* ---------- hero status ---------- */
  function renderStatus() {
    var statuses = t('hero.statuses');
    if (!Array.isArray(statuses) || !statuses.length) return;
    statusIndex = ((statusIndex % statuses.length) + statuses.length) % statuses.length;
    var item = statuses[statusIndex];
    if (!item) return;
    setText('statusValue', item.label);
    setText('statusNote', item.note);
    var btn = byId('statusBtn');
    if (btn) btn.setAttribute('aria-label', t('hero.statusCycle'));
  }

  function cycleStatus() {
    var statuses = t('hero.statuses');
    if (!Array.isArray(statuses) || !statuses.length) return;
    statusIndex = (statusIndex + 1) % statuses.length;
    save(LS.status, statusIndex);
    renderStatus();
    var card = document.querySelector('.status-card');
    if (card) {
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
    }
  }

  /* ---------- calibration quiz ---------- */
  function validResult(result) {
    if (!isObject(result)) return false;
    if (typeof result.x !== 'number' || typeof result.y !== 'number') return false;
    if (PERSONAS.indexOf(result.persona) === -1) return false;
    return Boolean(t('calibration.personas.' + result.persona));
  }

  /* whitelist a stored/imported quiz result — returns a fresh object or null */
  function cleanResult(raw) {
    if (!isObject(raw)) return null;
    if (typeof raw.x !== 'number' || typeof raw.y !== 'number') return null;
    if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y)) return null;
    if (raw.x < 0 || raw.x > 100 || raw.y < 0 || raw.y > 100) return null;
    if (PERSONAS.indexOf(raw.persona) === -1) return null;
    if (!t('calibration.personas.' + raw.persona)) return null;
    var out = { x: Math.round(raw.x), y: Math.round(raw.y), persona: raw.persona };
    if (typeof raw.date === 'string' && raw.date.length <= 40) out.date = raw.date;
    return out;
  }

  function renderQuiz() {
    var stage = byId('quizStage');
    var resultBox = byId('quizResult');
    if (!stage || !resultBox) return;

    renderHistory();

    if (quiz.result) {
      stage.hidden = true;
      resultBox.hidden = false;
      showResult(quiz.result);
      return;
    }

    stage.hidden = false;
    resultBox.hidden = true;

    var questions = t('calibration.questions');
    if (!Array.isArray(questions) || !questions.length) return;
    if (quiz.idx >= questions.length) quiz.idx = questions.length - 1;
    if (quiz.idx < 0) quiz.idx = 0;

    var question = questions[quiz.idx];
    setText('quizProgressText', t('calibration.progress')
      .replace('{i}', String(quiz.idx + 1))
      .replace('{n}', String(questions.length)));

    var bar = byId('quizProgressBar');
    if (bar) bar.style.width = (((quiz.idx + 1) / questions.length) * 100).toFixed(1) + '%';

    setText('quizQuestionText', question.prompt);

    var optionsWrap = byId('quizOptions');
    if (!optionsWrap) return;
    clear(optionsWrap);

    question.options.forEach(function (optionText, index) {
      var btn = make('button', 'opt');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', quiz.answers[quiz.idx] === index ? 'true' : 'false');
      btn.setAttribute('aria-keyshortcuts', String(index + 1));
      if (quiz.answers[quiz.idx] === index) btn.classList.add('is-on');

      var letter = make('span', 'opt__letter', String.fromCharCode(65 + index));
      letter.setAttribute('aria-hidden', 'true');
      btn.appendChild(letter);
      btn.appendChild(make('span', 'opt__text', optionText));
      btn.addEventListener('click', function () {
        chooseAnswer(index);
      });
      optionsWrap.appendChild(btn);
    });

    var back = byId('quizBackBtn');
    if (back) back.disabled = quiz.idx === 0;
  }

  function chooseAnswer(index) {
    var questions = t('calibration.questions');
    if (!Array.isArray(questions) || !questions.length) return;

    quiz.answers[quiz.idx] = index;

    if (quiz.idx < questions.length - 1) {
      quiz.idx += 1;
      renderQuiz();
      return;
    }

    var xs = 0;
    var ys = 0;
    var count = 0;
    for (var i = 0; i < questions.length; i += 1) {
      var chosen = quiz.answers[i];
      var meta = QUIZ_META[i] && QUIZ_META[i][chosen];
      if (!meta) meta = QUIZ_META[i] ? QUIZ_META[i][0] : { x: 50, y: 50 };
      xs += meta.x;
      ys += meta.y;
      count += 1;
    }
    var x = Math.round(xs / count);
    var y = Math.round(ys / count);
    var persona = x >= 50 ? (y >= 50 ? 'pilot' : 'purist') : (y >= 50 ? 'hoarder' : 'surfer');

    quiz.result = { x: x, y: y, persona: persona, date: new Date().toISOString() };
    save(LS.quiz, quiz.result);
    quizHistory.unshift(cleanResult(quiz.result));
    quizHistory = quizHistory.slice(0, 20);
    save(LS.quizHistory, quizHistory);
    renderQuiz();
  }

  function showResult(result) {
    var persona = t('calibration.personas.' + result.persona);
    if (!persona || typeof persona !== 'object') return;

    setText('personaName', persona.name);
    setText('personaTag', persona.tag);
    setText('personaBlurb', persona.blurb);

    setText('scoreInd', result.x + '%');
    setText('scoreLev', result.y + '%');
    var indBar = byId('scoreIndBar');
    var levBar = byId('scoreLevBar');
    if (indBar) indBar.style.width = result.x + '%';
    if (levBar) levBar.style.width = result.y + '%';

    var list = byId('prescriptionList');
    if (list) {
      clear(list);
      var items = Array.isArray(persona.r) ? persona.r : [];
      items.forEach(function (text) {
        list.appendChild(make('li', '', text));
      });
    }

    drawChart(result);
    stampSeal(byId('rxSeal'));
  }

  function fmtStamp(raw) {
    if (typeof raw !== 'string' || !raw) return '';
    var d = new Date(raw);
    if (isNaN(d.getTime())) return raw.slice(0, 10);
    return fmtDate(d);
  }

  /* every finished check stays one click away, so a result is never a dead end */
  function renderHistory() {
    var block = byId('historyBlock');
    var list = byId('historyList');
    if (!block || !list) return;

    var items = Array.isArray(quizHistory) ? quizHistory.filter(Boolean) : [];
    clear(list);
    block.hidden = items.length === 0;
    if (!items.length) return;

    setText('historyCount', t('calibration.historyCount').replace('{n}', String(items.length)));

    items.forEach(function (entry) {
      var persona = t('calibration.personas.' + entry.persona);
      if (!persona || typeof persona !== 'object') return;
      var li = make('li', 'history__item');
      var btn = make('button', 'history-btn');
      btn.type = 'button';
      btn.setAttribute('data-sfx', 'click');
      btn.appendChild(make('span', 'history-btn__name', persona.name));
      btn.appendChild(make('span', 'history-btn__meta', entry.x + '% / ' + entry.y + '%'));
      var stamp = fmtStamp(entry.date);
      if (stamp) btn.appendChild(make('span', 'history-btn__date', stamp));
      btn.addEventListener('click', function () {
        reviewResult(entry);
      });
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function reviewResult(entry) {
    var clean = cleanResult(entry);
    if (!clean) return;
    quiz.result = clean;
    save(LS.quiz, clean);
    renderQuiz();
  }

  function svgNode(name, attrs) {
    var NS = 'http://www.w3.org/2000/svg';
    var node = document.createElementNS(NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function drawChart(result, langKey, wrapId) {
    var useLang = langKey === 'en' || langKey === 'zh' ? langKey : lang;
    var wrap = byId(wrapId || 'chartWrap');
    if (!wrap) return;
    clear(wrap);

    var NS = 'http://www.w3.org/2000/svg';
    var svg = svgNode('svg', {
      viewBox: '0 0 440 440',
      class: 'chart',
      role: 'img'
    });
    svg.setAttribute('aria-label', tr('calibration.title', useLang) + ' — ' + tr('calibration.chartCaption', useLang));

    var title = document.createElementNS(NS, 'title');
    title.textContent = tr('calibration.title', useLang) + ' · ' + tr('calibration.chartCaption', useLang);
    svg.appendChild(title);

    var x0 = 64;
    var y0 = 44;
    var w = 330;
    var h = 330;

    var quads = [
      { x: x0, y: y0, cls: 'q1' },
      { x: x0 + w / 2, y: y0, cls: 'q2' },
      { x: x0, y: y0 + h / 2, cls: 'q3' },
      { x: x0 + w / 2, y: y0 + h / 2, cls: 'q4' }
    ];
    quads.forEach(function (q) {
      svg.appendChild(svgNode('rect', {
        x: q.x,
        y: q.y,
        width: w / 2,
        height: h / 2,
        class: 'quad ' + q.cls
      }));
    });

    [0.25, 0.5, 0.75].forEach(function (ratio) {
      svg.appendChild(svgNode('line', {
        x1: x0,
        y1: y0 + h * ratio,
        x2: x0 + w,
        y2: y0 + h * ratio,
        class: 'grid'
      }));
      svg.appendChild(svgNode('line', {
        x1: x0 + w * ratio,
        y1: y0,
        x2: x0 + w * ratio,
        y2: y0 + h,
        class: 'grid'
      }));
    });

    svg.appendChild(svgNode('line', {
      x1: x0,
      y1: y0 - 6,
      x2: x0,
      y2: y0 + h + 6,
      class: 'axis-line'
    }));
    svg.appendChild(svgNode('line', {
      x1: x0 - 6,
      y1: y0 + h,
      x2: x0 + w + 6,
      y2: y0 + h,
      class: 'axis-line'
    }));

    var labels = [
      { x: x0 + 8, y: y0 + 16, text: tr('calibration.quad.tl', useLang), anchor: 'start' },
      { x: x0 + w - 8, y: y0 + 16, text: tr('calibration.quad.tr', useLang), anchor: 'end' },
      { x: x0 + 8, y: y0 + h - 20, text: tr('calibration.quad.bl', useLang), anchor: 'start' },
      { x: x0 + w - 8, y: y0 + h - 20, text: tr('calibration.quad.br', useLang), anchor: 'end' }
    ];
    labels.forEach(function (item) {
      var node = svgNode('text', {
        x: item.x,
        y: item.y,
        class: 'q-label',
        'text-anchor': item.anchor
      });
      /* two short lines per quadrant — one long line collides in English */
      String(item.text).split(' · ').forEach(function (part, index) {
        var line = svgNode('tspan', { x: item.x, dy: index === 0 ? '0' : '11' });
        line.textContent = part;
        node.appendChild(line);
      });
      svg.appendChild(node);
    });

    var tick0 = svgNode('text', { x: x0 - 10, y: y0 + h + 18, class: 'tick', 'text-anchor': 'start' });
    tick0.textContent = '0';
    svg.appendChild(tick0);
    var tick100 = svgNode('text', { x: x0 + w + 6, y: y0 + h + 18, class: 'tick', 'text-anchor': 'end' });
    tick100.textContent = '100';
    svg.appendChild(tick100);

    var xTitle = svgNode('text', {
      x: x0 + w / 2,
      y: 420,
      class: 'axis-label',
      'text-anchor': 'middle'
    });
    xTitle.textContent = tr('poster.axisX', useLang);
    svg.appendChild(xTitle);

    var yTitle = svgNode('text', {
      x: 20,
      y: y0 + h / 2,
      class: 'axis-label',
      'text-anchor': 'middle',
      transform: 'rotate(-90 20 ' + (y0 + h / 2) + ')'
    });
    yTitle.textContent = tr('poster.axisY', useLang);
    svg.appendChild(yTitle);

    var dx = x0 + (Math.max(0, Math.min(100, result.x)) / 100) * w;
    var dy = y0 + (1 - Math.max(0, Math.min(100, result.y)) / 100) * h;

    svg.appendChild(svgNode('line', {
      x1: x0,
      y1: dy,
      x2: dx,
      y2: dy,
      class: 'guide'
    }));
    svg.appendChild(svgNode('line', {
      x1: dx,
      y1: y0 + h,
      x2: dx,
      y2: dy,
      class: 'guide'
    }));

    svg.appendChild(svgNode('circle', { cx: dx + 3, cy: dy + 3, r: 10, class: 'dot-shadow' }));
    svg.appendChild(svgNode('circle', { cx: dx, cy: dy, r: 10, class: 'dot-main' }));

    var tagW = 60;
    var tagH = 22;
    var tagX = dx + 16;
    if (tagX + tagW > x0 + w) tagX = dx - 16 - tagW;
    tagX = Math.max(x0 - 8, Math.min(x0 + w - tagW + 8, tagX));
    var tagY = dy - 36;
    if (tagY < y0 + 4) tagY = dy + 18;

    svg.appendChild(svgNode('rect', {
      x: tagX,
      y: tagY,
      width: tagW,
      height: tagH,
      rx: 5,
      class: 'tag-bg'
    }));
    var tagText = svgNode('text', {
      x: tagX + tagW / 2,
      y: tagY + 15,
      class: 'tag-text',
      'text-anchor': 'middle'
    });
    tagText.textContent = tr('poster.you', useLang);
    svg.appendChild(tagText);

    wrap.appendChild(svg);
  }

  function retakeQuiz() {
    quiz = { idx: 0, answers: new Array(6).fill(null), result: null };
    try { localStorage.removeItem(LS.quiz); } catch (err) { /* ignore */ }
    renderQuiz();
  }

  /* ---------- URL hash sharing: #quiz=pilot&x=78&y=82&lang=en ---------- */
  function shareUrl() {
    if (!quiz.result) return '';
    var base = String(location.href).split('#')[0];
    return base + '#quiz=' + quiz.result.persona
      + '&x=' + quiz.result.x
      + '&y=' + quiz.result.y
      + '&lang=' + lang;
  }

  function parseShareHash() {
    var raw = String(location.hash || '').replace(/^#/, '');
    if (!raw || raw.indexOf('quiz=') === -1) return null;

    var params = {};
    raw.split('&').forEach(function (pair) {
      var cut = pair.indexOf('=');
      if (cut === -1) return;
      var key = pair.slice(0, cut);
      var value = pair.slice(cut + 1);
      try {
        params[decodeURIComponent(key)] = decodeURIComponent(value);
      } catch (err) {
        params[key] = value;
      }
    });

    if (PERSONAS.indexOf(params.quiz) === -1) return null;

    /* a hand-edited or truncated link must be rejected, never silently read as 0 */
    var numeric = /^-?\d{1,4}(\.\d+)?$/;
    if (!numeric.test(String(params.x)) || !numeric.test(String(params.y))) return null;

    var x = Number(params.x);
    var y = Number(params.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

    return {
      persona: params.quiz,
      x: Math.round(Math.max(0, Math.min(100, x))),
      y: Math.round(Math.max(0, Math.min(100, y))),
      lang: params.lang === 'en' ? 'en' : (params.lang === 'zh' ? 'zh' : lang)
    };
  }

  function renderShared() {
    var panel = byId('sharedPanel');
    if (!panel) return;
    if (!shared) {
      panel.hidden = true;
      return;
    }

    var persona = tr('calibration.personas.' + shared.persona, shared.lang);
    if (!persona || typeof persona !== 'object') {
      panel.hidden = true;
      return;
    }

    panel.hidden = false;
    setText('sharedName', persona.name);
    setText('sharedTag', persona.tag);
    setText('sharedInd', shared.x + '%');
    setText('sharedLev', shared.y + '%');

    var nameNode = byId('sharedName');
    var tagNode = byId('sharedTag');
    var sharedLangAttr = shared.lang === 'en' ? 'en' : 'zh-CN';
    if (nameNode) nameNode.setAttribute('lang', sharedLangAttr);
    if (tagNode) tagNode.setAttribute('lang', sharedLangAttr);

    var indBar = byId('sharedIndBar');
    var levBar = byId('sharedLevBar');
    if (indBar) indBar.style.width = shared.x + '%';
    if (levBar) levBar.style.width = shared.y + '%';

    drawChart(shared, shared.lang, 'sharedChartWrap');
  }

  function copyShareLink() {
    var url = shareUrl();
    if (!url) return;
    copyText(url).then(function (ok) {
      toast(ok ? t('calibration.shareCopied') : t('calibration.shareFail'));
    });
  }

  function takeOwnQuiz() {
    shared = null;
    renderShared();
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (err) {
      location.hash = '';
    }
    retakeQuiz();
    var stage = byId('quizStage');
    if (stage && typeof stage.scrollIntoView === 'function') {
      stage.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }

  function exportPoster() {
    if (!quiz.result || !window.PopPoster) return;
    var canvas = window.PopPoster.cognitionReport({
      lang: lang,
      x: quiz.result.x,
      y: quiz.result.y,
      personaKey: quiz.result.persona
    });
    window.PopPoster.download(canvas, 'guanlanji-cognition-' + lang + '-' + todayKey() + '.png');
  }

  /* ---------- debate arena ---------- */
  function debateCategories() {
    return CATS.map(function (key) {
      return { key: key, label: t('debate.cats.' + key) };
    });
  }

  function renderDebateFilters() {
    var wrap = byId('debateFilters');
    if (!wrap) return;
    clear(wrap);

    var allBtn = make('button', 'chip', t('debate.all'));
    allBtn.type = 'button';
    allBtn.setAttribute('aria-pressed', activeCat === 'all' ? 'true' : 'false');
    allBtn.addEventListener('click', function () {
      activeCat = 'all';
      renderDebateFilters();
      renderDebate();
    });
    wrap.appendChild(allBtn);

    debateCategories().forEach(function (cat) {
      var btn = make('button', 'chip', cat.label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', activeCat === cat.key ? 'true' : 'false');
      btn.addEventListener('click', function () {
        activeCat = cat.key;
        renderDebateFilters();
        renderDebate();
      });
      wrap.appendChild(btn);
    });
  }

  function topicHaystack(topic) {
    var cat = t('debate.cats.' + topic.cat);
    return [
      topic.title,
      topic.pro && topic.pro.claim,
      topic.pro && topic.pro.evidence,
      topic.con && topic.con.claim,
      topic.con && topic.con.boundary,
      topic.verdict && topic.verdict.when,
      topic.verdict && topic.verdict.fails,
      cat
    ].join(' ').toLowerCase();
  }

  function voteBucket(id) {
    var raw = votes[id];
    var bucket = { pro: 0, con: 0, cond: 0 };
    if (isObject(raw)) {
      ['pro', 'con', 'cond'].forEach(function (key) {
        var n = Math.floor(Number(raw[key]));
        bucket[key] = Number.isFinite(n) && n > 0 ? n : 0;
      });
    }
    return bucket;
  }

  function choiceLabel(choice) {
    if (choice === 'pro') return t('debate.votePro');
    if (choice === 'con') return t('debate.voteCon');
    return t('debate.voteCond');
  }

  function updateVoteUI(card, id) {
    var bucket = voteBucket(id);
    var total = bucket.pro + bucket.con + bucket.cond;
    var segs = {
      pro: card.querySelector('.vote__seg--pro'),
      con: card.querySelector('.vote__seg--con'),
      cond: card.querySelector('.vote__seg--cond')
    };
    ['pro', 'con', 'cond'].forEach(function (key) {
      if (!segs[key]) return;
      segs[key].style.width = total ? ((bucket[key] / total) * 100).toFixed(1) + '%' : '0%';
    });

    var buttons = card.querySelectorAll('.vote-btn');
    for (var i = 0; i < buttons.length; i += 1) {
      var choice = buttons[i].getAttribute('data-choice');
      var countEl = buttons[i].querySelector('.vote-btn__count');
      if (countEl) countEl.textContent = String(bucket[choice] || 0);
      buttons[i].setAttribute('aria-pressed', myVote[id] === choice ? 'true' : 'false');
    }

    var meta = card.querySelector('.vote__meta');
    if (meta) {
      var text = total ? t('debate.votes').replace('{n}', String(total)) : t('debate.noVotes');
      if (myVote[id]) {
        text += ' · ' + t('debate.yourVote').replace('{v}', choiceLabel(myVote[id]));
      }
      meta.textContent = text;
    }
  }

  function castVote(id, choice, card, seal) {
    var bucket = voteBucket(id);
    var previous = myVote[id];

    if (previous && bucket[previous] > 0) bucket[previous] -= 1;

    if (previous === choice) {
      delete myVote[id];
    } else {
      bucket[choice] += 1;
      myVote[id] = choice;
    }

    votes[id] = bucket;
    save(LS.votes, votes);
    save(LS.myVote, myVote);
    updateVoteUI(card, id);
    refreshCardSeal(card, seal, id, true);
  }

  /* 投出立场或存下批注，就在这张议题卡角落落一枚朱文「立言」 */
  function refreshCardSeal(card, seal, id, animate) {
    var note = typeof notes[id] === 'string' ? notes[id].trim() : '';
    var sealed = Boolean(myVote[id]) || note !== '';
    card.setAttribute('data-sealed', sealed ? 'true' : 'false');
    if (!seal) return;
    if (!sealed) {
      seal.hidden = true;
      seal.classList.remove('is-stamped');
      return;
    }
    if (animate) stampSeal(seal);
    else seal.hidden = false;
  }

  function saveNote(id, textarea, status, card, seal) {
    var value = textarea.value.trim();
    if (value) notes[id] = value;
    else delete notes[id];
    save(LS.notes, notes);
    if (status) status.textContent = t('debate.saved');
    toast(t('debate.noteSaved'));
    if (card) refreshCardSeal(card, seal, id, true);
  }

  function buildTopicCard(topic, id, index) {
    var card = make('article', 'debate-card');

    var head = make('div', 'debate-card__head');
    head.appendChild(make('div', 'debate-card__num', pad2(index + 1)));
    var headText = make('div', 'debate-card__head-text');
    headText.appendChild(make('span', 'tag', t('debate.cats.' + topic.cat)));
    headText.appendChild(make('h3', '', topic.title));
    head.appendChild(headText);
    card.appendChild(head);

    var seal = make('span', 'seal-mark seal-mark--zhuwen debate-card__seal');
    seal.setAttribute('aria-hidden', 'true');
    seal.hidden = true;
    seal.appendChild(make('span', 'seal-mark__txt', sealText('liyan')));
    card.appendChild(seal);

    var versus = make('div', 'versus');

    var pro = make('div', 'side side--pro');
    pro.appendChild(make('span', 'side__label', t('debate.proTag')));
    pro.appendChild(make('p', 'side__claim', topic.pro.claim));
    pro.appendChild(make('p', 'side__meta', t('debate.evidence')));
    pro.appendChild(make('p', 'side__body', topic.pro.evidence));
    versus.appendChild(pro);

    var con = make('div', 'side side--con');
    con.appendChild(make('span', 'side__label', t('debate.conTag')));
    con.appendChild(make('p', 'side__claim', topic.con.claim));
    con.appendChild(make('p', 'side__meta', t('debate.boundary')));
    con.appendChild(make('p', 'side__body', topic.con.boundary));
    versus.appendChild(con);

    var vs = make('span', 'vs', 'VS');
    vs.setAttribute('aria-hidden', 'true');
    versus.appendChild(vs);
    card.appendChild(versus);

    var verdict = make('div', 'verdict');
    verdict.appendChild(make('span', 'verdict__label', t('debate.verdict')));
    var whenP = make('p');
    whenP.appendChild(make('strong', '', t('debate.when')));
    whenP.appendChild(document.createTextNode(topic.verdict.when));
    verdict.appendChild(whenP);
    var failsP = make('p');
    failsP.appendChild(make('strong', '', t('debate.fails')));
    failsP.appendChild(document.createTextNode(topic.verdict.fails));
    verdict.appendChild(failsP);
    card.appendChild(verdict);

    var vote = make('div', 'vote');
    var bar = make('div', 'vote__bar');
    bar.appendChild(make('span', 'vote__seg vote__seg--pro'));
    bar.appendChild(make('span', 'vote__seg vote__seg--con'));
    bar.appendChild(make('span', 'vote__seg vote__seg--cond'));
    vote.appendChild(bar);

    var controls = make('div', 'vote__controls');
    [['pro', 'votePro'], ['con', 'voteCon'], ['cond', 'voteCond']].forEach(function (pair) {
      var btn = make('button', 'vote-btn', t('debate.' + pair[1]));
      btn.type = 'button';
      btn.setAttribute('data-choice', pair[0]);
      btn.setAttribute('aria-pressed', 'false');
      var count = make('span', 'vote-btn__count', '0');
      btn.appendChild(count);
      btn.addEventListener('click', function () {
        castVote(id, pair[0], card, seal);
      });
      controls.appendChild(btn);
    });
    vote.appendChild(controls);
    vote.appendChild(make('p', 'vote__meta', t('debate.noVotes')));
    card.appendChild(vote);

    var note = make('div', 'note');
    var noteId = 'note-' + id;
    var label = make('label', '', t('debate.noteLabel'));
    label.setAttribute('for', noteId);
    note.appendChild(label);

    var area = make('textarea', 'field field--area');
    area.id = noteId;
    area.rows = 3;
    area.maxLength = 280;
    area.setAttribute('placeholder', t('debate.notePh'));
    if (Object.prototype.hasOwnProperty.call(drafts, id)) {
      area.value = drafts[id];
    } else {
      area.value = typeof notes[id] === 'string' ? notes[id] : '';
    }
    note.appendChild(area);

    var actions = make('div', 'note__actions');
    var status = make('span', 'note__status', '');
    var saveBtn = make('button', 'btn btn--dark btn--sm', t('debate.save'));
    saveBtn.type = 'button';
    saveBtn.addEventListener('click', function () {
      saveNote(id, area, status, card, seal);
    });
    area.addEventListener('input', function () {
      drafts[id] = area.value;
      status.textContent = '';
    });
    actions.appendChild(saveBtn);
    actions.appendChild(status);
    note.appendChild(actions);
    card.appendChild(note);

    updateVoteUI(card, id);
    refreshCardSeal(card, seal, id, false);
    return card;
  }

  function renderDebate() {
    var topics = t('debate.topics');
    var grid = byId('debateGrid');
    var empty = byId('debateEmpty');
    if (!Array.isArray(topics) || !grid) return;

    query = byId('debateSearch') ? byId('debateSearch').value.trim().toLowerCase() : '';

    var visible = [];
    topics.forEach(function (topic, index) {
      var id = 't' + (index + 1);
      if (activeCat !== 'all' && topic.cat !== activeCat) return;
      if (query && topicHaystack(topic).indexOf(query) === -1) return;
      visible.push({ topic: topic, id: id, index: index });
    });

    setText('debateCount', t('debate.count')
      .replace('{n}', String(visible.length))
      .replace('{total}', String(topics.length)));

    clear(grid);
    visible.forEach(function (item) {
      grid.appendChild(buildTopicCard(item.topic, item.id, item.index));
    });

    if (empty) empty.hidden = visible.length !== 0;
  }

  function exportNotes() {
    var ids = Object.keys(notes).filter(function (id) {
      return typeof notes[id] === 'string' && notes[id].trim();
    }).sort(function (a, b) {
      return Number(a.slice(1)) - Number(b.slice(1));
    });

    if (!ids.length) {
      toast(t('debate.noteEmpty'));
      return;
    }

    var topics = t('debate.topics');
    var lines = [];
    lines.push(lang === 'zh' ? '# 观澜集 · 观点碰撞台笔记' : '# Guanlan Pop Lab · Debate Notes');
    lines.push('');
    lines.push('> ' + (lang === 'zh' ? '导出日期：' : 'Exported: ') + fmtDate(new Date()));
    lines.push('');

    ids.forEach(function (id) {
      var idx = Number(String(id).slice(1)) - 1;
      var topic = topics[idx];
      if (!topic) return;
      lines.push('## ' + (lang === 'zh' ? '议题 ' : 'Issue ') + (idx + 1) + ' · ' + topic.title);
      lines.push('');
      lines.push('- ' + (lang === 'zh' ? '分类：' : 'Category: ') + t('debate.cats.' + topic.cat));
      if (myVote[id]) {
        lines.push('- ' + (lang === 'zh' ? '我的立场：' : 'My stance: ') + choiceLabel(myVote[id]));
      }
      lines.push('');
      lines.push(notes[id].trim());
      lines.push('');
    });

    lines.push('---');
    lines.push('guanlanji.cn · 观澜集 Guanlan Pop Lab');
    downloadBlob(
      new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }),
      'guanlanji-debate-notes-' + todayKey() + '.md'
    );
    toast(t('debate.exported'));
  }

  /* ---------- focus capsule ---------- */
  function buildTimerDigits() {
    var wrap = byId('timerDigits');
    if (!wrap) return;
    clear(wrap);
    digitEls = [];
    for (var i = 0; i < 4; i += 1) {
      if (i === 2) {
        wrap.appendChild(make('span', 'flip__colon', ':'));
      }
      var cell = make('span', 'flip__cell', '0');
      wrap.appendChild(cell);
      digitEls.push(cell);
    }
  }

  function timerStatusText() {
    if (timer.phase === 'running') return t('capsule.running');
    if (timer.phase === 'paused') return t('capsule.paused');
    if (timer.phase === 'done') return t('capsule.done');
    return t('capsule.ready');
  }

  function renderTimer() {
    var total = Math.max(0, timer.remaining);
    var minutes = Math.floor(total / 60);
    var seconds = total % 60;
    var text = pad2(minutes) + pad2(seconds);

    digitEls.forEach(function (cell, index) {
      if (cell.textContent !== text.charAt(index)) cell.textContent = text.charAt(index);
    });

    var digits = byId('timerDigits');
    if (digits) digits.setAttribute('aria-label', t('capsule.timerAria') + ' ' + minutes + ':' + pad2(seconds));

    var bar = byId('timerBar');
    if (bar) {
      var pct = timer.duration > 0 ? ((timer.duration - timer.remaining) / timer.duration) * 100 : 0;
      bar.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + '%';
    }

    setText('timerNote', timerStatusText());

    var start = byId('capsuleStart');
    var pause = byId('capsulePause');
    var reset = byId('capsuleReset');
    if (start) {
      start.hidden = timer.phase === 'running';
      start.textContent = timer.phase === 'paused' ? t('capsule.resume') : t('capsule.start');
    }
    if (pause) pause.hidden = timer.phase !== 'running';
    if (reset) reset.hidden = false;

    var chips = document.querySelectorAll('#capsuleDurations .chip--dur');
    for (var i = 0; i < chips.length; i += 1) {
      var min = Number(chips[i].getAttribute('data-min'));
      chips[i].setAttribute('aria-pressed', min === timer.minutes ? 'true' : 'false');
      chips[i].disabled = timer.phase === 'running';
    }
  }

  function startTimer() {
    var taskInput = byId('capsuleTask');
    var task = taskInput ? taskInput.value.trim() : '';
    if (!task) {
      toast(t('capsule.required'));
      if (taskInput) taskInput.focus();
      return;
    }

    timer.task = task;
    if (timer.phase === 'done' || timer.remaining <= 0) {
      timer.remaining = timer.duration;
    }
    timer.phase = 'running';
    timer.running = true;
    timer.endAt = Date.now() + timer.remaining * 1000;

    clearInterval(timer.tickId);
    timer.tickId = setInterval(tickTimer, 200);
    renderTimer();
  }

  function pauseTimer() {
    if (timer.phase !== 'running') return;
    timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    clearInterval(timer.tickId);
    timer.tickId = null;
    timer.running = false;
    timer.phase = 'paused';
    renderTimer();
  }

  function resetTimer() {
    clearInterval(timer.tickId);
    timer.tickId = null;
    timer.running = false;
    timer.phase = 'ready';
    timer.remaining = timer.duration;
    renderTimer();
  }

  function tickTimer() {
    if (!timer.running) return;
    timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    renderTimer();
    if (timer.remaining <= 0) completeTimer();
  }

  function completeTimer() {
    clearInterval(timer.tickId);
    timer.tickId = null;
    timer.running = false;
    timer.phase = 'done';
    timer.remaining = 0;

    var entry = {
      date: todayKey(),
      task: timer.task,
      minutes: timer.minutes,
      time: nowTime(),
      ts: Date.now()
    };
    doneEntries = load(LS.done, []);
    if (!Array.isArray(doneEntries)) doneEntries = [];
    doneEntries.unshift(entry);
    doneEntries = doneEntries.slice(0, 120);
    save(LS.done, doneEntries);

    sealCount += 1;
    save(LS.sealCount, sealCount);

    renderTimer();
    renderDone();
    stampSeal(byId('doneSeal'));
    blip('done');

    var modal = byId('stickerModal');
    setText('stickerTask', timer.task);
    setText('stickerMinutes', t('capsule.minutes').replace('{n}', String(timer.minutes)));
    if (modal) {
      if (typeof modal.showModal === 'function') {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute('open', '');
      }
    }
  }

  function closeSticker() {
    var modal = byId('stickerModal');
    if (!modal) return;
    if (typeof modal.close === 'function' && modal.open) modal.close();
    else modal.removeAttribute('open');
  }

  /* ---------- guide & feedback dialog ---------- */
  function openGuide() {
    var modal = byId('guideModal');
    if (!modal) return;
    setText('copyMailStatus', '');
    if (typeof modal.showModal === 'function') {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
  }

  function closeGuide() {
    var modal = byId('guideModal');
    if (!modal) return;
    if (typeof modal.close === 'function' && modal.open) modal.close();
    else modal.removeAttribute('open');
  }

  /* a modal dialog sits in the top layer, so the global toast would be hidden behind it */
  function copyMail() {
    copyText(CONTACT_MAIL).then(function (ok) {
      setText('copyMailStatus', ok ? t('guide.mailCopied') : t('guide.mailFail'));
    });
  }

  function renderDone() {
    var list = byId('doneList');
    if (!list) return;
    clear(list);

    var today = todayKey();
    var todays = doneEntries.filter(function (entry) {
      return entry && entry.date === today;
    });

    /* 累计盖章数：每一颗完成的胶囊都在记录区留下一枚「定心」 */
    var stampRow = byId('doneStamp');
    if (stampRow) stampRow.hidden = sealCount <= 0;
    if (sealCount > 0) {
      setText('stampCount', t('capsule.stampCount').replace('{n}', String(sealCount)));
    }

    var empty = byId('doneEmpty');
    if (empty) empty.hidden = todays.length !== 0;

    var stat = byId('doneStat');
    if (stat) {
      if (!todays.length) {
        stat.textContent = '';
      } else {
        var sum = todays.reduce(function (acc, entry) {
          return acc + (Number(entry.minutes) || 0);
        }, 0);
        stat.textContent = t('capsule.stat')
          .replace('{n}', String(todays.length))
          .replace('{m}', String(sum));
      }
    }

    todays.forEach(function (entry) {
      var li = make('li', 'done-item');
      var stamp = make('div', 'done-item__stamp');
      stamp.textContent = entry.minutes + (lang === 'zh' ? '分' : 'm');
      li.appendChild(stamp);
      li.appendChild(make('span', 'done-item__task', entry.task));
      li.appendChild(make('span', 'done-item__time', entry.time || ''));
      list.appendChild(li);
    });
  }

  function copyCheckin() {
    var today = todayKey();
    var todays = doneEntries.filter(function (entry) {
      return entry && entry.date === today;
    });
    if (!todays.length) {
      toast(t('capsule.nothing'));
      return;
    }

    var lines = [];
    lines.push(lang === 'zh' ? '# 观澜集 · 今日专注打卡' : '# Guanlan Pop Lab · Focus check-in');
    lines.push('');
    lines.push((lang === 'zh' ? '日期：' : 'Date: ') + fmtDate(new Date()));
    lines.push('');
    todays.slice().reverse().forEach(function (entry, index) {
      lines.push((index + 1) + '. [' + entry.minutes + (lang === 'zh' ? ' 分钟' : ' min') + '] ' + entry.task + ' (' + (entry.time || '') + ')');
    });
    lines.push('');
    lines.push('guanlanji.cn · 观水有术，必观其澜');

    copyText(lines.join('\n')).then(function (ok) {
      toast(ok ? t('capsule.copied') : t('capsule.nothing'));
    });
  }

  /* ---------- zine forge ---------- */
  function forgeValues() {
    return {
      concept: byId('forgeConcept') ? byId('forgeConcept').value.trim() : '',
      intuition: byId('forgeIntuition') ? byId('forgeIntuition').value.trim() : '',
      example: byId('forgeExample') ? byId('forgeExample').value.trim() : '',
      counter: byId('forgeCounter') ? byId('forgeCounter').value.trim() : ''
    };
  }

  function renderForge() {
    var card = byId('forgeCard');
    if (!card) return;

    card.className = 'zine tpl-' + forgeTpl;

    var values = forgeValues();
    var dense = values.concept.length > 24
      || values.intuition.length > 90
      || values.example.length > 90
      || values.counter.length > 90;
    if (dense) card.classList.add('is-dense');

    setText('forgePreviewConcept', values.concept || t('forge.cardEmptyConcept'));
    setText('forgePreviewIntuition', values.intuition || t('forge.cardEmpty'));
    setText('forgePreviewExample', values.example || t('forge.cardEmpty'));
    setText('forgePreviewCounter', values.counter || t('forge.cardEmpty'));
    setText('forgeIndex', t('forge.index'));
    setText('forgeDate', fmtDate(new Date()));

    var buttons = document.querySelectorAll('#forgeTemplates .tpl-btn');
    for (var i = 0; i < buttons.length; i += 1) {
      var active = buttons[i].getAttribute('data-tpl') === forgeTpl;
      buttons[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    /* 落款闲章：预览卡与 Canvas 导出共用同一个选择 */
    var stamped = STAMPED_SEALS.indexOf(forgeSeal) !== -1;
    var sealNode = byId('forgeSeal');
    if (sealNode) {
      sealNode.hidden = !stamped;
      var sealTxt = sealNode.querySelector('.seal-mark__txt');
      if (sealTxt) sealTxt.textContent = stamped ? sealText(forgeSeal) : '';
    }

    var sealButtons = document.querySelectorAll('#forgeSeals .seal-chip');
    for (var s = 0; s < sealButtons.length; s += 1) {
      var sealActive = sealButtons[s].getAttribute('data-seal') === forgeSeal;
      sealButtons[s].setAttribute('aria-pressed', sealActive ? 'true' : 'false');
    }
  }

  function exportZine() {
    var values = forgeValues();
    if (!values.concept) {
      toast(t('forge.missing'));
      var input = byId('forgeConcept');
      if (input) input.focus();
      return;
    }
    if (!window.PopPoster) return;
    var canvas = window.PopPoster.zineCard({
      lang: lang,
      tpl: forgeTpl,
      seal: forgeSeal,
      concept: values.concept,
      intuition: values.intuition,
      example: values.example,
      counter: values.counter
    });
    window.PopPoster.download(canvas, 'guanlanji-zine-' + forgeTpl + '-' + lang + '-' + todayKey() + '.png');
  }

  function copyZineMarkdown() {
    var values = forgeValues();
    if (!values.concept) {
      toast(t('forge.missing'));
      return;
    }
    var lines = [];
    lines.push('# ' + values.concept);
    lines.push('');
    lines.push('> ' + t('forge.cardKicker') + ' · guanlanji.cn');
    lines.push('');
    lines.push('## ' + t('forge.cardIntuition'));
    lines.push(values.intuition || '—');
    lines.push('');
    lines.push('## ' + t('forge.cardExample'));
    lines.push(values.example || '—');
    lines.push('');
    lines.push('## ' + t('forge.cardCounter'));
    lines.push(values.counter || '—');
    lines.push('');
    lines.push('---');
    lines.push('guanlanji.cn · ' + t('footer.tagline'));

    copyText(lines.join('\n')).then(function (ok) {
      toast(ok ? t('forge.copied') : t('forge.missing'));
    });
  }

  /* ---------- backup / restore: one JSON file, strictly validated before it touches localStorage ---------- */
  var BACKUP_APP = 'guanlanji-pop';
  var BACKUP_VERSION = 1;
  var BACKUP_MAX_BYTES = 512 * 1024;
  var CHOICES = ['pro', 'con', 'cond'];
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var TIME_RE = /^\d{2}:\d{2}$/;

  function topicIds() {
    var topics = t('debate.topics');
    var count = Array.isArray(topics) ? topics.length : 0;
    var ids = [];
    for (var i = 1; i <= count; i += 1) ids.push('t' + i);
    return ids;
  }

  function backupStamp() {
    var d = new Date();
    return String(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate())
      + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  function validateBackup(raw) {
    if (!isObject(raw)) return null;
    if (raw.app !== BACKUP_APP || raw.version !== BACKUP_VERSION) return null;
    if (raw.theme !== 'sun' && raw.theme !== 'night') return null;
    if (raw.lang !== 'zh' && raw.lang !== 'en') return null;

    var data = raw.data;
    if (!isObject(data)) return null;
    if (!isObject(data.votes) || !isObject(data.myVote) || !isObject(data.notes)) return null;
    if (!Array.isArray(data.done) || !Array.isArray(data.quizHistory)) return null;
    if (data.quiz !== null && !isObject(data.quiz)) return null;

    var ids = topicIds();
    var votes = {};
    var myVote = {};
    var notes = {};
    var i;
    var key;

    var voteKeys = Object.keys(data.votes);
    for (i = 0; i < voteKeys.length; i += 1) {
      key = voteKeys[i];
      if (ids.indexOf(key) === -1) return null;
      var bucket = data.votes[key];
      if (!isObject(bucket)) return null;
      var cleanBucket = {};
      for (var c = 0; c < CHOICES.length; c += 1) {
        var n = bucket[CHOICES[c]];
        if (typeof n !== 'number' || !Number.isFinite(n)) return null;
        if (n < 0 || n > 99999 || Math.floor(n) !== n) return null;
        cleanBucket[CHOICES[c]] = n;
      }
      votes[key] = cleanBucket;
    }

    var myKeys = Object.keys(data.myVote);
    for (i = 0; i < myKeys.length; i += 1) {
      key = myKeys[i];
      if (ids.indexOf(key) === -1) return null;
      if (CHOICES.indexOf(data.myVote[key]) === -1) return null;
      myVote[key] = data.myVote[key];
    }

    var noteKeys = Object.keys(data.notes);
    for (i = 0; i < noteKeys.length; i += 1) {
      key = noteKeys[i];
      if (ids.indexOf(key) === -1) return null;
      if (typeof data.notes[key] !== 'string') return null;
      var text = data.notes[key].trim();
      if (!text || text.length > 280) return null;
      notes[key] = text;
    }

    var history = [];
    for (i = 0; i < data.quizHistory.length; i += 1) {
      var item = cleanResult(data.quizHistory[i]);
      if (!item) return null;
      history.push(item);
    }
    if (history.length > 20) return null;

    var quiz = null;
    if (data.quiz !== null) {
      quiz = cleanResult(data.quiz);
      if (!quiz) return null;
    }

    var done = [];
    for (i = 0; i < data.done.length; i += 1) {
      var entry = data.done[i];
      if (!isObject(entry)) return null;
      if (typeof entry.date !== 'string' || !DATE_RE.test(entry.date)) return null;
      if (typeof entry.task !== 'string') return null;
      var task = entry.task.trim();
      if (!task || task.length > 120) return null;
      if (typeof entry.minutes !== 'number' || !Number.isFinite(entry.minutes)) return null;
      var minutes = Math.floor(entry.minutes);
      if (minutes < 1 || minutes > 180) return null;
      var time = typeof entry.time === 'string' && TIME_RE.test(entry.time) ? entry.time : '';
      var ts = typeof entry.ts === 'number' && Number.isFinite(entry.ts) ? entry.ts : 0;
      done.push({ date: entry.date, task: task, minutes: minutes, time: time, ts: ts });
    }
    if (done.length > 120) return null;

    var count = 0;
    if (data.sealCount !== undefined && data.sealCount !== null) {
      if (typeof data.sealCount !== 'number' || !Number.isFinite(data.sealCount)) return null;
      if (data.sealCount < 0 || data.sealCount > 99999) return null;
      if (Math.floor(data.sealCount) !== data.sealCount) return null;
      count = data.sealCount;
    }

    return {
      theme: raw.theme,
      lang: raw.lang,
      votes: votes,
      myVote: myVote,
      notes: notes,
      quiz: quiz,
      quizHistory: history,
      done: done,
      sealCount: count
    };
  }

  function setBackupStatus(message) {
    setText('backupStatus', message);
  }

  function exportBackup() {
    var payload = {
      app: BACKUP_APP,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      lang: lang,
      theme: root.getAttribute('data-theme') === 'night' ? 'night' : 'sun',
      data: {
        votes: votes,
        myVote: myVote,
        notes: notes,
        quiz: quiz.result ? cleanResult(quiz.result) : null,
        quizHistory: quizHistory,
        done: doneEntries,
        sealCount: sealCount
      }
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      'guanlanji-backup-' + backupStamp() + '.json'
    );
    setBackupStatus(t('backup.exported'));
    toast(t('backup.exported'));
  }

  function applyBackup(clean) {
    save(LS.votes, clean.votes);
    save(LS.myVote, clean.myVote);
    save(LS.notes, clean.notes);
    save(LS.quizHistory, clean.quizHistory);
    save(LS.done, clean.done);
    save(LS.sealCount, clean.sealCount);
    if (clean.quiz) {
      save(LS.quiz, clean.quiz);
    } else {
      try { localStorage.removeItem(LS.quiz); } catch (err) { /* storage unavailable */ }
    }
    setRaw(LS.theme, clean.theme);
    setRaw(LS.lang, clean.lang);
    reloadState();
  }

  function importBackupFile(file) {
    if (!file) {
      setBackupStatus(t('backup.invalid'));
      toast(t('backup.invalid'));
      return;
    }
    if (file.size > BACKUP_MAX_BYTES) {
      setBackupStatus(t('backup.tooBig'));
      toast(t('backup.tooBig'));
      return;
    }

    var reader = new FileReader();
    reader.onerror = function () {
      setBackupStatus(t('backup.invalid'));
      toast(t('backup.invalid'));
    };
    reader.onload = function () {
      var parsed = null;
      try {
        parsed = JSON.parse(String(reader.result || ''));
      } catch (err) {
        parsed = null;
      }
      var clean = parsed ? validateBackup(parsed) : null;
      if (!clean) {
        setBackupStatus(t('backup.invalid'));
        toast(t('backup.invalid'));
        return;
      }
      applyBackup(clean);
      setBackupStatus(t('backup.restored'));
      toast(t('backup.restored'));
    };
    reader.readAsText(file, 'utf-8');
  }

  /* ---------- offline shell ---------- */
  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var proto = String(location.protocol || '');
    var host = String(location.hostname || '');
    if (proto !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is optional */ });
    });
  }

  /* ---------- quiz keyboard shortcuts ---------- */
  function isTyping(node) {
    if (!node || !node.tagName) return false;
    var tag = node.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable === true;
  }

  function initQuizKeys() {
    document.addEventListener('keydown', function (event) {
      var key = event.key;
      if (typeof key !== 'string') return;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target)) return;
      if (document.querySelector('dialog[open]')) return;

      var stage = byId('quizStage');
      if (!stage || stage.hidden || quiz.result) return;

      var questions = t('calibration.questions');
      if (!Array.isArray(questions) || !questions.length) return;

      if (key.length === 1 && key >= '1' && key <= '4') {
        var index = Number(key) - 1;
        var question = questions[quiz.idx];
        if (!question || !Array.isArray(question.options) || index >= question.options.length) return;
        event.preventDefault();
        chooseAnswer(index);
        return;
      }

      if (key === 'ArrowLeft' && quiz.idx > 0) {
        event.preventDefault();
        quiz.idx -= 1;
        renderQuiz();
      }
    });
  }

  /* ---------- nav spy ---------- */
  function initNavSpy() {
    if (!('IntersectionObserver' in window)) return;
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
    var sections = links.map(function (link) {
      return document.querySelector(link.getAttribute('href'));
    }).filter(Boolean);
    if (!sections.length) return;

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (link) {
          if (link.getAttribute('href') === '#' + entry.target.id) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-25% 0px -65% 0px' });

    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ---------- init ---------- */
  function loadState() {
    var savedResult = load(LS.quiz, null);
    quiz.result = validResult(savedResult) ? savedResult : null;

    var quizAnswers = quiz.result && Array.isArray(quiz.result.answers) ? quiz.result.answers : null;
    quiz.answers = quizAnswers && quizAnswers.length === 6 ? quizAnswers.slice() : new Array(6).fill(null);
    quiz.idx = 0;

    var savedStatus = load(LS.status, 0);
    statusIndex = Number.isFinite(Number(savedStatus)) ? Math.floor(Number(savedStatus)) : 0;

    votes = load(LS.votes, {});
    if (!isObject(votes)) votes = {};
    myVote = load(LS.myVote, {});
    if (!isObject(myVote)) myVote = {};
    notes = load(LS.notes, {});
    if (!isObject(notes)) notes = {};
    drafts = {};
    doneEntries = load(LS.done, []);
    if (!Array.isArray(doneEntries)) doneEntries = [];

    quizHistory = load(LS.quizHistory, []);
    if (!Array.isArray(quizHistory)) quizHistory = [];
    quizHistory = quizHistory.map(cleanResult).filter(Boolean).slice(0, 20);

    var storedTpl = load(LS.forgeTpl, 'cobalt');
    forgeTpl = ['cobalt', 'lemon', 'coral', 'mint'].indexOf(storedTpl) !== -1 ? storedTpl : 'cobalt';

    var storedSeal = load(LS.forgeSeal, 'guanlan');
    forgeSeal = SEALS.indexOf(storedSeal) !== -1 ? storedSeal : 'guanlan';

    var storedCount = load(LS.sealCount, 0);
    sealCount = typeof storedCount === 'number' && Number.isFinite(storedCount) && storedCount > 0
      ? Math.min(99999, Math.floor(storedCount))
      : 0;

    sound.on = getRaw(LS.sound) === 'on';
  }

  function renderAll() {
    applyStatic();
    renderTicker();
    renderStatus();
    renderQuiz();
    renderShared();
    renderDebateFilters();
    renderDebate();
    renderTimer();
    renderDone();
    renderForge();
  }

  function reloadState() {
    lang = getRaw(LS.lang) === 'en' ? 'en' : 'zh';
    root.setAttribute('data-theme', getRaw(LS.theme) === 'night' ? 'night' : 'sun');
    loadState();
    shared = parseShareHash();
    renderAll();
  }

  function init() {
    loadState();
    shared = parseShareHash();

    renderAll();
    buildTimerDigits();
    renderTimer();
    initQuizKeys();
    initNavSpy();
    initServiceWorker();

    window.addEventListener('hashchange', function () {
      shared = parseShareHash();
      renderShared();
    });

    if (shared) {
      var calibration = byId('calibration');
      if (calibration && typeof calibration.scrollIntoView === 'function') {
        setTimeout(function () {
          calibration.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'start'
          });
        }, 120);
      }
    }

    document.addEventListener('click', function (event) {
      var target = event.target && event.target.closest
        ? event.target.closest('button, a[href], .opt, .chip, .sticker, .pop-badge')
        : null;
      if (!target) return;
      var kind = target.getAttribute('data-sfx');
      if (kind === 'none') return;
      blip(kind || 'click');
    });

    /* header controls */
    var zhBtn = byId('langZh');
    var enBtn = byId('langEn');
    if (zhBtn) zhBtn.addEventListener('click', function () { setLang('zh'); });
    if (enBtn) enBtn.addEventListener('click', function () { setLang('en'); });

    var themeBtn = byId('themeToggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'night' ? 'sun' : 'night';
        root.setAttribute('data-theme', next);
        setRaw(LS.theme, next);
        applyTheme();
        flashTheme();
      });
    }

    var soundBtn = byId('soundToggle');
    if (soundBtn) {
      soundBtn.addEventListener('click', function () {
        setSound(!sound.on);
        replay(soundBtn, 'is-popping');
      });
    }

    var burstBadge = byId('badgeBurst');
    if (burstBadge) {
      burstBadge.addEventListener('click', function () {
        popBadge(burstBadge, 'burst');
        cycleBurstWord();
      });
    }

    var issueBadge = byId('badgeIssue');
    if (issueBadge) {
      issueBadge.addEventListener('click', function () {
        popBadge(issueBadge, 'issue');
      });
    }

    var stickers = document.querySelectorAll('.hero__stickers .sticker');
    for (var s = 0; s < stickers.length; s += 1) {
      stickers[s].addEventListener('click', function (event) {
        replay(event.currentTarget, 'is-popping');
      });
    }

    document.addEventListener('animationend', function (event) {
      var node = event.target;
      if (node && node.classList && node.classList.contains('is-popping')) {
        node.classList.remove('is-popping');
      }
    });

    var statusBtn = byId('statusBtn');
    if (statusBtn) statusBtn.addEventListener('click', cycleStatus);

    /* quiz */
    var back = byId('quizBackBtn');
    if (back) {
      back.addEventListener('click', function () {
        if (quiz.idx > 0) {
          quiz.idx -= 1;
          renderQuiz();
        }
      });
    }
    var retake = byId('retakeBtn');
    if (retake) retake.addEventListener('click', retakeQuiz);
    var posterBtn = byId('exportPosterBtn');
    if (posterBtn) posterBtn.addEventListener('click', exportPoster);
    var shareBtn = byId('shareLinkBtn');
    if (shareBtn) shareBtn.addEventListener('click', copyShareLink);
    var sharedTake = byId('sharedTakeBtn');
    if (sharedTake) sharedTake.addEventListener('click', takeOwnQuiz);

    /* debate */
    var search = byId('debateSearch');
    if (search) {
      search.addEventListener('input', function () {
        query = search.value.trim().toLowerCase();
        renderDebate();
      });
    }
    var exportBtn = byId('exportNotesBtn');
    if (exportBtn) exportBtn.addEventListener('click', exportNotes);

    /* capsule */
    var form = byId('capsuleForm');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        startTimer();
      });
    }
    var pause = byId('capsulePause');
    if (pause) pause.addEventListener('click', pauseTimer);
    var reset = byId('capsuleReset');
    if (reset) reset.addEventListener('click', resetTimer);

    var durationWrap = byId('capsuleDurations');
    if (durationWrap) {
      durationWrap.addEventListener('click', function (event) {
        var target = event.target.closest('.chip--dur');
        if (!target || timer.phase === 'running') return;
        var minutes = Number(target.getAttribute('data-min'));
        if (![5, 15, 25].includes(minutes)) return;
        clearInterval(timer.tickId);
        timer.tickId = null;
        timer.running = false;
        timer.minutes = minutes;
        timer.duration = minutes * 60;
        timer.remaining = timer.duration;
        timer.phase = 'ready';
        renderTimer();
      });
    }

    var copyBtn = byId('copyCheckinBtn');
    if (copyBtn) copyBtn.addEventListener('click', copyCheckin);

    var stickerClose = byId('stickerClose');
    if (stickerClose) stickerClose.addEventListener('click', closeSticker);
    var modal = byId('stickerModal');
    if (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal) closeSticker();
      });
    }

    /* guide & feedback */
    var guideBtn = byId('guideBtn');
    if (guideBtn) guideBtn.addEventListener('click', openGuide);
    var footGuideBtn = byId('footGuideBtn');
    if (footGuideBtn) footGuideBtn.addEventListener('click', openGuide);
    var guideClose = byId('guideClose');
    if (guideClose) guideClose.addEventListener('click', closeGuide);
    var guideModal = byId('guideModal');
    if (guideModal) {
      guideModal.addEventListener('click', function (event) {
        if (event.target === guideModal) closeGuide();
      });
    }
    var copyMailBtn = byId('copyMailBtn');
    if (copyMailBtn) copyMailBtn.addEventListener('click', copyMail);

    /* native <dialog> closes itself on Esc; the fallback needs a key handler */
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var guide = byId('guideModal');
      if (!guide || typeof guide.showModal === 'function') return;
      if (guide.hasAttribute('open')) closeGuide();
    });

    /* forge */
    ['forgeConcept', 'forgeIntuition', 'forgeExample', 'forgeCounter'].forEach(function (id) {
      var input = byId(id);
      if (input) {
        input.addEventListener('input', renderForge);
      }
    });

    var templateWrap = byId('forgeTemplates');
    if (templateWrap) {
      templateWrap.addEventListener('click', function (event) {
        var target = event.target.closest('.tpl-btn');
        if (!target) return;
        var tpl = target.getAttribute('data-tpl');
        if (['cobalt', 'lemon', 'coral', 'mint'].indexOf(tpl) === -1) return;
        forgeTpl = tpl;
        save(LS.forgeTpl, forgeTpl);
        renderForge();
      });
    }

    var sealWrap = byId('forgeSeals');
    if (sealWrap) {
      sealWrap.addEventListener('click', function (event) {
        var target = event.target.closest('.seal-chip');
        if (!target) return;
        var key = target.getAttribute('data-seal');
        if (SEALS.indexOf(key) === -1) return;
        forgeSeal = key;
        save(LS.forgeSeal, forgeSeal);
        renderForge();
        if (STAMPED_SEALS.indexOf(key) !== -1) stampSeal(byId('forgeSeal'));
      });
    }

    var zineExport = byId('forgeExportBtn');
    if (zineExport) zineExport.addEventListener('click', exportZine);
    var zineCopy = byId('forgeCopyBtn');
    if (zineCopy) zineCopy.addEventListener('click', copyZineMarkdown);

    /* backup / restore */
    var backupExport = byId('backupExportBtn');
    if (backupExport) backupExport.addEventListener('click', exportBackup);
    var backupImport = byId('backupImportBtn');
    var backupFile = byId('backupFile');
    if (backupImport && backupFile) {
      backupImport.addEventListener('click', function () { backupFile.click(); });
      backupFile.addEventListener('change', function () {
        var file = backupFile.files && backupFile.files[0];
        backupFile.value = '';
        importBackupFile(file);
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && timer.running) tickTimer();
    });
  }

  init();
})();
