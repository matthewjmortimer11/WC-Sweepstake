/* Riffpop guest application. See README.md. */
export function normalizeMixer(input) {
  const settings = input && typeof input == "object" ? input : {};
  return {
    volume:
      typeof settings.volume == "number" && Number.isFinite(settings.volume)
        ? Math.max(0, Math.min(100, Math.round(settings.volume)))
        : 100,
    correct: settings.correct !== false,
    pass: settings.pass !== false,
    tick: settings.tick !== false,
    end: settings.end !== false,
  };
}
