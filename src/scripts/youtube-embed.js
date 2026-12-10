// @ts-check
// Turns each YouTubeEmbed facade into the real player, in place, only when its play button is pressed.
/** @type {NodeListOf<HTMLButtonElement>} */
const buttons = document.querySelectorAll('button[data-youtube-id]');
for (const button of buttons) {
  const container = button.parentElement;
  const id = button.dataset.youtubeId;
  if (!container || !id || !/^[\w-]{11}$/.test(id)) continue;

  button.hidden = false;
  container.setAttribute('data-player-ready', '');

  button.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    // The visitor pressed play, so the video starts right away instead of needing a second click.
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
    iframe.title = button.dataset.youtubeTitle || 'YouTube';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    container.replaceChildren(iframe);
    iframe.focus();
  }, { once: true });
}
