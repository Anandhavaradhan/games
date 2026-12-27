// On the website, a service worker keeps the game on the device so that it opens with
// no internet. A new version downloads quietly and takes over on the title screen.
const file = document.documentElement.dataset.offline; // only the website has this
let next = null, had = false;

// `free` says whether nobody would mind the page starting again.
export function offline(free) {
  if (!file || !navigator.serviceWorker) return;
  const { serviceWorker } = navigator;
  had = !!serviceWorker.controller;
  serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
  serviceWorker.register(file, { updateViaCache: 'none' }).then((r) => {
    const ready = () => { if (r.waiting && had) { next = r.waiting; if (free()) update(); } };
    ready();
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', ready));
    let looked = Date.now();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - looked > 3600e3) { looked = Date.now(); r.update().catch(() => {}); } });
  }).catch(() => {});
}
export function update() { next?.postMessage('go'); next = null; }
