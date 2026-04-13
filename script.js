// -- FRETBOARD MASTER: FOUNDATION LOGIC --

const ALL_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

function getNoteAtFret(openNote, fretIndex) {
    const match = openNote.match(/^([A-G]#?)(\d)$/);
    if (!match) return openNote;
    let noteIndex = ALL_NOTES.indexOf(match[1]);
    let octave = parseInt(match[2], 10);

    noteIndex += fretIndex;
    while (noteIndex >= 12) {
        noteIndex -= 12;
        octave++;
    }
    while (noteIndex < 0) {
        noteIndex += 12;
        octave--;
    }
    return ALL_NOTES[noteIndex] + octave;
}

function buildTunings(baseNotes) {
    let tunings = {};
    const halfStepsDown = [0, 1, 2, 3, 4];
    
    halfStepsDown.forEach(steps => {
        const shifted = baseNotes.map(n => getNoteAtFret(n, -steps));
        let rootNote = shifted[shifted.length - 1].replace(/\d$/, '');
        let stdName = steps === 0 ? `Standard (${rootNote})` : `${rootNote} Standard`;
        
        tunings[`std_${steps}`] = { name: stdName, notes: shifted };
        
        // Add Drop tuning
        const dropShifted = [...shifted];
        dropShifted[dropShifted.length - 1] = getNoteAtFret(dropShifted[dropShifted.length - 1], -2);
        let dropRootNote = dropShifted[dropShifted.length - 1].replace(/\d$/, '');
        let dropName = `Drop ${dropRootNote}`;
        
        tunings[`drop_${steps}`] = { name: dropName, notes: dropShifted };
    });
    return tunings;
}

const INSTRUMENT_PRESETS = {
    guitar: {
        minStrings: 6,
        maxStrings: 9,
        tunings: {
            6: buildTunings(["E4", "B3", "G3", "D3", "A2", "E2"]),
            7: buildTunings(["E4", "B3", "G3", "D3", "A2", "E2", "B1"]),
            8: buildTunings(["E4", "B3", "G3", "D3", "A2", "E2", "B1", "F#1"]),
            9: buildTunings(["E4", "B3", "G3", "D3", "A2", "E2", "B1", "F#1", "C#1"])
        }
    },
    bass: {
        minStrings: 4,
        maxStrings: 7,
        tunings: {
            4: buildTunings(["G2", "D2", "A1", "E1"]),
            5: buildTunings(["G2", "D2", "A1", "E1", "B0"]),
            6: buildTunings(["C3", "G2", "D2", "A1", "E1", "B0"]),
            7: buildTunings(["F3", "C3", "G2", "D2", "A1", "E1", "B0"])
        }
    }
};

// State handling
const state = {
    instrument: 'guitar', // guitar | bass
    stringCount: 6,
    activeTuningPreset: 'standard',
    tuningNotes: [], // Current strings ordered highest pitch to lowest (Index 0 is top string visually)
    fretCount: 24,
    mode: 'free',
    audioEnabled: true,
    audioCtx: null,
    correctGuesses: 0,
    wrongGuesses: 0,
    targetNoteSet: null,
    targetNoteSet: null,
    hintMode: 'none',
    currentTargetObject: null,
    sequenceTarget: [],
    sequencePlayed: [],
    identifyTargetName: null,
    positionLock: false,
    positionMin: 0,
    positionMax: 4
};

// -- DOM Elements
const els = {
    instrumentSelect: document.getElementById('instrument-select'),
    stringCountRange: document.getElementById('string-count'),
    tuningPresetSelect: document.getElementById('tuning-preset'),
    stringTuningsList: document.getElementById('string-tunings'),
    fretboard: document.getElementById('fretboard'),
    scoreRight: document.getElementById('score-right'),
    scoreWrong: document.getElementById('score-wrong'),
    scorePercent: document.getElementById('score-percent'),
    targetNote: document.getElementById('target-note'),
    targetHint: document.getElementById('target-hint'),
    playedNoteDisplay: document.getElementById('played-note'),
    gameStatusText: document.getElementById('game-status-text'),
    toast: document.getElementById('feedback-toast'),
    hintModeSelect: document.getElementById('hint-mode'),
    sequenceContainer: document.getElementById('sequence-container'),
    sequenceDisplay: document.getElementById('sequence-display'),
    resetGameBtn: document.getElementById('reset-game-btn'),
    identifyContainer: document.getElementById('identify-container'),
    identifyOptions: document.getElementById('identify-options'),
    positionLockToggle: document.getElementById('position-lock-toggle'),
    positionControls: document.getElementById('position-controls'),
    posMinDisplay: document.getElementById('pos-min-display'),
    posMaxDisplay: document.getElementById('pos-max-display'),
    posWidthDisplay: document.getElementById('pos-width-display')
};

const SCALES = {
    // Major & Minor
    'C Major': { notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'], degrees: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] },
    'C Minor': { notes: ['C', 'D', 'D#', 'F', 'G', 'G#', 'A#'], degrees: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'] },
    'G Major': { notes: ['G', 'A', 'B', 'C', 'D', 'E', 'F#'], degrees: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] },
    'D Major': { notes: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'], degrees: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] },
    'A Minor': { notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], degrees: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'] },
    'E Minor': { notes: ['E', 'F#', 'G', 'A', 'B', 'C', 'D'], degrees: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'bVII'] },

    // Pentatonics
    'C Major Pentatonic': { notes: ['C', 'D', 'E', 'G', 'A'], degrees: ['I', 'II', 'III', 'V', 'VI'] },
    'A Minor Pentatonic': { notes: ['A', 'C', 'D', 'E', 'G'], degrees: ['I', 'bIII', 'IV', 'V', 'bVII'] },
    'E Minor Pentatonic': { notes: ['E', 'G', 'A', 'B', 'D'], degrees: ['I', 'bIII', 'IV', 'V', 'bVII'] },
    
    // Modes & Exotic
    'C Lydian': { notes: ['C', 'D', 'E', 'F#', 'G', 'A', 'B'], degrees: ['I', 'II', 'III', '#IV', 'V', 'VI', 'VII'] },
    'C Mixolydian': { notes: ['C', 'D', 'E', 'F', 'G', 'A', 'A#'], degrees: ['I', 'II', 'III', 'IV', 'V', 'VI', 'bVII'] },
    'A Dorian': { notes: ['A', 'B', 'C', 'D', 'E', 'F#', 'G'], degrees: ['I', 'II', 'bIII', 'IV', 'V', 'VI', 'bVII'] },
    'A Harmonic Minor': { notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G#'], degrees: ['I', 'II', 'bIII', 'IV', 'V', 'bVI', 'VII'] }
};

const CHORDS = {
    // Major & Minor
    'C Major': { notes: ['C', 'E', 'G'], degrees: ['I', 'III', 'V'] },
    'G Major': { notes: ['G', 'B', 'D'], degrees: ['I', 'III', 'V'] },
    'D Major': { notes: ['D', 'F#', 'A'], degrees: ['I', 'III', 'V'] },
    'F Major': { notes: ['F', 'A', 'C'], degrees: ['I', 'III', 'V'] },
    'A Minor': { notes: ['A', 'C', 'E'], degrees: ['I', 'bIII', 'V'] },
    'E Minor': { notes: ['E', 'G', 'B'], degrees: ['I', 'bIII', 'V'] },
    'D Minor': { notes: ['D', 'F', 'A'], degrees: ['I', 'bIII', 'V'] },
    
    // 7ths & Extensions
    'C Maj7': { notes: ['C', 'E', 'G', 'B'], degrees: ['I', 'III', 'V', 'VII'] },
    'G Dom7': { notes: ['G', 'B', 'D', 'F'], degrees: ['I', 'III', 'V', 'bVII'] },
    'A Min7': { notes: ['A', 'C', 'E', 'G'], degrees: ['I', 'bIII', 'V', 'bVII'] },
    'E Min7': { notes: ['E', 'G', 'B', 'D'], degrees: ['I', 'bIII', 'V', 'bVII'] },
    
    // Altered
    'B Diminished': { notes: ['B', 'D', 'F'], degrees: ['I', 'bIII', 'bV'] },
    'C Augmented': { notes: ['C', 'E', 'G#'], degrees: ['I', 'III', '#V'] }
};

// -- POSITION LOCK FUNCTIONS --

function getNotesInPosition(noteNames, minFret, maxFret) {
    const positions = [];
    for (let s = 0; s < state.stringCount; s++) {
        for (let f = minFret; f <= maxFret; f++) {
            const nc = getNoteAtFret(state.tuningNotes[s], f).replace(/\d+$/, '');
            if (noteNames.includes(nc)) {
                positions.push({ s, f });
            }
        }
    }
    return positions;
}

function applyPositionHints(noteNames) {
    if (!state.positionLock) return;
    const positions = getNotesInPosition(noteNames, state.positionMin, state.positionMax);
    if (positions.length === 0) {
        showToast("No notes found in this position. Shift the box.", false);
        return;
    }
    positions.forEach(pos => {
        const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
        if (hit && !hit.classList.contains('found-note')) {
            hit.classList.add('position-hint');
        }
    });
}

function updatePositionBoxClasses() {
    // Remove old classes
    document.querySelectorAll('.fret-line.in-position, .nut-line.in-position').forEach(el => {
        el.classList.remove('in-position', 'position-start', 'position-end');
    });
    if (!state.positionLock) return;
    for (let f = state.positionMin; f <= state.positionMax; f++) {
        const col = document.getElementById(`fret-col-${f}`);
        if (!col) continue;
        col.classList.add('in-position');
        if (f === state.positionMin) col.classList.add('position-start');
        if (f === state.positionMax) col.classList.add('position-end');
    }
}

function refreshPositionHighlights() {
    document.querySelectorAll('.note-hit-area.position-hint').forEach(n => n.classList.remove('position-hint'));
    if (!state.positionLock || !state.currentTargetObject) return;
    const notes = state.currentTargetObject.data.notes;
    if (state.mode === 'scale' || state.mode === 'chord') {
        applyPositionHints(notes);
    } else if (state.mode === 'identify-chord' || state.mode === 'identify-scale') {
        document.querySelectorAll('.note-hit-area.found-note').forEach(n => n.classList.remove('found-note'));
        const positions = getNotesInPosition(notes, state.positionMin, state.positionMax);
        state.identifyPath = positions;
        positions.forEach(pos => {
            const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
            if (hit) hit.classList.add('found-note');
        });
    }
}

function togglePositionLock() {
    state.positionLock = !state.positionLock;
    updatePositionLockUI();
    updatePositionBoxClasses();
    if (state.positionLock) {
        refreshPositionHighlights();
    } else {
        // Clear position hints; re-generate identify path on full board
        document.querySelectorAll('.note-hit-area.position-hint').forEach(n => n.classList.remove('position-hint'));
        if ((state.mode === 'identify-chord' || state.mode === 'identify-scale') && state.currentTargetObject) {
            document.querySelectorAll('.note-hit-area.found-note').forEach(n => n.classList.remove('found-note'));
            const isChord = state.mode === 'identify-chord';
            const notes = state.currentTargetObject.data.notes;
            const sequence = isChord ? [...notes] : [...notes, notes[0]];
            const path = generateIdentifyPath(sequence);
            state.identifyPath = path;
            path.forEach(pos => {
                const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
                if (hit) hit.classList.add('found-note');
            });
        }
    }
}

function shiftPositionBox(delta) {
    const boxWidth = state.positionMax - state.positionMin;
    const newMin = state.positionMin + delta;
    const newMax = newMin + boxWidth;
    if (newMin < 0 || newMax > state.fretCount) return;
    state.positionMin = newMin;
    state.positionMax = newMax;
    updatePositionLockUI();
    updatePositionBoxClasses();
    refreshPositionHighlights();
}

function resizePositionBox(delta) {
    const newMax = state.positionMax + delta;
    const boxWidth = newMax - state.positionMin;
    if (boxWidth < 3 || newMax > state.fretCount) return;
    state.positionMax = newMax;
    updatePositionLockUI();
    updatePositionBoxClasses();
    refreshPositionHighlights();
}

function updatePositionLockUI() {
    const btn = els.positionLockToggle;
    const controls = els.positionControls;
    if (state.positionLock) {
        btn.textContent = 'On';
        btn.classList.add('active');
        controls.classList.remove('hidden');
    } else {
        btn.textContent = 'Off';
        btn.classList.remove('active');
        controls.classList.add('hidden');
    }
    els.posMinDisplay.textContent = state.positionMin;
    els.posMaxDisplay.textContent = state.positionMax;
    els.posWidthDisplay.textContent = state.positionMax - state.positionMin + 1;
}

// -- Initialize Application
function init() {
    setupEventListeners();
    updateInstrumentConstraints();
    setGameMode('free'); // Initialize game mode
}

function setupEventListeners() {
    els.instrumentSelect.addEventListener('change', (e) => {
        state.instrument = e.target.value;
        updateInstrumentConstraints();
    });

    els.stringCountRange.addEventListener('change', (e) => {
        state.stringCount = parseInt(e.target.value, 10);
        updateTuningPresets();
    });

    els.hintModeSelect.addEventListener('change', (e) => {
        state.hintMode = e.target.value;
        updateTargetHintDisplay();
    });

    els.tuningPresetSelect.addEventListener('change', (e) => {
        state.activeTuningPreset = e.target.value;
        applyTuningPreset();
    });

    els.resetGameBtn.addEventListener('click', () => {
        setGameMode(state.mode);
        showToast("Game Reset", true);
    });

    const modeBtns = document.querySelectorAll('.mode-btn');
    modeBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            modeBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            setGameMode(e.target.dataset.mode);
        });
    });

    document.getElementById('position-lock-toggle').addEventListener('click', togglePositionLock);
    document.getElementById('pos-shift-left').addEventListener('click', () => shiftPositionBox(-1));
    document.getElementById('pos-shift-right').addEventListener('click', () => shiftPositionBox(1));
    document.getElementById('pos-narrow').addEventListener('click', () => resizePositionBox(-1));
    document.getElementById('pos-widen').addEventListener('click', () => resizePositionBox(1));
}

