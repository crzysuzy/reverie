import { Application } from 'pixi.js';

async function start() {
  const app = new Application();
  await app.init({
    background: '#0a0612',
    resizeTo: window,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio || 1,
  });

  const host = document.getElementById('app');
  if (!host) throw new Error('#app element missing');
  host.appendChild(app.canvas);
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = 'Failed to start. See console for details.';
});
