// @ts-check
// Turns each YouTubeEmbed facade into the real player, in place, only when its play button is pressed.
//
// A plain iframe with `autoplay=1` only starts on browsers that hand the click over to the
// cross-origin frame (desktop Chrome). Safari and most mobile browsers ignore it and show
// YouTube's own play button, so the visitor has to press play twice. Instead, the YouTube
// IFrame API is warmed up on hover/touch/focus and `playVideo()` is called as soon as the
// player is ready, which starts playback with a single press everywhere.

export {};

const API_SRC = 'https://www.youtube.com/iframe_api';

// Shared through `window` so pages with both kinds of video load the API only once.
/** Loads the YouTube IFrame API once and resolves with the global `YT` object. */
function loadApi() {
  const w = /** @type {any} */ (window);
  w.__youtubeApiPromise ??= new Promise((resolve, reject) => {
    if (w.YT?.Player) return resolve(w.YT);
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      if (typeof previous === 'function') previous();
      resolve(w.YT);
    };
    const script = document.createElement('script');
    script.src = API_SRC;
    script.async = true;
    script.onerror = () => {
      w.__youtubeApiPromise = undefined;
      reject(new Error('YouTube IFrame API failed to load'));
    };
    document.head.append(script);
  });
  return w.__youtubeApiPromise;
}

/**
 * Fallback when the API cannot load: a plain embed (may need a second press on some browsers).
 * @param {HTMLElement} container @param {string} id @param {string} title
 */
function mountIframe(container, id, title) {
  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
  iframe.title = title;
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
  container.replaceChildren(iframe);
  iframe.focus();
}

/** @type {NodeListOf<HTMLButtonElement>} */
const buttons = document.querySelectorAll('button[data-youtube-id]');
for (const button of buttons) {
  const container = button.parentElement;
  const id = button.dataset.youtubeId;
  if (!container || !id || !/^[\w-]{11}$/.test(id)) continue;
  const title = button.dataset.youtubeTitle || 'YouTube';

  button.hidden = false;
  container.setAttribute('data-player-ready', '');

  // Start fetching the API before the press so the player is ready while the gesture still counts.
  for (const type of ['pointerover', 'touchstart', 'focusin']) {
    container.addEventListener(type, () => { loadApi().catch(() => {}); }, { once: true, passive: true });
  }

  button.addEventListener('click', async () => {
    button.disabled = true;
    let YT;
    try {
      YT = await loadApi();
    } catch {
      mountIframe(container, id, title);
      return;
    }

    const target = document.createElement('div');
    container.replaceChildren(target);
    new YT.Player(target, {
      host: 'https://www.youtube-nocookie.com',
      width: '100%',
      height: '100%',
      videoId: id,
      playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
      events: {
        /** @param {{ target: any }} event */
        onReady(event) {
          const iframe = event.target.getIframe();
          iframe.title = title;
          iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
          iframe.focus();
          event.target.playVideo();
        },
      },
    });
  }, { once: true });
}