function setGameMode(mode) {
    state.mode = mode;
    state.correctGuesses = 0;
    state.wrongGuesses = 0;
    updateScoreHUD();

    els.toast.className = 'feedback-banner';
    document.querySelectorAll('.note-hit-area').forEach(n => {
        n.classList.remove('found-note', 'position-hint');
    });

    if (els.identifyContainer) els.identifyContainer.classList.add('hidden');

    if (mode === 'free') {
        els.gameStatusText.textContent = "Free Play";
        els.targetNote.textContent = "--";
        state.targetNoteSet = null;
        state.currentTargetObject = null;
        updateTargetHintDisplay();
        els.playedNoteDisplay.textContent = '--';
        state.sequenceTarget = [];
        state.sequencePlayed = [];
        renderSequenceDisplay();
    } else if (mode === 'find') {
        els.gameStatusText.textContent = "Find the Note";
        pickRandomTargetNote();
    } else if (mode === 'scale') {
        els.gameStatusText.textContent = "Find Scale Notes";
        pickRandomScale();
    } else if (mode === 'chord') {
        els.gameStatusText.textContent = "Find Chord Tones";
        pickRandomChord();
    } else if (mode === 'identify-chord') {
        els.gameStatusText.textContent = "Identify Chord";
        if (els.sequenceContainer) els.sequenceContainer.classList.add('hidden');
        if (els.identifyContainer) els.identifyContainer.classList.remove('hidden');
        pickRandomIdentifyTarget(true);
    } else if (mode === 'identify-scale') {
        els.gameStatusText.textContent = "Identify Scale";
        if (els.sequenceContainer) els.sequenceContainer.classList.add('hidden');
        if (els.identifyContainer) els.identifyContainer.classList.remove('hidden');
        pickRandomIdentifyTarget(false);
    }
}

