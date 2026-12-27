/** The burst of sparks around a cup that pops, like the one of a totem: outwards first, then falling. */

const COUNT = 130;
const POURS_MS = 520;
const GRAVITY = 620;
const DRAG = 1.9;
const COLORS = ["#7df58b", "#3ee0a1", "#ffe66b", "#ffc83a", "#fff6c9"];

interface Spark {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  bornAt: number;
  lives: number;
  size: number;
  spin: number;
  color: string;
  isStar: boolean;
}

export interface Sparks {
  /** `ms` counts from the pop. */
  draw: (ms: number) => void;
}

export function createSparks(canvas: HTMLCanvasElement, center: { x: number; y: number }, ownColor: string): Sparks {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const { clientWidth: width, clientHeight: height } = canvas;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const pen = canvas.getContext("2d");
  const reach = Math.min(width, 480) * 1.9;
  const sparks = Array.from({ length: COUNT }, (_, i): Spark => {
    const way = Math.random() * Math.PI * 2;
    const speed = reach * (0.35 + 0.65 * Math.random());
    return {
      ...center,
      speedX: Math.cos(way) * speed,
      speedY: Math.sin(way) * speed - 150,
      bornAt: (i / COUNT) ** 1.6 * POURS_MS,
      lives: 900 + Math.random() * 900,
      size: 3 + Math.random() * 5,
      spin: (Math.random() - 0.5) * 9,
      color: i % 6 === 0 ? ownColor : COLORS[i % COLORS.length],
      isStar: i % 3 === 0,
    };
  });

  return {
    draw(ms) {
      if (!pen) return;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, width, height);
      for (const { x, y, speedX, speedY, bornAt, lives, size, spin, color, isStar } of sparks) {
        const age = ms - bornAt;
        if (age <= 0 || age >= lives) continue;
        const t = age / 1000;
        const slowed = (1 - Math.exp(-DRAG * t)) / DRAG;
        const left = 1 - age / lives;
        const radius = size * Math.min(1, left * 2.2) * (isStar ? 1.7 : 1);
        pen.save();
        pen.translate(x + speedX * slowed, y + speedY * slowed + (GRAVITY * t * t) / 2);
        pen.rotate(spin * t);
        pen.globalAlpha = Math.min(1, left * 2.5);
        pen.fillStyle = color;
        pen.beginPath();
        if (isStar) {
          for (let i = 0; i < 8; i++) {
            const at = (i * Math.PI) / 4;
            const out = i % 2 ? radius * 0.32 : radius;
            pen.lineTo(Math.cos(at) * out, Math.sin(at) * out);
          }
        } else {
          pen.arc(0, 0, radius * 0.7, 0, Math.PI * 2);
        }
        pen.fill();
        pen.restore();
      }
    },
  };
}
