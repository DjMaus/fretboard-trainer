# Fretboard Master Trainer

Fretboard Master is an interactive, dynamic web application designed to help guitar and bass players master notes, scales, and chords across the fretboard. Whether you play a standard 4-string bass, a 9-string extended range guitar, or anything in between, you can visualize the neck mapped mathematically to standard, dropped, or custom tunings.

## Features
- **Dynamic Fretboard Rendering:** Automatically scales to support Guitar (6-9 strings) and Bass (4-7 strings), rendering proportionate string thicknesses for visual realism.
- **Advanced Tuning Engine:** Programmatically calculates tunings up to 2 full steps down (Standard, D Standard, C Standard, Drop D, Drop C) and includes a string editor for custom pitch adjustments.
- **Web Audio Synthesizer:** Features an autonomous synthesized audio engine built on the Web Audio API that mathematically emulates plucked string frequencies based on the tuning.
- **Practice Modes:**
  - **Free Play:** Explore the fretboard naturally.
  - **Find Note:** Challenges you to locate a randomized note class across the entire neck.
  - **Scale & Chord Sequences:** Generates an ordered sequence through scales or chords (up to the octave), providing interval degree hints and maintaining a visual tracking journal of your correct and incorrect guesses.

## Installation & Usage
This is a lightweight vanilla web application. There are no heavy build tools or package managers required.
1. Clone the repository to your local machine.
2. Simply open `index.html` in any modern web browser to start using the app!

## Future Roadmap
While the application currently supports robust foundational mechanics, the following features are planned for future updates:

- **Chord/Scale Identification Game:** A reverse-lookup mode where the fretboard displays a scattering of notes (or plays a sequence), and the user must identify the root name of the chord or scale.
- **Ear Training/Dictation Practice:** The app plays a customized note, interval, or chord audio sequence, and you must replicate it on the fretboard blindly based solely on pitch.
- **Expanded Theory Library:** Deepen the dictionary to support Harmonic Minor, Melodic Minor, Lydian, altered chords, and exotic scales.
- **Fretboard Positional Practice (CAGED):** Confine the scale/chord practicing strictly to specific neck boxes (e.g., 5th fret to 8th fret), encouraging vertical scale mastery.
- **Tone Enhancements:** Apply distortion profiles, chorus, delay, or realistic sample-based sound fonts to substitute the Web Audio engine tones. 
- **MIDI Input Support:** Support connecting a physical MIDI hardware controller or fretboard to feed input guesses into the game instead of clicking.
