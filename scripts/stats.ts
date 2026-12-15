export function stats(samples: (number | null)[]) {
  const measured = samples.filter((n) => n !== null).sort((a, b) => a - b);
  const n = measured.length;
  return {
    successful: n,
    failed: samples.length - n,
    median_ms: n
      ? (measured[Math.floor((n - 1) / 2)] + measured[Math.floor(n / 2)]) / 2
      : null,
    p95_ms: n ? measured[Math.ceil(0.95 * n) - 1] : null,
  };
}
