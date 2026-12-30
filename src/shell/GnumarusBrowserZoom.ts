/**
 * Browser page-zoom detection for the quality warning.
 *
 * `devicePixelRatio` folds OS display scaling and browser page zoom together,
 * so DPR alone cannot tell a 125% OS scale from a 125% browser zoom. The
 * outside-to-inside window width ratio cancels OS scaling (both sides are CSS
 * pixels): browser zoom scales the viewport width while the outer window
 * width stays unchanged. Window chrome adds a small fixed inset, so zoom-in
 * detection allows for a few pixels of browser frame; a too-narrow window is
 * treated as 100% rather than guessing. The DPR/ratio check rejects docked
 * sidebars or developer tools, which shrink the viewport with unchanged DPR.
 */

export interface GnumarusBrowserZoomMetrics {
  outerWidth: number;
  innerWidth: number;
  devicePixelRatio: number;
}

/** Below this outer width the frame inset can swallow zoom-out ratios. */
const MIN_MEASURABLE_OUTER_WIDTH = 250;
/** Ratios below this are treated as browser zoom below 100%. */
const ZOOM_OUT_MAX_RATIO = 0.98;
/** Baseline outer/inner ratio threshold for zoom above 100%. */
const ZOOM_IN_BASE_RATIO = 1.08;
/** Allowed browser-frame inset in CSS pixels at the current outer width. */
const ZOOM_IN_FRAME_ALLOWANCE_PX = 12;
/** Implied OS scale below this means viewport shrink, not browser zoom. */
const MIN_IMPLIED_OS_SCALE = 0.9;

export function readBrowserZoomMetrics(): GnumarusBrowserZoomMetrics {
  return {
    outerWidth: window.outerWidth,
    innerWidth: window.innerWidth,
    devicePixelRatio: window.devicePixelRatio,
  };
}

/**
 * True when the browser page zoom appears to be different from 100%.
 * Invalid or unmeasurably narrow metrics safely report 100%.
 */
export function isBrowserZoomDifferentFrom100(metrics: GnumarusBrowserZoomMetrics): boolean {
  const { outerWidth, innerWidth, devicePixelRatio } = metrics;
  if (
    !Number.isFinite(outerWidth) ||
    !Number.isFinite(innerWidth) ||
    !Number.isFinite(devicePixelRatio) ||
    outerWidth < MIN_MEASURABLE_OUTER_WIDTH ||
    innerWidth <= 0 ||
    devicePixelRatio <= 0
  ) {
    return false;
  }
  const ratio = outerWidth / innerWidth;
  const zoomedOut = ratio < ZOOM_OUT_MAX_RATIO;
  const zoomedIn = ratio > ZOOM_IN_BASE_RATIO + ZOOM_IN_FRAME_ALLOWANCE_PX / outerWidth;
  if (!zoomedOut && !zoomedIn) {
    return false;
  }
  // A real browser zoom scales DPR together with the viewport. Docked
  // devtools/side panels shrink innerWidth without changing DPR, which would
  // imply an impossible sub-1 OS scale.
  return devicePixelRatio / ratio >= MIN_IMPLIED_OS_SCALE;
}
