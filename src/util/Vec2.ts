export class Vec2 {
  constructor(public x: number, public y: number) {}

  add(o: Vec2): Vec2 { return new Vec2(this.x + o.x, this.y + o.y); }
  sub(o: Vec2): Vec2 { return new Vec2(this.x - o.x, this.y - o.y); }
  scale(s: number): Vec2 { return new Vec2(this.x * s, this.y * s); }
  len(): number { return Math.sqrt(this.x * this.x + this.y * this.y); }
  normalize(): Vec2 {
    const l = this.len();
    return l === 0 ? new Vec2(0, 0) : new Vec2(this.x / l, this.y / l);
  }
}
