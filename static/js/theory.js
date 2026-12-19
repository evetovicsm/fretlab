/* Music theory: notes, scales, positions, chords, progressions. */
(function (GS) {
  'use strict';

  const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLATS  = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

  // Keys offered in the root picker, with the spelling that reads most naturally.
  const ROOTS = [
    { pc: 0, name: 'C' }, { pc: 1, name: 'C♯' }, { pc: 2, name: 'D' }, { pc: 3, name: 'E♭' },
    { pc: 4, name: 'E' }, { pc: 5, name: 'F' }, { pc: 6, name: 'F♯' }, { pc: 7, name: 'G' },
    { pc: 8, name: 'A♭' }, { pc: 9, name: 'A' }, { pc: 10, name: 'B♭' }, { pc: 11, name: 'B' },
  ];

  const INTERVAL_NAMES = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];
  const INTERVAL_LONG = [
    'root', 'minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th',
    'tritone (♭5)', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th',
  ];

  // Progressions: each chord is [semitones above the key root, quality, bars].
  const P = {
    pop:       { name: 'I – V – vi – IV (pop)', chords: [[0, 'maj', 1], [7, 'maj', 1], [9, 'min', 1], [5, 'maj', 1]] },
    oneFourFive:{ name: 'I – IV – V', chords: [[0, 'maj', 2], [5, 'maj', 1], [7, 'maj', 1]] },
    twoFiveOne:{ name: 'ii – V – I (jazz)', chords: [[2, 'm7', 1], [7, '7', 1], [0, 'maj7', 2]] },
    minorEpic: { name: 'i – ♭VI – ♭III – ♭VII', chords: [[0, 'min', 1], [8, 'maj', 1], [3, 'maj', 1], [10, 'maj', 1]] },
    minorRock: { name: 'i – ♭VII – ♭VI – ♭VII', chords: [[0, 'min', 1], [10, 'maj', 1], [8, 'maj', 1], [10, 'maj', 1]] },
    minorFourFive:{ name: 'i – iv – v', chords: [[0, 'min', 2], [5, 'min', 1], [7, 'min', 1]] },
    harmMinor: { name: 'i – iv – V7', chords: [[0, 'min', 2], [5, 'min', 1], [7, '7', 1]] },
    harmVamp:  { name: 'i – V7 vamp', chords: [[0, 'min', 1], [7, '7', 1]] },
    melVamp:   { name: 'i – IV7 vamp', chords: [[0, 'm6', 1], [5, '7', 1]] },
    dorian:    { name: 'i7 – IV7 (dorian vamp)', chords: [[0, 'm7', 1], [5, '7', 1]] },
    dorian2:   { name: 'i7 – ii7', chords: [[0, 'm7', 1], [2, 'm7', 1]] },
    phrygian:  { name: 'i – ♭II', chords: [[0, 'min', 1], [1, 'maj', 1]] },
    phrygian2: { name: 'i – ♭II – ♭VII – i', chords: [[0, 'min', 1], [1, 'maj', 1], [10, 'min', 1], [0, 'min', 1]] },
    lydian:    { name: 'I – II', chords: [[0, 'maj7', 1], [2, 'maj', 1]] },
    mixo:      { name: 'I – ♭VII – IV – I', chords: [[0, 'maj', 1], [10, 'maj', 1], [5, 'maj', 1], [0, 'maj', 1]] },
    mixoVamp:  { name: 'I7 vamp', chords: [[0, '7', 2]] },
    locrian:   { name: 'iø – ♭IImaj7', chords: [[0, 'm7b5', 1], [1, 'maj7', 1]] },
    blues12:   { name: '12-bar blues', chords: [[0, '7', 4], [5, '7', 2], [0, '7', 2], [7, '7', 1], [5, '7', 1], [0, '7', 1], [7, '7', 1]] },
    minorBlues:{ name: 'Minor blues', chords: [[0, 'm7', 4], [5, 'm7', 2], [0, 'm7', 2], [8, '7', 1], [7, '7', 1], [0, 'm7', 1], [7, '7', 1]] },
    minorVamp: { name: 'i – iv vamp', chords: [[0, 'm7', 1], [5, 'm7', 1]] },
    countryMaj:{ name: 'I – IV – I – V (country)', chords: [[0, 'maj', 1], [5, 'maj', 1], [0, 'maj', 1], [7, 'maj', 1]] },
    droneMaj:  { name: 'Root drone (major)', chords: [[0, 'maj', 2]] },
    droneMin:  { name: 'Root drone (minor)', chords: [[0, 'min', 2]] },
  };

  const SCALES = {
    major: {
      name: 'Major (Ionian)', intervals: [0, 2, 4, 5, 7, 9, 11], degrees: ['1', '2', '3', '4', '5', '6', '7'],
      mood: 'Bright, happy, resolved.',
      about: 'The foundation of Western harmony. Every other mode is this pattern started from a different note.',
      tip: 'Land phrases on 1, 3 and 5. The 7 pulls strongly up to the root – use it for tension and release.',
      progressions: ['pop', 'oneFourFive', 'twoFiveOne', 'droneMaj'],
    },
    minor: {
      name: 'Natural minor (Aeolian)', intervals: [0, 2, 3, 5, 7, 8, 10], degrees: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
      mood: 'Sad, dark, emotional.',
      about: 'The relative minor of the major scale (A minor shares every note with C major). Huge in rock, pop and metal.',
      tip: 'The ♭6 is the most emotional note – lean on it, then resolve down to 5.',
      progressions: ['minorEpic', 'minorRock', 'minorFourFive', 'droneMin'],
    },
    pentMinor: {
      name: 'Minor pentatonic', intervals: [0, 3, 5, 7, 10], degrees: ['1', '♭3', '4', '5', '♭7'], nps: 2,
      mood: 'Bluesy, raw, can\'t-go-wrong.',
      about: 'Five notes, no half steps – every note sounds good. The #1 scale for rock and blues soloing. Learn box 1 first.',
      tip: 'Bend the 4 up a whole step to the 5, and the ♭3 a quarter step toward the 3 for that blues sound.',
      progressions: ['minorVamp', 'blues12', 'minorBlues', 'minorRock'],
    },
    pentMajor: {
      name: 'Major pentatonic', intervals: [0, 2, 4, 7, 9], degrees: ['1', '2', '3', '5', '6'], nps: 2,
      mood: 'Sweet, open, country and soul.',
      about: 'Same shapes as minor pentatonic, just a different root: G major pentatonic = E minor pentatonic.',
      tip: 'Slide into the 3 from the 2 – it is the signature move of country and southern rock.',
      progressions: ['countryMaj', 'pop', 'oneFourFive', 'droneMaj'],
    },
    blues: {
      name: 'Blues scale', intervals: [0, 3, 5, 6, 7, 10], degrees: ['1', '♭3', '4', '♭5', '5', '♭7'], stretch: 3, noStart: [6],
      mood: 'Gritty, soulful, attitude.',
      about: 'Minor pentatonic plus the "blue note" ♭5. That note is a passing tone – don\'t sit on it.',
      tip: 'Use ♭5 chromatically: 4 → ♭5 → 5, or 5 → ♭5 → 4. Pass through, don\'t stop.',
      progressions: ['blues12', 'minorBlues', 'minorVamp'],
    },
    dorian: {
      name: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10], degrees: ['1', '2', '♭3', '4', '5', '6', '♭7'],
      mood: 'Minor but hopeful, funky, jazzy.',
      about: 'Natural minor with a raised 6. Santana, funk and jazz minor vamps. 2nd mode of the major scale.',
      tip: 'The natural 6 is the color note – target it over the IV chord.',
      progressions: ['dorian', 'dorian2', 'droneMin'],
    },
    phrygian: {
      name: 'Phrygian', intervals: [0, 1, 3, 5, 7, 8, 10], degrees: ['1', '♭2', '♭3', '4', '5', '♭6', '♭7'],
      mood: 'Spanish, dark, exotic, metal.',
      about: 'Natural minor with a ♭2. The half step from ♭2 down to the root gives it its menacing flamenco flavor.',
      tip: 'Hammer between ♭2 and 1 over the root chord for instant Phrygian vibe.',
      progressions: ['phrygian', 'phrygian2', 'droneMin'],
    },
    lydian: {
      name: 'Lydian', intervals: [0, 2, 4, 6, 7, 9, 11], degrees: ['1', '2', '3', '♯4', '5', '6', '7'],
      mood: 'Dreamy, floating, cinematic.',
      about: 'Major scale with a raised 4. Joe Satriani, Steve Vai and film scores.',
      tip: 'The ♯4 is the magic note – let it ring over the major chord, then resolve to 5.',
      progressions: ['lydian', 'droneMaj'],
    },
    mixolydian: {
      name: 'Mixolydian', intervals: [0, 2, 4, 5, 7, 9, 10], degrees: ['1', '2', '3', '4', '5', '6', '♭7'],
      mood: 'Bluesy major, rock & roll, jam band.',
      about: 'Major scale with a ♭7 – the natural sound of a dominant 7 chord.',
      tip: 'Mix it with minor pentatonic on the same root for classic rock licks.',
      progressions: ['mixo', 'mixoVamp', 'blues12'],
    },
    locrian: {
      name: 'Locrian', intervals: [0, 1, 3, 5, 6, 8, 10], degrees: ['1', '♭2', '♭3', '4', '♭5', '♭6', '♭7'],
      mood: 'Unstable, tense, dissonant.',
      about: 'The darkest mode – its ♭5 means the root chord is diminished. Mostly used over m7♭5 chords.',
      tip: 'Treat it as tension. Highlight ♭5 and ♭2 against the diminished chord.',
      progressions: ['locrian'],
    },
    harmonicMinor: {
      name: 'Harmonic minor', intervals: [0, 2, 3, 5, 7, 8, 11], degrees: ['1', '2', '♭3', '4', '5', '♭6', '7'],
      mood: 'Classical, neo-classical, Middle-Eastern.',
      about: 'Natural minor with a raised 7, creating a major V7 chord. The ♭6→7 jump (augmented 2nd) is its signature.',
      tip: 'Play it over the V7 chord, emphasizing the 7 resolving up to the root.',
      progressions: ['harmMinor', 'harmVamp'],
    },
    melodicMinor: {
      name: 'Melodic minor', intervals: [0, 2, 3, 5, 7, 9, 11], degrees: ['1', '2', '♭3', '4', '5', '6', '7'],
      mood: 'Sophisticated, jazzy minor.',
      about: 'Major scale with a ♭3 (jazz melodic minor, same up and down).',
      tip: 'The natural 6 and 7 together give a smooth, modern minor sound.',
      progressions: ['melVamp', 'droneMin'],
    },
  };

  const CHORDS = {
    maj:  { sym: '',     iv: [0, 4, 7] },
    min:  { sym: 'm',    iv: [0, 3, 7] },
    '7':  { sym: '7',    iv: [0, 4, 7, 10] },
    m7:   { sym: 'm7',   iv: [0, 3, 7, 10] },
    maj7: { sym: 'maj7', iv: [0, 4, 7, 11] },
    m6:   { sym: 'm6',   iv: [0, 3, 7, 9] },
    m7b5: { sym: 'm7♭5', iv: [0, 3, 6, 10] },
  };

  // Standard tuning, low E → high e, as MIDI numbers.
  const TUNING = [40, 45, 50, 55, 59, 64];
  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];
  const NUM_FRETS = 17;

  const mod12 = (n) => ((n % 12) + 12) % 12;

  // Pick flat or sharp spellings based on the key and scale quality.
  function useFlats(rootPc, scaleKey) {
    const sc = SCALES[scaleKey];
    const minorish = sc.intervals.includes(3) && !sc.intervals.includes(4);
    // Relative-major pitch class decides the key signature.
    const ref = minorish ? mod12(rootPc + 3) : rootPc;
    return [5, 10, 3, 8, 1].includes(ref);
  }

  function noteName(pc, flats) {
    return (flats ? FLATS : SHARPS)[mod12(pc)];
  }

  function rootName(pc) {
    return ROOTS[mod12(pc)].name;
  }

  /** All notes of the scale on the fretboard. */
  function scaleNotes(rootPc, scaleKey) {
    const sc = SCALES[scaleKey];
    const out = [];
    for (let s = 0; s < 6; s++) {
      for (let f = 0; f <= NUM_FRETS; f++) {
        const midi = TUNING[s] + f;
        const iv = mod12(midi - rootPc);
        const idx = sc.intervals.indexOf(iv);
        if (idx >= 0) out.push({ s, f, midi, iv, deg: sc.degrees[idx] });
      }
    }
    return out;
  }

  /**
   * Build playable positions. Starting from each scale note on the low E string,
   * walk upward through the scale placing a fixed number of notes per string
   * (2 for pentatonic, 3 for 7-note scales) or, for irregular scales, as many
   * notes as fit within a small stretch.
   */
  function positions(rootPc, scaleKey) {
    const sc = SCALES[scaleKey];
    const ivs = sc.intervals;
    const n = ivs.length;
    const nps = sc.nps || (n === 7 ? 3 : 0);
    const stretch = sc.stretch || 3;
    const result = [];

    // Starting notes on low E: one per scale degree, at fret 0..11.
    const starts = [];
    for (let f = 0; f < 12; f++) {
      const iv = mod12(TUNING[0] + f - rootPc);
      if (ivs.includes(iv) && !(sc.noStart || []).includes(iv)) starts.push(f);
    }

    for (const startFret of starts) {
      let midi = TUNING[0] + startFret;
      const notes = [];
      for (let s = 0; s < 6; s++) {
        let first = null;
        let count = 0;
        while (true) {
          const f = midi - TUNING[s];
          if (count > 0 && (nps ? count >= nps : f - first > stretch)) break;
          const iv = mod12(midi - rootPc);
          const di = ivs.indexOf(iv);
          notes.push({ s, f, midi, iv, deg: sc.degrees[di] });
          if (first === null) first = f;
          count++;
          midi = nextScaleMidi(midi, rootPc, ivs);
        }
      }
      // Keep frets on the neck by shifting an octave when needed.
      let minF = Math.min(...notes.map((x) => x.f));
      if (minF < 0) notes.forEach((x) => { x.f += 12; x.midi += 12; });
      minF = Math.min(...notes.map((x) => x.f));
      const maxF = Math.max(...notes.map((x) => x.f));
      if (maxF > NUM_FRETS) {
        if (minF >= 12) notes.forEach((x) => { x.f -= 12; x.midi -= 12; });
        else continue;
      }
      result.push({
        notes,
        minFret: Math.min(...notes.map((x) => x.f)),
        maxFret: Math.max(...notes.map((x) => x.f)),
      });
    }
    // Number positions from the nut upward; flag the one whose shape starts on the root.
    result.forEach((p) => { p.rootStart = p.notes[0].iv === 0; });
    result.sort((a, b) => a.minFret - b.minFret || a.maxFret - b.maxFret);
    return result;
  }

  function nextScaleMidi(prevMidi, rootPc, ivs) {
    for (let m = prevMidi + 1; m < prevMidi + 13; m++) {
      if (ivs.includes(mod12(m - rootPc))) return m;
    }
    return prevMidi + 12;
  }

  /**
   * Box tour: the pattern in each box from the lowest to the highest, then back down.
   * Every note carries `box` (its position index) and `left` (notes left before the move).
   */
  function tourSequence(posList, pattern) {
    const order = posList.map((_, i) => i);
    for (let i = posList.length - 2; i > 0; i--) order.push(i);
    const out = [];
    for (const k of order) {
      const seg = sequence(posList[k].notes, pattern);
      seg.forEach((n, i) => out.push(Object.assign({}, n, { box: k, left: seg.length - 1 - i })));
    }
    return out;
  }

  /**
   * One ascending run that climbs diagonally across the neck: low strings in the lowest
   * box, high strings in the highest, moving to the next box (or sliding) along the way.
   */
  function diagonalPath(rootPc, scaleKey, posList) {
    const sc = SCALES[scaleKey];
    const ivs = sc.intervals;
    const N = posList.length;
    if (!N) return [];
    const boxFor = (s) => Math.round((s * (N - 1)) / 5);
    const has = (s, midi) => posList[boxFor(s)].notes.some((n) => n.s === s && n.midi === midi);
    const dist = (s, f) => {
      if (s > 5 || f < 0 || f > NUM_FRETS) return Infinity;
      const z = posList[boxFor(s)];
      return f < z.minFret ? z.minFret - f : f > z.maxFret ? f - z.maxFret : 0;
    };
    const mk = (s, midi) => {
      const iv = mod12(midi - rootPc);
      return { s, f: midi - TUNING[s], midi, iv, deg: sc.degrees[ivs.indexOf(iv)], box: boxFor(s) };
    };

    let s = 0;
    let midi = Math.min(...posList[0].notes.filter((n) => n.s === 0).map((n) => n.midi));
    const out = [mk(s, midi)];
    for (let guard = 0; guard < 80; guard++) {
      const next = nextScaleMidi(midi, rootPc, ivs);
      if (s < 5 && has(s + 1, next)) s++;            // the next box picks it up on the next string
      else if (has(s, next)) { /* stay: still in this string's box */ }
      else {
        const dHere = dist(s, next - TUNING[s]);
        const dNext = s < 5 ? dist(s + 1, next - TUNING[s + 1]) : Infinity;
        if (Math.min(dHere, dNext) > 3) break;        // run is finished
        if (dNext <= dHere) s++;                      // else: slide up on this string
      }
      midi = next;
      out.push(mk(s, midi));
    }
    // Finish on a root so the run resolves: slide up to the next one if it fits on the neck...
    for (let guard = 0; guard < 6 && out[out.length - 1].iv !== 0; guard++) {
      const next = nextScaleMidi(out[out.length - 1].midi, rootPc, ivs);
      if (next - TUNING[s] > NUM_FRETS) break;
      out.push(mk(s, next));
    }
    // ...otherwise step back to the last root played.
    let end = out.length - 1;
    while (end > 0 && out[end].iv !== 0) end--;
    return end > out.length / 2 ? out.slice(0, end + 1) : out;
  }

  const ROUTES = {
    single: { name: 'One box' },
    tour: { name: 'Box by box' },
    diagonal: { name: 'Across the neck' },
  };

  /** Practice sequences built from an ascending list of position notes. */
  const PATTERNS = {
    updown:  { name: 'Up & down' },
    up:      { name: 'Ascending' },
    down:    { name: 'Descending' },
    thirds:  { name: 'In 3rds' },
    groups3: { name: 'Groups of 3' },
    groups4: { name: 'Groups of 4' },
  };

  function sequence(notes, pattern) {
    const asc = notes.slice();
    const desc = asc.slice().reverse();
    const n = asc.length;
    const seq = [];
    const groups = (arr, size) => {
      const out = [];
      for (let i = 0; i + size <= arr.length; i++) out.push(...arr.slice(i, i + size));
      return out;
    };
    const thirds = (arr) => {
      const out = [];
      for (let i = 0; i + 2 < arr.length; i++) out.push(arr[i], arr[i + 2]);
      return out;
    };
    switch (pattern) {
      case 'up': seq.push(...asc); break;
      case 'down': seq.push(...desc); break;
      case 'thirds': seq.push(...thirds(asc), ...thirds(desc)); break;
      case 'groups3': seq.push(...groups(asc, 3), ...groups(desc, 3)); break;
      case 'groups4': seq.push(...groups(asc, 4), ...groups(desc, 4)); break;
      default: seq.push(...asc, ...desc.slice(1, n - 1));
    }
    return seq;
  }

  function chordSymbol(keyRootPc, offset, quality, flats) {
    return noteName(keyRootPc + offset, flats) + CHORDS[quality].sym;
  }

  /** Chord voicing (MIDI notes) around a comfortable keyboard register. */
  function chordVoicing(rootPc, quality) {
    // Close voicing kept within G3..F#4 so chord changes move smoothly.
    return CHORDS[quality].iv.map((i) => 55 + mod12(rootPc + i - 7)).sort((x, y) => x - y);
  }

  function bassNote(rootPc) {
    return 33 + mod12(rootPc - 9); // A1..G#2
  }

  GS.theory = {
    ROOTS, SCALES, PROGRESSIONS: P, CHORDS, TUNING, STRING_NAMES, NUM_FRETS, PATTERNS,
    INTERVAL_NAMES, INTERVAL_LONG,
    ROUTES, mod12, useFlats, noteName, rootName, scaleNotes, positions, sequence, tourSequence, diagonalPath,
    chordSymbol, chordVoicing, bassNote,
  };
})(window.GS = window.GS || {});
