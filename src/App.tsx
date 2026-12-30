import { chordName, chordSymbol } from './audio/chords';
import { useAudio } from './audio/useAudio';
import { Keyboard } from './components/Keyboard';
import { Staff } from './components/Staff';
import { Visualizer } from './components/Visualizer';
import { moodStyle } from './types';

export function App() {
  const { snapshot, running, error, start, stop } = useAudio();
  const style = moodStyle[snapshot.mood];
  const details = snapshot.mood === 'listening'
    ? 'Play a few bars, or try a demo'
    : `Key: ${snapshot.keyName} · about ${Math.round(snapshot.bpm)} BPM · ${Math.round(snapshot.confidence * 100)}% match`;

  const flats = snapshot.usesFlats;

  return (
    <main className="app" style={{ backgroundColor: style.bg }}>
      <header>
        <h1>{style.label}</h1>
        <p>{details}</p>
        <p className="chord">{snapshot.chord ? chordName(snapshot.chord, flats) : '\u00a0'}</p>
        <p>{snapshot.progression.map((c) => chordSymbol(c, flats)).join('  →  ')}</p>
      </header>
      <Visualizer snapshot={snapshot} running={running} />
      <Keyboard snapshot={snapshot} running={running} />
      <Staff snapshot={snapshot} running={running} />
      {error && <p className="error" role="alert">{error}</p>}
      <nav>
        {running
          ? <button className="primary" onClick={stop}>Stop</button>
          : <button className="primary" onClick={() => void start({ kind: 'mic' })}>Use microphone</button>}
        <button onClick={() => void start({ kind: 'demo', name: 'playful' })}>Playful demo</button>
        <button onClick={() => void start({ kind: 'demo', name: 'melancholy' })}>Melancholy demo</button>
        <button onClick={() => void start({ kind: 'demo', name: 'chords' })}>Chord demo</button>
        <label className="file">
          Play a recording
          <input type="file" accept="audio/*" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void start({ kind: 'file', file });
            e.target.value = '';
          }} />
        </label>
      </nav>
    </main>
  );
}
