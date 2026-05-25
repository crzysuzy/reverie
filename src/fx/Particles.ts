import { Container, Graphics } from 'pixi.js';
import { Vec2 } from '../util/Vec2';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  active: boolean;
  view: Graphics;
}

const PARTICLE_LIFE = 0.4;
const PARTICLE_SPEED = 180;

export class ParticleSystem {
  readonly container = new Container();
  private pool: Particle[] = [];

  constructor(maxParticles: number) {
    for (let i = 0; i < maxParticles; i++) {
      const g = new Graphics().circle(0, 0, 3).fill(0xffe066);
      g.visible = false;
      this.container.addChild(g);
      this.pool.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: PARTICLE_LIFE,
        active: false,
        view: g,
      });
    }
  }

  burst(at: Vec2, count: number, color = 0xffe066): void {
    let spawned = 0;
    for (const p of this.pool) {
      if (spawned >= count) break;
      if (p.active) continue;
      const angle = Math.random() * Math.PI * 2;
      const speed = PARTICLE_SPEED * (0.5 + Math.random() * 0.5);
      p.x = at.x;
      p.y = at.y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 0;
      p.active = true;
      p.view.visible = true;
      p.view.tint = color;
      p.view.alpha = 1;
      spawned++;
    }
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.view.visible = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // friction
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.view.position.set(p.x, p.y);
      p.view.alpha = 1 - p.life / p.maxLife;
    }
  }

  activeCount(): number {
    return this.pool.filter((p) => p.active).length;
  }
}