function pickRandomTargetNote() {
    let note;
    if (state.positionLock) {
        const notesInBox = new Set();
        for (let s = 0; s < state.stringCount; s++) {
            for (let f = state.positionMin; f <= state.positionMax; f++) {
                notesInBox.add(getNoteAtFret(state.tuningNotes[s], f).replace(/\d+$/, ''));
            }
        }
        const available = [...notesInBox];
        note = available[Math.floor(Math.random() * available.length)];
    } else {
        note = ALL_NOTES[Math.floor(Math.random() * ALL_NOTES.length)];
    }
    state.targetNoteSet = [note];
    state.currentTargetObject = null;
    els.targetNote.textContent = note;
    els.playedNoteDisplay.textContent = '--';
    state.sequenceTarget = [];
    state.sequencePlayed = [];
    updateTargetHintDisplay();
    renderSequenceDisplay();
    document.querySelectorAll('.note-hit-area').forEach(n => n.classList.remove('found-note'));
}

function pickRandomScale() {
    const keys = Object.keys(SCALES);
    const scale = keys[Math.floor(Math.random() * keys.length)];
    state.targetNoteSet = SCALES[scale].notes;
    state.currentTargetObject = { name: scale, data: SCALES[scale] };
    els.targetNote.textContent = scale;
    els.playedNoteDisplay.textContent = '--';
    state.sequenceTarget = [...SCALES[scale].notes, SCALES[scale].notes[0]];
    state.sequencePlayed = [];
    updateTargetHintDisplay();
    renderSequenceDisplay();
    document.querySelectorAll('.note-hit-area').forEach(n => n.classList.remove('found-note', 'position-hint'));
    if (state.positionLock) applyPositionHints(SCALES[scale].notes);
}

