import { describe, it, expect, vi } from 'vitest';
import { Container } from 'pixi.js';
import { SceneManager } from '../../src/scenes/SceneManager';
import { Scene } from '../../src/scenes/Scene';

function makeScene(): Scene & { enterCalled: number; exitCalled: number } {
  let enterCalled = 0;
  let exitCalled = 0;
  return {
    root: new Container(),
    enter() { enterCalled++; },
    exit() { exitCalled++; },
    update() {},
    render() {},
    get enterCalled() { return enterCalled; },
    get exitCalled() { return exitCalled; },
  } as Scene & { enterCalled: number; exitCalled: number };
}

describe('SceneManager', () => {
  it('mounts initial scene on setInitial — calls enter, adds root to host', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    await mgr.setInitial(s);
    expect(host.children.includes(s.root)).toBe(true);
    expect(s.enterCalled).toBe(1);
    expect(mgr.current).toBe(s);
  });

  it('transition exits old scene and enters new scene', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const a = makeScene();
    const b = makeScene();
    await mgr.setInitial(a);
    await mgr.transition(b);
    expect(a.exitCalled).toBe(1);
    expect(b.enterCalled).toBe(1);
    expect(host.children.includes(a.root)).toBe(false);
    expect(host.children.includes(b.root)).toBe(true);
    expect(mgr.current).toBe(b);
  });

  it('update/render delegate to current scene', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    s.update = vi.fn();
    s.render = vi.fn();
    await mgr.setInitial(s);
    mgr.update(0.016);
    mgr.render(0.5);
    expect(s.update).toHaveBeenCalledWith(0.016);
    expect(s.render).toHaveBeenCalledWith(0.5);
  });

  it('onResize broadcasts to current scene if scene implements it', async () => {
    const host = new Container();
    const mgr = new SceneManager(host);
    const s = makeScene();
    s.onResize = vi.fn();
    await mgr.setInitial(s);
    mgr.onResize(800, 600);
    expect(s.onResize).toHaveBeenCalledWith(800, 600);
  });
});
