// @ts-check
// Opens the recommendation videos in a dialog player.
//
// A plain iframe with `autoplay=1` only starts on browsers that hand the click over to the
// cross-origin frame (desktop Chrome). Safari and most mobile browsers ignore it and show
// YouTube's own play button, so the visitor has to press play twice. Instead, the YouTube
// IFrame API is warmed up on hover/touch/focus and `playVideo()` is called as soon as the
// player is ready. This file is served unbundled, so the loader is kept in sync with
// youtube-embed.js by hand.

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

for (const aside of document.querySelectorAll('[data-recommendation-videos]')) {
  const dialog = aside.querySelector('dialog');
  const frame = aside.querySelector('[data-player-frame]');
  const title = aside.querySelector('[data-player-title]');
  const youtubeLink = aside.querySelector('[data-player-link]');
  if (!dialog || typeof dialog.showModal !== 'function' || !frame || !title || !(youtubeLink instanceof HTMLAnchorElement)) continue;

  /** @type {NodeListOf<HTMLButtonElement>} */
  const buttons = aside.querySelectorAll('button[data-video-id]');
  for (const button of buttons) {
    button.hidden = false;
    button.parentElement?.setAttribute('data-player-ready', '');
  }

  // Start fetching the API before the press so the player is ready while the gesture still counts.
  for (const type of ['pointerover', 'touchstart', 'focusin']) {
    aside.addEventListener(type, () => { loadApi().catch(() => {}); }, { once: true, passive: true });
  }

  /** Each opening gets a token so a late `onReady` from a closed dialog does nothing. */
  let session = 0;
  /** @type {any} */
  let player;

  aside.addEventListener('click', async (event) => {
    if (!(event instanceof MouseEvent) || event.defaultPrevented ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      !(event.target instanceof Element)) return;

    const button = event.target.closest('button[data-video-id]');
    if (!(button instanceof HTMLButtonElement)) return;
    const link = button.parentElement?.querySelector('a[data-video-link]');
    const id = button.dataset.videoId;
    if (!(link instanceof HTMLAnchorElement) || !id || !/^[\w-]{11}$/.test(id)) return;
    event.preventDefault();

    const videoTitle = link.querySelector('[data-video-title]')?.textContent?.trim() || 'YouTube';
    const autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const current = ++session;

    title.textContent = videoTitle;
    youtubeLink.href = link.href;
    frame.replaceChildren();
    dialog.showModal();

    let YT;
    try {
      YT = await loadApi();
    } catch {
      // Fallback: a plain embed (may need a second press on some browsers).
      if (current !== session || !dialog.open) return;
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=${autoplay ? 1 : 0}&playsinline=1&rel=0`;
      iframe.title = videoTitle;
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.replaceChildren(iframe);
      return;
    }
    if (current !== session || !dialog.open) return;

    const target = document.createElement('div');
    frame.replaceChildren(target);
    player = new YT.Player(target, {
      host: 'https://www.youtube-nocookie.com',
      width: '100%',
      height: '100%',
      videoId: id,
      playerVars: { autoplay: autoplay ? 1 : 0, playsinline: 1, rel: 0 },
      events: {
        /** @param {{ target: any }} readyEvent */
        onReady(readyEvent) {
          if (current !== session) return;
          readyEvent.target.getIframe().title = videoTitle;
          if (autoplay) readyEvent.target.playVideo();
        },
      },
    });
  });

  dialog.addEventListener('close', () => {
    session++;
    player?.destroy?.();
    player = undefined;
    frame.replaceChildren();
  });
}
