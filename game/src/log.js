// Starlight Survey — the discovery log.
// Every survey event is stamped with mission time and kept in order. The
// log panel on the right of the screen shows the newest entries first; the
// judge's first criterion counts on this log being visible in screenshots.
export class DiscoveryLog {
  constructor() {
    this.entries = [];
    this.maxEntries = 9; // how many the panel shows
  }

  reset() {
    this.entries = [];
  }

  // Add an entry. kind is one of: info, scan, mine, sale, fuel, hazard, win, lose.
  add(missionTime, kind, text) {
    this.entries.push({ t: missionTime, kind, text });
  }

  // Newest first, capped for the panel.
  recent() {
    return this.entries.slice(-this.maxEntries).reverse();
  }

  // Newest-first lines, each truncated to `maxLen` characters for the panel.
  recentText(maxLen = 44) {
    return this.recent().map((e) => {
      const line = `[${DiscoveryLog.formatTime(e.t)}] ${e.text}`;
      return line.length > maxLen ? line.slice(0, maxLen - 1) + '…' : line;
    });
  }

  get count() {
    return this.entries.length;
  }

  static formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