function pickRandomChord() {
    const keys = Object.keys(CHORDS);
    const chord = keys[Math.floor(Math.random() * keys.length)];
    state.targetNoteSet = CHORDS[chord].notes;
    state.currentTargetObject = { name: chord, data: CHORDS[chord] };
    els.targetNote.textContent = chord;
    els.playedNoteDisplay.textContent = '--';
    state.sequenceTarget = [...CHORDS[chord].notes, CHORDS[chord].notes[0]];
    state.sequencePlayed = [];
    updateTargetHintDisplay();
    renderSequenceDisplay();
    document.querySelectorAll('.note-hit-area').forEach(n => n.classList.remove('found-note', 'position-hint'));
    if (state.positionLock) applyPositionHints(CHORDS[chord].notes);
}

function generateIdentifyPath(targetSequence) {
    for (let boxSize = 4; boxSize <= 12; boxSize += 2) {
        for(let attempts = 0; attempts < 50; attempts++) {
            const rootName = targetSequence[0];
            const minF = Math.floor(Math.random() * (state.fretCount - boxSize + 1));
            const maxF = minF + boxSize;
            
            const rootsInBox = [];
            for (let s = 0; s < state.stringCount; s++) {
                for (let f = minF; f <= maxF; f++) {
                    if (getNoteAtFret(state.tuningNotes[s], f).replace(/\d+$/, '') === rootName) {
                         rootsInBox.push({s, f});
                    }
                }
            }
            
            if (rootsInBox.length === 0) continue;
            
            for (const root of rootsInBox) {
                let path = [root];
                let currentS = root.s;
                let currentF = root.f;
                let valid = true;
                
                for (let i = 1; i < targetSequence.length; i++) {
                    const nextNoteClass = targetSequence[i];
                    let candidates = [];
                    
                    for (let ds = 1; ds >= -3; ds--) { 
                        const sCheck = currentS + ds;
                        if (sCheck < 0 || sCheck >= state.stringCount) continue;
                        
                        for (let fCheck = minF; fCheck <= maxF; fCheck++) {
                            if (getNoteAtFret(state.tuningNotes[sCheck], fCheck).replace(/\d+$/, '') === nextNoteClass) {
                                candidates.push({s: sCheck, f: fCheck, dist: Math.abs(ds)*2 + Math.abs(fCheck - currentF)});
                            }
                        }
                    }
                    
                    if (candidates.length > 0) {
                        candidates.sort((a,b) => a.dist - b.dist);
                        path.push({ s: candidates[0].s, f: candidates[0].f });
                        currentS = candidates[0].s;
                        currentF = candidates[0].f;
                    } else {
                        valid = false;
                        break;
                    }
                }
                
                if (valid) return path;
            }
        }
    }
    return [];
}

