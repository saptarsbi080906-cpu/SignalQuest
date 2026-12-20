import confetti from 'canvas-confetti';

export function fireCelebration(reduceMotion: boolean, accentHex = '#22d3ee'): void {
  if (reduceMotion) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  confetti({
    particleCount: 70,
    spread: 68,
    origin: { y: 0.62 },
    colors: [accentHex, '#34d399', '#fbbf24', '#f8fafc'],
    disableForReducedMotion: true,
  });
}
