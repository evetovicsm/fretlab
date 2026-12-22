/* Fretlab app: state, UI wiring, practice guide and quiz. */
(function (GS) {
  'use strict';

  const T = GS.theory;
  const audio = GS.audio;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const STORE = 'fretlab-v1';

  const defaults = {
    v: 2, mode: 'learn', root: 9, scale: 'pentMinor', position: -1, labelMode: 'note',
    tempo: 90, style: 'rock', progression: null, pattern: 'updown', rate: 2, route: 'single',
    mix: { drums: 0.7, bass: 0.8, chords: 0.55, guide: 0.6, click: 0 },
    lefty: false, highBottom: false, chordTones: true, quizHideDots: false, quizBest: 0,
  };
  let state = Object.assign({}, defaults, load());
  state.mix = Object.assign({}, defaults.mix, state.mix);

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE)) || {};
      // Position numbering changed in v2 (now low → high fret); start from the whole neck.
      if (saved.v !== 2) { delete saved.position; saved.v = 2; }
      return saved;
    } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  // Derived data, recomputed on refresh().
  let flats = false;
  let positions = [];
  let allNotes = [];
  let progression = [];
  let currentChord = null;
  let guideSeq = [];
  let guidePosIndex = 0;
  let diagPath = [];
  let tourBox = 0;      // box the guide is in while touring
  let soonBox = null;   // box coming up next (fades in before the move)
  let guideIdx = null;  // index of the note currently lit

  const board = new GS.Fretboard($('#boardWrap'), { onTap });

  /* ---------- setup ---------- */

  function buildControls() {
    const roots = $('#roots');
    for (const r of T.ROOTS) {
      const b = document.createElement('button');
      b.textContent = r.name;
      b.dataset.v = r.pc;
      b.addEventListener('click', () => { state.root = r.pc; state.position = clampPos(state.position); changed(); });
      roots.appendChild(b);
    }

    const scale = $('#scale');
    const groups = {
      'Essentials': ['pentMinor', 'pentMajor', 'blues', 'major', 'minor'],
      'Modes': ['dorian', 'phrygian', 'lydian', 'mixolydian', 'locrian'],
      'Minor variants': ['harmonicMinor', 'melodicMinor'],
    };
    for (const [label, keys] of Object.entries(groups)) {
      const og = document.createElement('optgroup');
      og.label = label;
      for (const k of keys) og.appendChild(new Option(T.SCALES[k].name, k));
      scale.appendChild(og);
    }
    scale.addEventListener('change', () => {
      state.scale = scale.value;
      state.progression = null; // pick the scale's default backing track
      state.position = -1;
      changed();
    });

    const pat = $('#pattern');
    for (const [k, p] of Object.entries(T.PATTERNS)) pat.appendChild(new Option(p.name, k));
    pat.addEventListener('change', () => { state.pattern = pat.value; changed(); });

    $('#progression').addEventListener('change', (e) => { state.progression = e.target.value; changed(); });
    $('#style').addEventListener('change', (e) => { state.style = e.target.value; audio.style = state.style; save(); });

    segmented('#labelMode', 'labelMode', (v) => v);
    segmented('#rate', 'rate', Number);
    segmented('#route', 'route', (v) => v);

    $$('.modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

    const tempo = $('#tempo');
    tempo.addEventListener('input', () => setTempo(Number(tempo.value)));
    $$('[data-tempo]').forEach((b) => b.addEventListener('click', () => setTempo(state.tempo + Number(b.dataset.tempo))));
    $('#tap').addEventListener('click', tapTempo);

    $$('[data-mix]').forEach((r) => {
      const k = r.dataset.mix;
      r.value = state.mix[k];
      audio.setMix(k, state.mix[k]);
      r.addEventListener('input', () => { state.mix[k] = Number(r.value); audio.setMix(k, state.mix[k]); save(); });
    });

    const lefty = $('#lefty');
    lefty.checked = state.lefty;
    lefty.addEventListener('change', () => { state.lefty = lefty.checked; changed(); });
    const hb = $('#highBottom');
    hb.checked = state.highBottom;
    hb.addEventListener('change', () => { state.highBottom = hb.checked; changed(); });
    const ct = $('#chordTones');
    ct.checked = state.chordTones;
    ct.addEventListener('change', () => { state.chordTones = ct.checked; changed(); });
    const hd = $('#quizHideDots');
    hd.checked = state.quizHideDots;
    hd.addEventListener('change', () => { state.quizHideDots = hd.checked; changed(); });
    $('#quizSkip').addEventListener('click', () => nextQuestion());

    $('#play').addEventListener('click', togglePlay);
    $('#fsBtn').addEventListener('click', () => setFullscreen(true));
    $('#fsExit').addEventListener('click', () => setFullscreen(false));
    const onFsChange = () => {
      // Browser left full screen (Esc, back gesture): drop our layout too.
      if (!(document.fullscreenElement || document.webkitFullscreenElement) && fsNative) setFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    document.addEventListener('keydown', (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'f' || e.key === 'F') {
        if (!e.ctrlKey && !e.metaKey && !e.altKey) setFullscreen(!document.body.classList.contains('fs'));
      } else if (e.key === 'Escape' && document.body.classList.contains('fs')) {
        setFullscreen(false);
      }
    });

    audio.on(onAudioEvent);
    audio.tempo = state.tempo;
    audio.style = state.style;
    $('#style').value = state.style;
    setTempo(state.tempo);
  }

  /* Full-screen fretboard. Uses the Fullscreen API where it exists; on iPhone
     (no API for non-video elements) the CSS layout alone fills the viewport. */
  let fsNative = false;
  function setFullscreen(on) {
    const body = document.body;
    if (on === body.classList.contains('fs')) return;
    body.classList.toggle('fs', on);
    const root = document.documentElement;
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    if (on) {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req && !fsEl) {
        Promise.resolve(req.call(root, { navigationUI: 'hide' }))
          .then(() => {
            fsNative = true;
            if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
          })
          .catch(() => {});
      }
    } else {
      if (fsNative && fsEl) {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) Promise.resolve(exit.call(document)).catch(() => {});
      }
      fsNative = false;
      if (screen.orientation && screen.orientation.unlock) { try { screen.orientation.unlock(); } catch (e) { /* unsupported */ } }
    }
    refitBoard();
  }

  // Redraw the board to the new size; again on resize while full screen.
  let refitPending = false;
  function refitBoard() {
    if (refitPending) return;
    refitPending = true;
    requestAnimationFrame(() => {
      refitPending = false;
      board.setFit(document.body.classList.contains('fs'));
      renderBoard();
      const p = activePosition();
      if (p) board.scrollToFret(p.minFret);
    });
  }
  window.addEventListener('resize', () => { if (document.body.classList.contains('fs') || board.fit) refitBoard(); });

  function segmented(sel, key, parse) {
    $$(sel + ' button').forEach((b) => {
      b.addEventListener('click', () => { state[key] = parse(b.dataset.v); changed(); });
    });
  }

  function clampPos(p) { return p; }

  function setMode(mode) {
    state.mode = mode;
    if (mode === 'quiz') nextQuestion(true);
    changed();
  }

  function setTempo(bpm) {
    bpm = Math.max(40, Math.min(200, Math.round(bpm)));
    state.tempo = bpm;
    audio.tempo = bpm;
    $('#tempo').value = bpm;
    $('#tempoOut').textContent = bpm;
    $('#bpmNow').textContent = bpm;
    save();
  }

  let taps = [];
  function tapTempo() {
    const now = performance.now();
    taps = taps.filter((t) => now - t < 2500);
    taps.push(now);
    if (taps.length >= 2) {
      const iv = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      setTempo(60000 / iv);
    }
  }

  /* ---------- derive + render ---------- */

  function changed() {
    save();
    refresh();
  }

  function refresh() {
    const sc = T.SCALES[state.scale];
    flats = T.useFlats(state.root, state.scale);
    positions = T.positions(state.root, state.scale);
    if (state.position >= positions.length) state.position = -1;
    allNotes = T.scaleNotes(state.root, state.scale);
    diagPath = T.diagonalPath(state.root, state.scale, positions);

    document.body.dataset.mode = state.mode;
    document.body.dataset.route = state.route;
    $$('.modes button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === state.mode)));
    $$('#roots button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === state.root));
    $('#scale').value = state.scale;
    $$('#labelMode button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.labelMode));
    $$('#rate button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === state.rate));
    $$('#route button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.route));
    $('#pattern').value = state.pattern;

    // Title + formula.
    const rootName = T.noteName(state.root, flats);
    $('#scaleTitle').textContent = `${rootName} ${sc.name}`;
    $('#formula').innerHTML = sc.intervals.map((iv, i) =>
      `<span class="f ${ivClass(iv)}"><b>${sc.degrees[i]}</b>${T.noteName(state.root + iv, flats)}</span>`).join('');
    $('#mood').textContent = sc.mood;
    $('#about').textContent = sc.about;
    $('#tip').textContent = sc.tip;

    // Position chips.
    const pc = $('#positions');
    pc.innerHTML = '';
    const mk = (label, v, title) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (title) b.title = title;
      b.addEventListener('click', () => { state.position = v; changed(); if (v >= 0) board.scrollToFret(positions[v].minFret); });
      pc.appendChild(b);
    };
    mk('Whole neck', -1);
    positions.forEach((p, i) => {
      mk(String(i + 1), i, `Frets ${p.minFret}–${p.maxFret}` + (p.rootStart ? ' · starts on the root' : ''));
      if (p.rootStart) pc.lastChild.classList.add('rs');
    });

    // Backing track options.
    const progSel = $('#progression');
    progSel.innerHTML = '';
    for (const k of sc.progressions) progSel.appendChild(new Option(T.PROGRESSIONS[k].name, k));
    if (!state.progression || !sc.progressions.includes(state.progression)) state.progression = sc.progressions[0];
    progSel.value = state.progression;
    buildProgression();

    buildGuide();
    renderBoard();
    updateChips();
    renderTimeline();
    if (!audio.playing) showChord(0);
    if (state.mode === 'quiz' && quiz.target == null) nextQuestion(true);
    if (state.mode === 'quiz') renderQuizPrompt();
  }

  function ivClass(iv) {
    if (iv === 0) return 'root';
    if (iv === 3 || iv === 4) return 'third';
    if (iv === 7) return 'fifth';
    return 'other';
  }

  function activePosition() {
    return state.position >= 0 ? positions[state.position] : null;
  }

  /** Practicing a route that travels across several boxes? */
  function touring() {
    return state.mode === 'practice' && state.route !== 'single' && state.rate > 0;
  }

  const keysOf = (notes) => new Set(notes.map((n) => n.s + ':' + n.f));

  function updateChips() {
    const tour = touring();
    const chips = $$('#positions button');
    chips.forEach((b, i) => {
      const v = i - 1; // first chip is "Whole neck"
      b.classList.toggle('on', tour ? v === tourBox : v === state.position);
      b.classList.toggle('upnext', tour && v === soonBox);
    });
    $('#positions').classList.toggle('locked', tour);
    const st = $('#routeStatus');
    st.hidden = !tour;
    if (!tour) return;
    const n = positions.length;
    if (state.route === 'tour') {
      st.innerHTML = `<b>Box ${tourBox + 1}</b> of ${n}` + (soonBox != null ? ` · get ready to move to <b>box ${soonBox + 1}</b>` : ' · boxes 1 → ' + n + ' and back');
    } else {
      st.innerHTML = `Diagonal run through boxes 1 → ${n} · now in <b>box ${tourBox + 1}</b>`;
    }
  }

  function renderBoard() {
    const tour = touring();
    const pos = tour ? null : activePosition();
    const lo = pos ? Math.max(0, pos.minFret - 1) : 0;
    const hi = pos ? Math.min(T.NUM_FRETS, Math.max(pos.maxFret + 1, lo + 5)) : T.NUM_FRETS;
    board.setRange(lo, hi, state.lefty, state.highBottom);
    document.body.classList.toggle('full-neck', !pos);

    // Notes kept bright; everything else is dimmed for context.
    let lit = pos ? keysOf(pos.notes) : null;
    if (tour) lit = keysOf(state.route === 'tour' ? positions[tourBox].notes : diagPath);
    const soon = tour && soonBox != null ? keysOf(positions[soonBox].notes) : null;
    const quizMode = state.mode === 'quiz';
    const chordPcs = state.chordTones && currentChord && state.mode !== 'quiz' ? currentChord.pcs : null;

    board.setNotes(allNotes.map((n) => {
      const cls = [ivClass(n.iv)];
      const k = n.s + ':' + n.f;
      if (lit && !lit.has(k)) cls.push(soon && soon.has(k) ? 'soon' : 'dim');
      if (chordPcs && chordPcs.includes(T.mod12(n.midi))) cls.push('ct');
      if (quizMode && state.quizHideDots) cls.push('hidden');
      let label = '';
      const mode = quizMode ? 'none' : state.labelMode;
      if (mode === 'note') label = T.noteName(n.midi, flats);
      else if (mode === 'interval') label = n.deg;
      return { s: n.s, f: n.f, cls: cls.join(' '), label };
    }));
    // Rebuilding the notes drops the guide marks; put them back.
    if (audio.playing && guideIdx != null && guideSeq[guideIdx]) markGuide(guideIdx, false);
  }

  /* ---------- backing track ---------- */

  function buildProgression() {
    const p = T.PROGRESSIONS[state.progression];
    progression = p.chords.map(([off, q, bars]) => {
      const rootPc = T.mod12(state.root + off);
      return {
        name: T.chordSymbol(state.root, off, q, flats),
        rootPc, quality: q, bars,
        pcs: T.CHORDS[q].iv.map((i) => T.mod12(rootPc + i)),
        voicing: T.chordVoicing(rootPc, q),
        bass: T.bassNote(rootPc),
        minor: T.CHORDS[q].iv.includes(3),
      };
    });
    audio.setProgression(progression);
  }

  function renderTimeline() {
    const tl = $('#timeline');
    tl.innerHTML = '';
    progression.forEach((c, i) => {
      const d = document.createElement('div');
      d.className = 'tl';
      d.style.flexGrow = c.bars;
      d.dataset.i = i;
      d.innerHTML = `<span>${c.name}</span><i></i>`;
      tl.appendChild(d);
    });
  }

  function showChord(index, bar = 0, beat = 0) {
    const c = progression[index];
    if (!c) return;
    const changedChord = currentChord !== c;
    currentChord = c;
    $('#chordNow').textContent = c.name;
    const next = progression[(index + 1) % progression.length];
    $('#chordNext').textContent = progression.length > 1 ? 'next ' + next.name : '';
    $$('#timeline .tl').forEach((d) => {
      const i = Number(d.dataset.i);
      d.classList.toggle('on', i === index);
      if (i === index && audio.playing) {
        const prog = (bar * 4 + beat + 1) / (c.bars * 4);
        d.querySelector('i').style.width = (prog * 100).toFixed(1) + '%';
      } else d.querySelector('i').style.width = '0';
    });
    if (changedChord) renderBoard();
  }

  /* ---------- guide ---------- */

  function buildGuide() {
    const pos = activePosition() || positions[0];
    guidePosIndex = state.position >= 0 ? state.position : 0;
    if (state.rate === 0 || !pos) guideSeq = [];
    else if (state.route === 'tour') guideSeq = T.tourSequence(positions, state.pattern);
    else if (state.route === 'diagonal') guideSeq = T.sequence(diagPath, state.pattern);
    else guideSeq = T.sequence(pos.notes, state.pattern);
    guideIdx = null;
    soonBox = null;
    tourBox = guideSeq.length && guideSeq[0].box != null ? guideSeq[0].box : 0;
    audio.setGuide(guideSeq, state.rate || 1);
  }

  function showGuide(i) {
    const n = guideSeq[i];
    if (!n) return; // a late event from a sequence that has since been replaced
    guideIdx = i;
    if (touring()) {
      // Box by box: preview the next box during the last few notes before the move.
      const nb = state.route === 'tour' && n.left < 4
        ? guideSeq[(i + n.left + 1) % guideSeq.length].box : null;
      if (n.box !== tourBox || nb !== soonBox) {
        tourBox = n.box;
        soonBox = nb;
        renderBoard();
        updateChips();
      }
      board.ensureVisible(n.f);
    }
    markGuide(i, true);
  }

  function markGuide(i, pulse) {
    board.clearMarks('now');
    board.clearMarks('next');
    const n = guideSeq[i];
    const nx = guideSeq[(i + 1) % guideSeq.length];
    board.mark(nx.s, nx.f, 'next');
    const g = board.mark(n.s, n.f, 'now');
    if (g && pulse) {
      // Restart the pulse animation.
      g.classList.remove('pulse');
      void g.getBBox();
      g.classList.add('pulse');
    }
  }

  /* ---------- transport ---------- */

  let wakeLock = null;
  function togglePlay() {
    if (audio.playing) {
      audio.stop();
    } else {
      // The guide needs a single shape: if the whole neck is shown, follow position 1.
      if (state.mode === 'practice' && state.rate > 0 && state.route === 'single' && state.position < 0) {
        state.position = Math.max(0, positions.findIndex((p) => p.rootStart));
        changed();
      }
      buildGuide();
      audio.start(true);
    }
  }

  function onAudioEvent(ev) {
    if (ev.type === 'start') {
      document.body.classList.add('playing');
      $('#play').setAttribute('aria-label', 'Stop');
      if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((w) => (wakeLock = w)).catch(() => {});
    } else if (ev.type === 'stop') {
      document.body.classList.remove('playing');
      $('#play').setAttribute('aria-label', 'Play');
      board.clearMarks('now');
      board.clearMarks('next');
      $$('#beats i').forEach((b) => b.classList.remove('on'));
      $('#countin').classList.remove('show');
      if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
      buildGuide(); // rewind the route to its start
      renderBoard();
      updateChips();
      showChord(0);
    } else if (ev.type === 'countin') {
      const ci = $('#countin');
      ci.textContent = ev.beat;
      ci.classList.remove('show');
      void ci.offsetWidth;
      ci.classList.add('show');
      if (guideSeq.length && state.mode === 'practice') {
        board.clearMarks('next');
        board.mark(guideSeq[0].s, guideSeq[0].f, 'next');
        if (touring()) board.ensureVisible(guideSeq[0].f);
      }
    } else if (ev.type === 'beat') {
      $('#countin').classList.remove('show');
      $$('#beats i').forEach((b, i) => b.classList.toggle('on', i === ev.beat));
      showChord(ev.chordIndex, ev.barInChord, ev.beat);
    } else if (ev.type === 'guide') {
      if (state.mode === 'practice') showGuide(ev.index);
    }
  }

  /* ---------- tapping + quiz ---------- */

  const quiz = { target: null, prev: null, right: 0, total: 0, streak: 0, locked: false };

  function nextQuestion(silent) {
    const sc = T.SCALES[state.scale];
    let iv;
    do { iv = sc.intervals[Math.floor(Math.random() * sc.intervals.length)]; } while (iv === quiz.prev && sc.intervals.length > 1);
    quiz.prev = iv;
    quiz.target = iv;
    quiz.locked = false;
    if (!silent) renderQuizPrompt();
  }

  function renderQuizPrompt() {
    const sc = T.SCALES[state.scale];
    const deg = sc.degrees[sc.intervals.indexOf(quiz.target)];
    if (deg === undefined) { nextQuestion(true); return renderQuizPrompt(); }
    const note = T.noteName(state.root + quiz.target, flats);
    $('#quizPrompt').innerHTML = `Find the <b class="${ivClass(quiz.target)}">${deg}</b>`;
    $('#quizSub').textContent = quiz.target === 0
      ? `The root note is ${note}. Tap any ${note}${activePosition() ? ' in this position' : ''}.`
      : `${T.INTERVAL_LONG[quiz.target]} above ${T.noteName(state.root, flats)} – that's ${note}.`;
    $('#qScore').textContent = `${quiz.right}/${quiz.total}`;
    $('#qStreak').textContent = quiz.streak;
    $('#qBest').textContent = state.quizBest;
  }

  function onTap(s, f) {
    const midi = T.TUNING[s] + f;
    const iv = T.mod12(midi - state.root);
    const name = T.noteName(midi, flats);
    audio.preview(midi);

    if (state.mode !== 'quiz') {
      const sc = T.SCALES[state.scale];
      const idx = sc.intervals.indexOf(iv);
      board.flash(s, f, idx >= 0 ? 'tapped' : 'outside', name, 700);
      return;
    }
    if (quiz.locked) return;
    quiz.total++;
    if (iv === quiz.target) {
      quiz.right++;
      quiz.streak++;
      if (quiz.streak > state.quizBest) { state.quizBest = quiz.streak; save(); }
      board.flash(s, f, 'good', '✓', 700);
      quiz.locked = true;
      renderQuizPrompt();
      setTimeout(() => nextQuestion(), 550);
    } else {
      quiz.streak = 0;
      board.flash(s, f, 'bad', name, 1300);
      // Reveal where the right answers are.
      const pos = activePosition();
      const targets = pos ? pos.notes.filter((n) => n.iv === quiz.target)
        : allNotes.filter((n) => n.iv === quiz.target);
      targets.forEach((n) => board.flash(n.s, n.f, 'reveal', '', 1300));
      quiz.locked = true;
      renderQuizPrompt();
      setTimeout(() => nextQuestion(), 1400);
    }
  }

  /* ---------- go ---------- */

  buildControls();
  refresh();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})(window.GS = window.GS || {});