function pickRandomIdentifyTarget(isChord) {
    const dictionary = isChord ? CHORDS : SCALES;
    const keys = Object.keys(dictionary);
    const targetName = keys[Math.floor(Math.random() * keys.length)];
    const targetNotes = dictionary[targetName].notes;

    els.targetNote.textContent = '???';
    els.playedNoteDisplay.textContent = '--';
    state.currentTargetObject = { name: targetName, data: dictionary[targetName] };
    state.identifyTargetName = targetName;
    state.identifyPath = [];
    updateTargetHintDisplay();

    document.querySelectorAll('.note-hit-area').forEach(n => n.classList.remove('found-note', 'position-hint'));

    if (state.positionLock) {
        // Highlight only notes within the position box
        const positions = getNotesInPosition(targetNotes, state.positionMin, state.positionMax);
        state.identifyPath = positions;
        if (positions.length > 0) {
            positions.forEach(pos => {
                const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
                if (hit) hit.classList.add('found-note');
            });
        } else {
            showToast("No notes found in position. Shift the box.", false);
        }
    } else {
        const sequence = isChord ? [...targetNotes] : [...targetNotes, targetNotes[0]];
        const path = generateIdentifyPath(sequence);

        if (path.length > 0) {
            state.identifyPath = path;
            path.forEach(pos => {
                const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
                if (hit) hit.classList.add('found-note');
            });
        } else {
            // Fallback highlighting if path computation completely breaks
            for (let s = 0; s < state.stringCount; s++) {
                const openNote = state.tuningNotes[s];
                for (let f = 0; f <= state.fretCount; f++) {
                    const playedNote = getNoteAtFret(openNote, f);
                    const noteClass = playedNote.replace(/\d+$/, '');
                    if (targetNotes.includes(noteClass)) {
                        const hit = document.getElementById(`note-s${s}-f${f}`);
                        if (hit) hit.classList.add('found-note');
                    }
                }
            }
        }
    }

    generateIdentifyOptions(targetName, isChord);
}

function generateIdentifyOptions(correctName, isChord) {
    if (!els.identifyOptions) return;
    els.identifyOptions.innerHTML = '';
    const options = [correctName];
    const dictionary = isChord ? CHORDS : SCALES;
    const allDictKeys = Object.keys(dictionary);
    
    while(options.length < 4) {
        const rand = allDictKeys[Math.floor(Math.random() * allDictKeys.length)];
        if (!options.includes(rand)) {
            options.push(rand);
        }
    }

    options.sort(() => Math.random() - 0.5);

    options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'identify-btn';
        btn.textContent = opt;
        btn.onclick = () => handleIdentifyGuess(opt, correctName, btn);
        els.identifyOptions.appendChild(btn);
    });
}

function handleIdentifyGuess(guessed, correct, btn) {
    if (btn.classList.contains('wrong-choice') || btn.classList.contains('correct-choice')) return;

    if (guessed === correct) {
        btn.classList.add('correct-choice');
        state.correctGuesses++;
        updateScoreHUD();
        showToast("Correct!", true);
        els.targetNote.textContent = correct;
        
        // Lock other buttons
        const allBtns = els.identifyOptions.querySelectorAll('.identify-btn');
        allBtns.forEach(b => { if(b !== btn) b.style.opacity = '0.5'; });

        setTimeout(() => pickRandomIdentifyTarget(state.mode === 'identify-chord'), 1500);
    } else {
        btn.classList.add('wrong-choice');
        state.wrongGuesses++;
        updateScoreHUD();
        showToast("Incorrect, try again.", false);
    }
}

