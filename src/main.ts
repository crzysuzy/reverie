import { Application, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';
import { Input } from './input/Input';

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

  Input.attach();

  // Single root container for now; scenes will be swapped into here in M1.4.
  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => {
      // gameplay update — empty for now, scenes wire in at M1.4
      void dt;
    },
    (_alpha) => {
      // render — PixiJS auto-renders via ticker; nothing to do until scenes exist
    },
  );

  app.ticker.add(() => {
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const scaledDt = Time.advance(realDt);
    loop.tick(scaledDt);
  });
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = 'Failed to start. See console for details.';
});
