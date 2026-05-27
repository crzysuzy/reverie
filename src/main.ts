import { Application, Assets, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';
import { Input } from './input/Input';
import { GameScene } from './scenes/GameScene';
import { TimeScale } from './util/TimeScale';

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

  // Preload sprite textures so Sprite.from(url) is synchronous in entity constructors.
  // M7.7 replaces these direct loads with a single atlas.
  await Assets.load([
    '/assets/art/raw/player.png',
    '/assets/art/raw/husk.png',
    '/assets/art/raw/mote.png',
    '/assets/art/raw/splinter.png',
    '/assets/art/raw/effigy.png',
    '/assets/art/raw/echo.png',
    '/assets/art/raw/boss-awakening.png',
    '/assets/art/raw/boss-reaching.png',
    '/assets/art/raw/boss-unraveling.png',
    '/assets/art/raw/projectile-player.png',
    '/assets/art/raw/projectile-enemy.png',
    '/assets/art/raw/essence.png',
    '/assets/art/raw/mutation-orb.png',
    '/assets/art/raw/bg-paper.png',
  ]);

  // sceneRoot is the stable parent for the future scene manager (M8).
  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  const scene = new GameScene();
  await scene.enter();
  sceneRoot.addChild(scene.root);

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => scene.update(dt),
    (alpha) => scene.render(alpha),
  );

  app.ticker.add(() => {
    Input.poll();
    const now = performance.now();
    const realDt = (now - lastT) / 1000;
    lastT = now;
    const timeScaledDt = Time.advance(realDt);
    // TimeScale.tick uses real dt so the slow-mo window decays in wall time,
    // not in scaled time — otherwise a 0.3× scale would stretch the window 3.3×.
    TimeScale.tick(realDt);
    const scaledDt = timeScaledDt * TimeScale.factor();
    loop.tick(scaledDt);
  });
}

start().catch((err) => {
  console.error(err);
  document.body.textContent = 'Failed to start. See console for details.';
});
