const { powerMonitor } = require('electron');

// Idle threshold in seconds: after this many seconds idle, activity is 0
const IDLE_THRESHOLD_SEC = 30;

/**
 * Uses Electron powerMonitor.getSystemIdleTime() to derive a 0–1 activity level.
 * No native deps, no permissions beyond what Electron already has.
 */
class KeyboardRateSignal {
  read() {
    const idleSeconds = powerMonitor.getSystemIdleTime();
    const activity = Math.max(0, 1 - idleSeconds / IDLE_THRESHOLD_SEC);
    return Math.min(1, activity);
  }

  destroy() {
    // No resources to clean up
  }
}

module.exports = { KeyboardRateSignal };
