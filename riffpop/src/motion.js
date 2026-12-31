// Reconstructed from the owner's Riffpop release. Verified against the deployed detector.
// In either landscape grip, the screen normal determines forward/backward tilt.
export function screenPitch(beta, gamma) {
  const radians = Math.PI / 180;
  return Math.asin(Math.cos(beta * radians) * Math.cos(gamma * radians)) / radians;
}

export const SIGNAL_TIMEOUT_MS = 1500;
export const REFRACTORY_MS = 350;
const CALIBRATION_MS = 350;
const HOLD_MS = 65;
const RETURN_MS = 90;

export function createTiltDetector(threshold, reversed) {
  let neutral, anchor = 0, dwellStart = -1;
  let lastScoreAt = -Infinity, lastSampleAt = -Infinity;
  let armed = false, pendingDirection = 0, lastDirection = 0;
  let crossingSamples = 0, previousOffset = 0, crossedNeutral = false;

  function clearCrossing() {
    crossingSamples = 0;
    crossedNeutral = false;
    dwellStart = -1;
  }

  function calibrate(angle, now) {
    if (Math.abs(angle) > 25) {
      dwellStart = -1;
    } else if (dwellStart < 0 || Math.abs(angle - anchor) > 5) {
      dwellStart = now;
      anchor = angle;
    } else if (now - dwellStart >= CALIBRATION_MS) {
      neutral = (angle + anchor) / 2;
      armed = true;
      dwellStart = -1;
    }
  }

  // A brief upright hold re-arms either gesture. A smooth crossing can re-arm
  // an opposite gesture sooner, but must traverse neutral with multiple samples.
  function canRearm(offset, now) {
    if (Math.abs(offset) < threshold) {
      if (Math.abs(offset) <= threshold * 0.45) {
        if (dwellStart < 0) dwellStart = now;
        if (now - dwellStart >= RETURN_MS) {
          armed = true;
          dwellStart = -1;
        }
        crossedNeutral = true;
      } else {
        dwellStart = -1;
      }
      crossingSamples++;
      return false;
    }
    const alternating = crossedNeutral && crossingSamples >= 2 &&
      Math.sign(offset) !== lastDirection;
    clearCrossing();
    return alternating;
  }

  return {
    get ready() { return armed && pendingDirection === 0; },
    get status() {
      if (neutral === undefined) return "Hold upright";
      return armed ? "Tilt on" : "Return upright";
    },
    // undefined = no event. A boolean marks exactly one answer.
    sample(angle, now) {
      if (!Number.isFinite(angle) || now <= lastSampleAt) return;
      const gap = now - lastSampleAt;
      lastSampleAt = now;
      if (gap > SIGNAL_TIMEOUT_MS) {
        neutral = undefined;
        armed = false;
      }
      if (gap > 350) {
        clearCrossing();
        pendingDirection = 0;
      }
      if (neutral === undefined) return calibrate(angle, now);

      const offset = angle - neutral;
      const delta = Math.abs(offset - previousOffset);
      previousOffset = offset;
      if (now - lastScoreAt < 550 && gap <= 50 && delta > 24) {
        clearCrossing();
        pendingDirection = 0;
        armed = false;
      }
      if (!armed) {
        if (!canRearm(offset, now)) return;
        armed = true;
      }
      if (Math.abs(offset) < threshold) {
        pendingDirection = 0;
        return;
      }
      if (pendingDirection !== Math.sign(offset)) {
        pendingDirection = Math.sign(offset);
        dwellStart = now;
        return;
      }
      if (now - dwellStart < HOLD_MS) return;

      lastDirection = pendingDirection;
      clearCrossing();
      armed = false;
      pendingDirection = 0;
      if (now - lastScoreAt >= REFRACTORY_MS) {
        lastScoreAt = now;
        return (offset < 0) !== reversed;
      }
    },
  };
}
