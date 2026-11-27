// All sound is synthesised with WebAudio: short oscillator blips, no audio files
// and no network. The context is created lazily on the first user gesture, so a
// page that only stages a screenshot stays silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  /** One note: an oscillator that slides from `from` Hz to `to` Hz over `seconds`. */
  function blip(from, to, seconds, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      blip(280, 620, 0.16, 'sine', 0.16);
    },
    doubleJump() {
      blip(420, 880, 0.14, 'sine', 0.14);
    },
    dash() {
      blip(700, 180, 0.18, 'sawtooth', 0.08);
    },
    corn() {
      blip(880, 1320, 0.1, 'triangle', 0.16);
    },
    feather() {
      blip(660, 990, 0.12, 'triangle', 0.16);
      setTimeout(() => blip(990, 1320, 0.12, 'triangle', 0.14), 90);
    },
    pie() {
      blip(523, 784, 0.14, 'triangle', 0.16);
      setTimeout(() => blip(784, 1046, 0.16, 'triangle', 0.16), 110);
    },
    hit() {
      blip(220, 60, 0.28, 'sawtooth', 0.2);
    },
    caught() {
      blip(392, 98, 0.7, 'sawtooth', 0.18);
      setTimeout(() => blip(311, 82, 0.7, 'sawtooth', 0.16), 180);
    },
    escaped() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((note, index) => {
        setTimeout(() => blip(note, note, 0.22, 'triangle', 0.18), index * 130);
      });
    },
    zone() {
      blip(440, 660, 0.2, 'sine', 0.12);
    },
  };
}
