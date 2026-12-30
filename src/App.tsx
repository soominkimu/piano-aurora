import { useState } from 'react';
import { chordSymbol } from './audio/chords';
import { useAudio } from './audio/useAudio';
import { Keyboard } from './components/Keyboard';
import { Staff } from './components/Staff';
import { Visualizer } from './components/Visualizer';
import { moodStyle } from './types';

const SCORE_KEY = 'piano-aurora-show-score';
const savedShowScore = () => {
  try { return localStorage.getItem(SCORE_KEY) !== 'no'; } catch { return true; }
};

export function App() {
  const { snapshot, running, error, start, stop } = useAudio();
  const [showScore, setShowScore] = useState(savedShowScore);
  const style = moodStyle[snapshot.mood];
  const flats = snapshot.usesFlats;
  const chord = snapshot.chord ? chordSymbol(snapshot.chord, flats) : '';
  const details = snapshot.mood === 'listening'
    ? 'Play a few bars, or try a demo'
    : `${snapshot.keyName} · ${Math.round(snapshot.bpm)} BPM`;
  // Newest chords matter most, so keep only the last few on the single line.
  const recent = snapshot.progression.slice(-4).map((c) => chordSymbol(c, flats)).join(' → ');

  const toggleScore = () => {
    setShowScore(!showScore);
    try { localStorage.setItem(SCORE_KEY, showScore ? 'no' : 'yes'); } catch { /* private browsing */ }
  };

  return (
    <main className="app" style={{ backgroundColor: style.bg }}>
      <header>
        <h1>
          <span aria-hidden="true">{style.face}</span> {style.label}
          {chord && <span className="chord">{chord}</span>}
        </h1>
        <p>{details}{recent && ` · ${recent}`}</p>
      </header>
      <Visualizer snapshot={snapshot} running={running} />
      <Keyboard snapshot={snapshot} running={running} />
      {/* Hidden rather than removed, so the score keeps being written. */}
      <div className="score" hidden={!showScore}>
        <Staff snapshot={snapshot} running={running} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <nav>
        {running
          ? <button className="primary" onClick={stop}>■ Stop</button>
          : <button className="primary" onClick={() => void start({ kind: 'mic' })}>🎤 Mic</button>}
        <button aria-label="Playful demo" onClick={() => void start({ kind: 'demo', name: 'playful' })}>Fun</button>
        <button aria-label="Melancholy demo" onClick={() => void start({ kind: 'demo', name: 'melancholy' })}>Sad</button>
        <button aria-label="Chord demo" onClick={() => void start({ kind: 'demo', name: 'chords' })}>Chord</button>
        <label className="file">
          File
          <input type="file" accept="audio/*" aria-label="Play a recording" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void start({ kind: 'file', file });
            e.target.value = '';
          }} />
        </label>
        <button className={showScore ? 'on' : ''} aria-pressed={showScore} aria-label="Show sheet music" onClick={toggleScore}>♫ Score</button>
      </nav>
    </main>
  );
}