function updateTargetHintDisplay() {
    if (!state.currentTargetObject) {
        els.targetHint.textContent = '';
        return;
    }
    const data = state.currentTargetObject.data;
    if (state.hintMode === 'none') {
        els.targetHint.textContent = '';
    } else if (state.hintMode === 'notes') {
        els.targetHint.textContent = data.notes.join(' - ');
    } else if (state.hintMode === 'degrees') {
        els.targetHint.textContent = data.degrees.join(' - ');
    } else if (state.hintMode === 'both') {
        const both = data.notes.map((n, i) => `${n} [${data.degrees[i]}]`);
        els.targetHint.textContent = both.join(' - ');
    }
}

function showToast(msg, isSuccess) {
    els.toast.className = `feedback-banner show ${isSuccess ? 'success' : 'error'}`;
    els.toast.querySelector('.toast-message').textContent = msg;
    els.toast.querySelector('.toast-icon').textContent = isSuccess ? '✨' : '❌';
}

function updateScoreHUD() {
    const total = state.correctGuesses + state.wrongGuesses;
    const percent = total === 0 ? '--' : Math.round((state.correctGuesses / total) * 100);
    els.scoreRight.textContent = state.correctGuesses;
    els.scoreWrong.textContent = state.wrongGuesses;
    els.scorePercent.textContent = percent;
}

function renderSequenceDisplay() {
    if (!els.sequenceContainer) return;

    if (state.mode === 'free' || state.mode === 'find') {
        els.sequenceContainer.classList.add('hidden');
        return;
    }
    
    els.sequenceContainer.classList.remove('hidden');
    els.sequenceDisplay.innerHTML = '';

    state.sequencePlayed.forEach((guess, idx) => {
        const span = document.createElement('span');
        span.className = `seq-note ${guess.correct ? 'seq-correct' : 'seq-wrong'}`;
        span.textContent = guess.note;
        els.sequenceDisplay.appendChild(span);
        
        // Add dash between
        if (idx < state.sequencePlayed.length - 1) {
            const dash = document.createElement('span');
            dash.className = 'seq-dash';
            dash.textContent = ' - ';
            els.sequenceDisplay.appendChild(dash);
        }
    });
}

function updateInstrumentConstraints() {
    const inst = INSTRUMENT_PRESETS[state.instrument];
    
    // Update string select options
    els.stringCountRange.innerHTML = '';
    for (let i = inst.minStrings; i <= inst.maxStrings; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = i;
        els.stringCountRange.appendChild(option);
    }
    
    // Attempt to keep same string count or clamp
    let currentStrings = state.stringCount;
    if (currentStrings < inst.minStrings) currentStrings = inst.minStrings;
    if (currentStrings > inst.maxStrings) currentStrings = inst.maxStrings;

    state.stringCount = currentStrings;
    els.stringCountRange.value = state.stringCount;
    
    updateTuningPresets();
}

function updateTuningPresets() {
    const presets = INSTRUMENT_PRESETS[state.instrument].tunings[state.stringCount];
    els.tuningPresetSelect.innerHTML = '';

    if (!presets) {
        // Fallback or custom only
        const opt = document.createElement('option');
        opt.value = 'custom';
        opt.textContent = 'Custom';
        els.tuningPresetSelect.appendChild(opt);
        // Default to a basic standard approximation
        state.activeTuningPreset = 'custom';
        generateFallbackTuning();
    } else {
        const presetKeys = Object.keys(presets);
        presetKeys.forEach(key => {
            const opt = document.createElement('option');
            opt.value = key;
            opt.textContent = presets[key].name;
            els.tuningPresetSelect.appendChild(opt);
        });

        // Select 'std_0' if available, else first
        state.activeTuningPreset = presets['std_0'] ? 'std_0' : presetKeys[0];
        els.tuningPresetSelect.value = state.activeTuningPreset;
        applyTuningPreset();
    }
}

function applyTuningPreset() {
    if (state.activeTuningPreset === 'custom') return;
    const presetData = INSTRUMENT_PRESETS[state.instrument].tunings[state.stringCount][state.activeTuningPreset];
    // Copy the notes
    state.tuningNotes = [...presetData.notes];
    renderStringEditor();
    renderFretboard();
}

function generateFallbackTuning() {
    // Basic fallback if preset doesn't exist for chosen string config
    // We can expand this later
    state.tuningNotes = [];
    for (let i = 0; i < state.stringCount; i++) {
        state.tuningNotes.push("E2"); // Dummy notes
    }
    renderStringEditor();
    renderFretboard();
}

function renderStringEditor() {
    els.stringTuningsList.innerHTML = '';
    state.tuningNotes.forEach((note, index) => {
        const row = document.createElement('div');
        row.className = 'string-tune-row';

        const label = document.createElement('span');
        label.className = 'string-idx';
        label.textContent = index + 1;

        const controls = document.createElement('div');
        controls.className = 'tune-controls';

        const downBtn = document.createElement('button');
        downBtn.className = 'tune-btn seq-wrong'; // Quick reuse for red
        downBtn.textContent = '-';
        downBtn.onclick = () => tuneString(index, -1);

        const currentNote = document.createElement('span');
        currentNote.className = 'string-note-display';
        currentNote.textContent = note;

        const upBtn = document.createElement('button');
        upBtn.className = 'tune-btn seq-correct'; // Quick reuse for green
        upBtn.textContent = '+';
        upBtn.onclick = () => tuneString(index, 1);

        controls.appendChild(downBtn);
        controls.appendChild(currentNote);
        controls.appendChild(upBtn);

        row.appendChild(label);
        row.appendChild(controls);

        els.stringTuningsList.appendChild(row);
    });
}

