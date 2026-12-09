let cachedSupport = null;

/**
 * Checks whether the current browser can create a WebGL rendering context.
 * Cached after first evaluation to avoid repeatedly allocating contexts.
 */
export function hasWebGLSupport() {
  if (cachedSupport !== null) return cachedSupport;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    cachedSupport = !!gl;
  } catch {
    cachedSupport = false;
  }
  return cachedSupport;
}

export function prefersReducedMotion(userSetting) {
  if (userSetting) return true;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
