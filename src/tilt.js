import { clamp } from './course.js';

export function supportsTilt() {
  return window.isSecureContext && !!window.DeviceOrientationEvent;
}

// Project gravity onto the screen's horizontal axis. Looking only at gamma
// reverses the controls in landscape and when holding the phone upright.
export function tiltAxis(beta, gamma, angle) {
  const rad = Math.PI / 180;
  const right = Math.cos(beta * rad) * Math.sin(gamma * rad);
  const down = Math.sin(beta * rad);
  const x = right * Math.cos(angle * rad) + down * Math.sin(angle * rad);
  // Ignore hand tremor around level, then ramp up to full speed at ~19°.
  return Math.sign(x) * clamp((Math.abs(x) - 0.045) / 0.28, 0, 1);
}

export function watchTilt(onAxis, unavailable) {
  function read({ beta, gamma }) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
    clearTimeout(timeout);
    const angle = window.screen.orientation?.angle ?? window.orientation ?? 0;
    onAxis(tiltAxis(beta, gamma, angle));
  }
  function stop() {
    clearTimeout(timeout);
    window.removeEventListener('deviceorientation', read);
  }
  const timeout = setTimeout(() => {
    stop();
    unavailable();
  }, 2000);
  window.addEventListener('deviceorientation', read);
  return stop;
}

// Request permission only from the explicit tilt button, then check for a
// real sample. Some browsers expose the API without a working sensor.
export async function requestTilt() {
  if (!supportsTilt()) return false;
  const orientation = window.DeviceOrientationEvent;
  if (orientation.requestPermission) {
    try {
      if (await orientation.requestPermission() !== 'granted') return false;
    } catch {
      return false;
    }
  }
  return new Promise(resolve => {
    const stop = watchTilt(() => {
      stop();
      resolve(true);
    }, () => resolve(false));
  });
}
