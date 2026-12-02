// All sound is synthesised with the Web Audio API: short oscillator blips, no audio files.
// The context is created on the first player gesture, so autoplay rules never block it.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** One short tone: a frequency that slides to another over `seconds`, then stops. */
  function blip(from, to, seconds, type, when = 0) {
    if (!ensure() || context.state === 'suspended') {
      context?.resume().catch(() => {});
      if (!context || context.state === 'suspended') return;
    }
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(0.9, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  return {
    /** Call from any key or pointer handler so sound is allowed from then on. */
    unlock() {
      ensure();
      context?.resume().catch(() => {});
    },
    /** Absorb: the pitch climbs with the streak, so a hot streak sounds hot. */
    absorb(streak) {
      const base = 420 + Math.min(streak, 8) * 55;
      blip(base, base * 1.6, 0.12, 'sine');
    },
    flip() {
      blip(300, 620, 0.07, 'triangle');
    },
    shard() {
      blip(880, 1320, 0.14, 'sine');
      blip(1320, 1760, 0.14, 'sine', 0.07);
    },
    heart() {
      blip(523, 523, 0.1, 'sine');
      blip(659, 659, 0.1, 'sine', 0.1);
      blip(784, 784, 0.18, 'sine', 0.2);
    },
    /** Wrong colour: a low buzz the player cannot miss. */
    hit() {
      blip(220, 55, 0.35, 'sawtooth');
    },
    wave() {
      blip(392, 392, 0.1, 'triangle');
      blip(523, 523, 0.1, 'triangle', 0.09);
      blip(659, 784, 0.16, 'triangle', 0.18);
    },
    over() {
      blip(392, 392, 0.16, 'triangle');
      blip(330, 330, 0.16, 'triangle', 0.16);
      blip(262, 196, 0.34, 'triangle', 0.32);
    },
  };
}
