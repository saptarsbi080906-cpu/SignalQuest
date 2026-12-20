import { Howl, Howler } from 'howler';

type SoundKey = 'click' | 'correct' | 'wrong' | 'hint' | 'levelClear' | 'bossHit';

/** Synthesizes a mono 16-bit PCM WAV as a base64 data URI for reliable offline Howler playback. */
function makeToneWavDataUri(
  notes: Array<{ freq: number; durationMs: number; gain?: number; type?: 'sine' | 'triangle' }>
): string {
  const sampleRate = 22050;
  const segments = notes.map((n) => Math.floor((sampleRate * n.durationMs) / 1000));
  const totalSamples = segments.reduce((a, b) => a + b, 0);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let cursor = 0;
  notes.forEach((n, idx) => {
    const count = segments[idx];
    const amp = (n.gain ?? 0.25) * 32767;
    const attack = Math.min(200, Math.floor(count * 0.1));
    const release = Math.min(600, Math.floor(count * 0.35));

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;
      const raw =
        n.type === 'triangle'
          ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * n.freq * t))
          : Math.sin(2 * Math.PI * n.freq * t);

      let env = 1;
      if (i < attack) env = i / Math.max(1, attack);
      else if (i > count - release) env = (count - i) / Math.max(1, release);

      const sample = Math.max(-32767, Math.min(32767, Math.round(raw * amp * env)));
      view.setInt16(44 + cursor * 2, sample, true);
      cursor += 1;
    }
  });

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

let bank: Partial<Record<SoundKey, Howl>> | null = null;

function getBank(): Partial<Record<SoundKey, Howl>> {
  if (bank) return bank;
  bank = {
    click: new Howl({
      src: [makeToneWavDataUri([{ freq: 520, durationMs: 45, gain: 0.12 }])],
      format: ['wav'],
    }),
    correct: new Howl({
      src: [
        makeToneWavDataUri([
          { freq: 523.25, durationMs: 85, gain: 0.18 },
          { freq: 659.25, durationMs: 110, gain: 0.18 },
        ]),
      ],
      format: ['wav'],
    }),
    wrong: new Howl({
      src: [
        makeToneWavDataUri([
          { freq: 220, durationMs: 110, gain: 0.16, type: 'triangle' },
          { freq: 185, durationMs: 150, gain: 0.16, type: 'triangle' },
        ]),
      ],
      format: ['wav'],
    }),
    hint: new Howl({
      src: [makeToneWavDataUri([{ freq: 698.46, durationMs: 90, gain: 0.14 }])],
      format: ['wav'],
    }),
    bossHit: new Howl({
      src: [
        makeToneWavDataUri([
          { freq: 392, durationMs: 70, gain: 0.2, type: 'triangle' },
          { freq: 587.33, durationMs: 130, gain: 0.2 },
        ]),
      ],
      format: ['wav'],
    }),
    levelClear: new Howl({
      src: [
        makeToneWavDataUri([
          { freq: 523.25, durationMs: 90, gain: 0.18 },
          { freq: 659.25, durationMs: 90, gain: 0.18 },
          { freq: 783.99, durationMs: 90, gain: 0.18 },
          { freq: 1046.5, durationMs: 220, gain: 0.22 },
        ]),
      ],
      format: ['wav'],
    }),
  };
  return bank;
}

export function playSound(key: SoundKey, muted: boolean): void {
  if (muted) return;
  try {
    Howler.mute(false);
    getBank()[key]?.play();
  } catch {
    // Ignore audio context blocks gracefully.
  }
}
