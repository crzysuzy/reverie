import { Application, Assets, Container } from 'pixi.js';
import { GameLoop } from './core/GameLoop';
import { Time } from './core/Time';
import { Input } from './input/Input';
import { GameScene } from './scenes/GameScene';
import { SceneManager } from './scenes/SceneManager';
import { TitleScene } from './scenes/TitleScene';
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

  // Preload all sprite textures so Sprite.from(url) is synchronous in entity constructors.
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

  const sceneRoot = new Container();
  app.stage.addChild(sceneRoot);

  const manager = new SceneManager(sceneRoot);

  // main.ts owns both scenes; neither knows about the other directly.
  // const arrows are not hoisted, so declare buildGameScene first; the forward
  // reference to buildTitleScene from inside GameScene's quit-callback works
  // because the arrow is invoked LATER, after both are defined.
  const buildGameScene = (): GameScene => new GameScene(() => manager.transition(buildTitleScene()));
  const buildTitleScene = (): TitleScene => new TitleScene(() => manager.transition(buildGameScene()));
  await manager.setInitial(buildTitleScene());

  window.addEventListener('resize', () => {
    manager.onResize(window.innerWidth, window.innerHeight);
  });

  let lastT = performance.now();
  const loop = new GameLoop(
    (dt) => manager.update(dt),
    (alpha) => manager.render(alpha),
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