function tuneString(stringIndex, delta) {
    const current = state.tuningNotes[stringIndex];
    state.tuningNotes[stringIndex] = getNoteAtFret(current, delta);
    
    if (![...els.tuningPresetSelect.options].some(o => o.value === 'custom')) {
        const opt = document.createElement('option');
        opt.value = 'custom';
        opt.textContent = 'Custom';
        els.tuningPresetSelect.appendChild(opt);
    }
    
    els.tuningPresetSelect.value = 'custom';
    state.activeTuningPreset = 'custom';

    renderStringEditor();
    renderFretboard();
}

// ALL_NOTES and getNoteAtFret moved to top

function noteToFrequency(noteStr) {
    const match = noteStr.match(/^([A-G]#?)(\d)$/);
    if (!match) return 0;
    const noteIndex = ALL_NOTES.indexOf(match[1]);
    const octave = parseInt(match[2], 10);
    const absoluteIndex = octave * 12 + noteIndex;
    const a4Absolute = 4 * 12 + ALL_NOTES.indexOf("A");
    const halfStepsFromA4 = absoluteIndex - a4Absolute;
    return 440 * Math.pow(2, halfStepsFromA4 / 12);
}

function playNoteAudio(noteStr) {
    if (!state.audioEnabled) return;

    if (!state.audioCtx) {
        state.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (state.audioCtx.state === 'suspended') {
        state.audioCtx.resume();
    }

    const freq = noteToFrequency(noteStr);
    const actx = state.audioCtx;

    const osc = actx.createOscillator();
    const gainNode = actx.createGain();
    const filter = actx.createBiquadFilter();

    // Plucked string approximation
    osc.type = 'triangle'; // triangle has some rich harmonics but softer than sawtooth
    osc.frequency.setValueAtTime(freq, actx.currentTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, actx.currentTime); // dull the initial pluck slightly
    filter.frequency.exponentialRampToValueAtTime(800, actx.currentTime + 1.5);

    // Envelope
    gainNode.gain.setValueAtTime(0, actx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.8, actx.currentTime + 0.05); // sharp attack
    gainNode.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 2.5); // long decay

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(actx.destination);

    osc.start();
    osc.stop(actx.currentTime + 2.6);
}

function handleFretClick(stringIndex, fretIndex) {
    const openNote = state.tuningNotes[stringIndex];
    const playedNote = getNoteAtFret(openNote, fretIndex);
    const noteClass = playedNote.replace(/\d+$/, ''); // Strip octave

    playNoteAudio(playedNote);

    // Position lock: block out-of-box clicks in active game modes
    if (state.positionLock && state.mode !== 'free' && state.mode !== 'identify-chord' && state.mode !== 'identify-scale') {
        if (fretIndex < state.positionMin || fretIndex > state.positionMax) {
            showToast("Stay in position!", false);
            return;
        }
    }

    // Obscure played note name in identify modes to prevent cheap cheating
    if (state.mode === 'identify-chord' || state.mode === 'identify-scale') {
        els.playedNoteDisplay.textContent = '???';
    } else {
        els.playedNoteDisplay.textContent = playedNote;
    }

    // Highlight the fret visually temporarily
    const targetId = `note-s${stringIndex}-f${fretIndex}`;
    const hitElement = document.getElementById(targetId);
    if (hitElement) {
        hitElement.classList.add('playing');

        setTimeout(() => {
            hitElement.classList.remove('playing');
        }, 800);

        // Game Evaluation
        if (state.mode === 'find' && state.targetNoteSet) {
            if (state.targetNoteSet.includes(noteClass)) {
                // Correct match!
                if (!hitElement.classList.contains('found-note')) {
                    hitElement.classList.add('found-note');
                    state.correctGuesses++;
                    updateScoreHUD();

                    showToast("Great!", true);
                    setTimeout(() => pickRandomTargetNote(), 600);
                }
            } else {
                // Missed!
                showToast("Try again!", false);
                state.wrongGuesses++;
                updateScoreHUD();
            }
        } 
        else if ((state.mode === 'scale' || state.mode === 'chord') && state.sequenceTarget.length > 0) {
            const correctNotesSoFar = state.sequencePlayed.filter(g => g.correct).length;
            if (correctNotesSoFar >= state.sequenceTarget.length) return; // Sequence done, waiting async
            
            const expectedNote = state.sequenceTarget[correctNotesSoFar];

            if (noteClass === expectedNote) {
                // Remove lingering wrong note if it exists
                if (state.sequencePlayed.length > 0 && !state.sequencePlayed[state.sequencePlayed.length - 1].correct) {
                    state.sequencePlayed.pop();
                }
                
                state.sequencePlayed.push({ note: noteClass, correct: true });
                state.correctGuesses++;
                updateScoreHUD();
                
                if (!hitElement.classList.contains('found-note')) {
                    hitElement.classList.remove('position-hint');
                    hitElement.classList.add('found-note');
                }

                if (correctNotesSoFar + 1 >= state.sequenceTarget.length) {
                    showToast("Sequence Complete!", true);
                    renderSequenceDisplay();
                    setTimeout(() => {
                        if (state.mode === 'scale') pickRandomScale();
                        else pickRandomChord();
                    }, 2000); // Linger final state
                } else {
                    showToast("Correct Note!", true);
                    renderSequenceDisplay();
                }
            } else {
                // Replace lingering wrong note instead of racking up
                if (state.sequencePlayed.length > 0 && !state.sequencePlayed[state.sequencePlayed.length - 1].correct) {
                    state.sequencePlayed[state.sequencePlayed.length - 1].note = noteClass;
                } else {
                    state.sequencePlayed.push({ note: noteClass, correct: false });
                }
                
                state.wrongGuesses++;
                updateScoreHUD();
                showToast("Try again!", false);
                renderSequenceDisplay();
            }
        }
    }
}

function renderFretboard() {
    const stringSpacing = 35;
    const height = (state.stringCount * stringSpacing) + 20;
    els.fretboard.style.height = `${height}px`;
    els.fretboard.innerHTML = '';

    const totalFrets = state.fretCount;

    // 1. Render Frets (Background vertical lines)
    for (let f = 0; f <= totalFrets; f++) {
        const fretLine = document.createElement('div');
        fretLine.className = f === 0 ? 'nut-line' : 'fret-line';
        fretLine.id = `fret-col-${f}`;

        // Apply position box classes if position lock is active
        if (state.positionLock && f >= state.positionMin && f <= state.positionMax) {
            fretLine.classList.add('in-position');
            if (f === state.positionMin) fretLine.classList.add('position-start');
            if (f === state.positionMax) fretLine.classList.add('position-end');
        }

        els.fretboard.appendChild(fretLine);

        // Fret width calculation
        const baseWidth = 80;
        const actualWidth = f === 0 ? 40 : baseWidth * Math.pow(0.94, f);
        fretLine.style.width = `${actualWidth}px`;
        fretLine.style.flexShrink = "0";

        // Add fret markers (dots)
        if ([3, 5, 7, 9, 15, 17, 19, 21].includes(f)) {
            const dot = document.createElement('div');
            dot.className = 'fret-dot single-dot';
            fretLine.appendChild(dot);
        } else if ([12, 24].includes(f)) {
            const dotContainer = document.createElement('div');
            dotContainer.className = 'fret-dot double-dot';
            dotContainer.innerHTML = '<div class="dot"></div><div class="dot"></div>';
            fretLine.appendChild(dotContainer);
        }

        // Create interactive string intersections within this fret col
        const intersections = document.createElement('div');
        intersections.className = 'fret-intersections';

        for (let s = 0; s < state.stringCount; s++) {
            const hitArea = document.createElement('div');
            hitArea.className = 'note-hit-area';
            hitArea.id = `note-s${s}-f${f}`;

            // Interaction
            hitArea.addEventListener('mousedown', () => handleFretClick(s, f));

            intersections.appendChild(hitArea);
        }
        fretLine.appendChild(intersections);

        // Render Fret Number Label at bottom
        const label = document.createElement('div');
        label.className = 'fret-number';
        label.textContent = f;
        fretLine.appendChild(label);
    }

    // 2. Render Strings (Horizontal lines overlay)
    const stringsContainer = document.createElement('div');
    stringsContainer.className = 'strings-container';

    for (let s = 0; s < state.stringCount; s++) {
        const strLine = document.createElement('div');
        strLine.className = 'string-line';

        // Thickness logic: visually, top string (idx 0) is thinnest, bottom is thickest
        const invertedIdx = state.stringCount - 1 - s;
        const thickness = 1 + (invertedIdx * 0.7);
        strLine.style.height = `${thickness}px`;

        stringsContainer.appendChild(strLine);
    }
    els.fretboard.appendChild(stringsContainer);
    
    // Reapply passive highlights if in identify mode
    if (state.mode === 'identify-chord' || state.mode === 'identify-scale') {
        if (state.identifyPath && state.identifyPath.length > 0) {
            state.identifyPath.forEach(pos => {
                const hit = document.getElementById(`note-s${pos.s}-f${pos.f}`);
                if (hit) hit.classList.add('found-note');
            });
        }
    }
}

// Start app
init();
