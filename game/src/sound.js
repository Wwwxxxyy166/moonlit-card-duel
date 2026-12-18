// Tiny WebAudio chimes, synthesized in code — no audio files, no network.
// The context is created on the first user gesture, as browsers require.
let context = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(frequency, start, length, type = 'sine', gain = 0.08) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(gain, start);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(envelope).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

const MELODIES = {
  play: [523, 784],
  attack: [220, 147],
  hurt: [196, 131],
  heal: [659, 880, 1047],
  chain: [784, 988, 1319],
  turn: [440, 554],
  win: [523, 659, 784, 1047, 1319],
  loss: [392, 330, 262, 196],
};

export function playSound(name) {
  if (muted || !MELODIES[name]) return;
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') context.resume();
    const now = context.currentTime;
    MELODIES[name].forEach((frequency, i) => {
      tone(frequency, now + i * 0.09, 0.22, name === 'attack' ? 'triangle' : 'sine');
    });
  } catch {
    // Sound is decoration; a silent duel is still a duel.
  }
}
