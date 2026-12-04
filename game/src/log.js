// Astral Atlas — the survey log.
// One job: remember what the pilot found, in order, and hand the newest
// entries to the HUD. The log is the game's memory of its own discoveries.

export function makeLog() {
  return { entries: [], total: 0 };
}

// kind: 'info' | 'discovery' | 'danger' | 'money' | 'system'
export function addLog(log, text, kind = 'info') {
  log.entries.push({ text, kind, at: log.total });
  log.total += 1;
  if (log.entries.length > 40) log.entries.shift();
}

// The last n entries, oldest first, for the HUD panel.
export function recentLog(log, n = 5) {
  return log.entries.slice(-n);
}
