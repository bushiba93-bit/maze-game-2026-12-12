// Every sound is synthesized with WebAudio — no files, no network.
// A soft plucked scale for pickups, a low thud for trouble, a small
// fanfare for an opened gate, and a quiet garden pad underneath.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let padTimer = null;
  let scaleStep = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    ctx = new Factory();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startPad();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.18, delay = 0, slideTo = null) {
    if (!ensure() || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function startPad() {
    const chords = [[220, 277.18, 329.63], [174.61, 220, 261.63], [196, 246.94, 293.66], [164.81, 220, 329.63]];
    let chord = 0;
    const playChord = () => {
      if (!muted) {
        for (const freq of chords[chord % chords.length]) {
          tone(freq, 4.6, 'triangle', 0.028);
        }
      }
      chord++;
    };
    playChord();
    padTimer = window.setInterval(playChord, 4200);
  }

  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    gem() {
      tone(SCALE[scaleStep % SCALE.length], 0.22, 'sine', 0.14);
      scaleStep++;
    },
    key() {
      tone(659.25, 0.3, 'triangle', 0.2);
      tone(987.77, 0.42, 'triangle', 0.2, 0.09);
      tone(1318.5, 0.55, 'sine', 0.14, 0.18);
    },
    pickup() { tone(440, 0.25, 'triangle', 0.16, 0, 660); },
    hurt() {
      tone(160, 0.32, 'sawtooth', 0.16, 0, 82);
      tone(90, 0.4, 'sine', 0.22);
    },
    flare() { tone(320, 0.7, 'sine', 0.16, 0, 1280); },
    unlock() {
      [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.5, 'triangle', 0.18, i * 0.11));
    },
    clear() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.65, 'triangle', 0.19, i * 0.13));
    },
    over() {
      [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.7, 'triangle', 0.17, i * 0.2));
    },
    click() { tone(740, 0.08, 'sine', 0.08); },
    stop() { if (padTimer) window.clearInterval(padTimer); },
  };
}
