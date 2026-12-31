/** Runs inside YouTube's player and says what it's doing. Ads count as something else than the video. */
export const LOOK = `(() => {
  const p = document.getElementById('movie_player');
  if (!p) return null;
  const c = f => { try { return p[f] ? p[f]() : undefined; } catch { return undefined; } };
  const ad = p.classList.contains('ad-showing') || p.classList.contains('ad-interrupting') || c('getAdState') === 1;
  const seen = x => { const r = x.getBoundingClientRect(); return r.width > 8 && r.height > 8 && getComputedStyle(x).visibility !== 'hidden' && !x.disabled; };
  const b = ad && [...p.querySelectorAll('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button, button[class*="skip-ad"], button[class*="ad-skip"]')].find(seen);
  const r = b && b.getBoundingClientRect(), v = ad && p.querySelector('video'), s = c('getPlayerResponse')?.playabilityStatus;
  return {
    t: c('getCurrentTime') || 0, d: c('getDuration') || 0, s: c('getPlayerState'), ad,
    left: v && isFinite(v.duration) ? Math.max(0, v.duration - v.currentTime) : 0,
    skip: r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null,
    captions: !!c('isSubtitlesOn'), no: s && s.status !== 'OK' ? s.reason || s.status : '',
  };
})()`;
export const CAPTIONS = "(() => { const p = document.getElementById('movie_player'); p && p.toggleSubtitles && p.toggleSubtitles(); })()";
