import { Interpreter } from "./core";

export type TurtleCfg = {
  angle: number;
  step: number;
  startAngle: number;
};

export type Seg = [number, number, number, number];
export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export class Turtle2DInterpreter implements Interpreter<{ segs: Seg[]; bounds: Bounds }> {
  private angleRad = 0;
  private heading = 0;
  private stepLen = 1;
  private x = 0;
  private y = 0;
  private stack: Array<[number, number, number]> = [];
  private segs: Seg[] = [];
  private bounds: Bounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };

  constructor(private cfg: TurtleCfg) {}

  reset(): void {
    this.angleRad = (this.cfg.angle * Math.PI) / 180;
    this.heading = (this.cfg.startAngle * Math.PI) / 180;
    this.stepLen = this.cfg.step;
    this.x = 0;
    this.y = 0;
    this.segs = [];
    this.stack = [];
    this.bounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  }

  private forward(draw: boolean) {
    const nx = this.x + Math.cos(this.heading) * this.stepLen;
    const ny = this.y + Math.sin(this.heading) * this.stepLen;
    if (draw) this.segs.push([this.x, this.y, nx, ny]);
    this.x = nx;
    this.y = ny;
    if (this.x < this.bounds.minX) this.bounds.minX = this.x;
    if (this.y < this.bounds.minY) this.bounds.minY = this.y;
    if (this.x > this.bounds.maxX) this.bounds.maxX = this.x;
    if (this.y > this.bounds.maxY) this.bounds.maxY = this.y;
  }

  step(sym: string): void {
    switch (sym) {
      case "F":
        this.forward(true);
        break;
      case "f":
        this.forward(false);
        break;
      case "+":
        this.heading += this.angleRad;
        break;
      case "-":
        this.heading -= this.angleRad;
        break;
      case "[":
        this.stack.push([this.x, this.y, this.heading]);
        break;
      case "]":
        if (this.stack.length) {
          const s = this.stack.pop()!;
          this.x = s[0];
          this.y = s[1];
          this.heading = s[2];
        }
        break;
      default:
        break;
    }
  }

  output() {
    return { segs: this.segs, bounds: this.bounds };
  }
}
