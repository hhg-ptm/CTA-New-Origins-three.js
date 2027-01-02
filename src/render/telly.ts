import * as THREE from 'three';

const W = 512;
const H = 288;
/** Veces por segundo que se repinta: el movimiento de la tele no necesita más. */
const RATE = 20;

type Ctx = CanvasRenderingContext2D;
interface Channel {
  name: string;
  paint(c: Ctx, t: number): void;
}

const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const disc = (c: Ctx, color: string, x: number, y: number, r: number, ry = r): void => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  c.fill();
};
const text = (c: Ctx, words: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 700): void => {
  c.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(words, x, y);
};
const fade = (c: Ctx, top: string, bottom: string, y0 = 0, y1 = H): void => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, y0, W, y1 - y0);
};
/** Busto que habla, con las manos del tamaño justo para verse desde el sofá. */
function presenter(c: Ctx, x: number, y: number, k: number, suit: string, hair: string, t: number): void {
  const nod = Math.sin(t * 1.7) * 2 * k;
  c.fillStyle = suit;
  c.beginPath();
  c.moveTo(x - 62 * k, y + 120 * k);
  c.quadraticCurveTo(x - 60 * k, y + 48 * k, x, y + 42 * k);
  c.quadraticCurveTo(x + 60 * k, y + 48 * k, x + 62 * k, y + 120 * k);
  c.fill();
  rect(c, '#c99a78', x - 9 * k, y + 22 * k, 18 * k, 26 * k);
  disc(c, hair, x, y - 8 * k + nod, 29 * k, 33 * k);
  disc(c, '#dbad8a', x, y + nod, 23 * k, 29 * k);
  disc(c, hair, x, y - 24 * k + nod, 24 * k, 11 * k);
  for (const s of [-1, 1]) disc(c, '#2c211b', x + s * 9 * k, y - 3 * k + nod, 2.6 * k, Math.sin(t * 0.9) > 0.985 ? 0.4 : 2.8 * k);
  disc(c, '#8d4438', x, y + 14 * k + nod, 7 * k, (1.4 + 3 * Math.abs(Math.sin(t * 9) * Math.sin(t * 2.3))) * k);
}

const NEWS = ['El mercado de abastos estrena horario', 'Aparecen más cigüeñas que tejados', 'Obras en la ronda: paciencia y buen calzado', 'El concurso de tortillas acaba en empate', 'Se busca dueño de un paraguas verde'];

const CHANNELS: readonly Channel[] = [
  {
    name: 'Adarve Noticias',
    paint(c, t) {
      fade(c, '#12304f', '#0a1b30');
      // Mapa de luces que corre detrás de la mesa.
      for (let i = 0; i < 26; i += 1) disc(c, `rgba(120,190,255,${0.12 + 0.1 * Math.sin(t + i)})`, (i * 47 + t * 9) % (W + 40) - 20, 40 + ((i * 61) % 130), 2 + (i % 4));
      rect(c, '#1d4b78', 300, 34, 180, 110);
      const shot = Math.floor(t / 7) % 3;
      c.save();
      c.beginPath();
      c.rect(304, 38, 172, 102);
      c.clip();
      rect(c, ['#87b4d8', '#e0a566', '#6f8f74'][shot]!, 304, 38, 172, 102);
      for (let i = 0; i < 7; i += 1) rect(c, ['#b89a72', '#7c5640', '#d8d0bd'][shot]!, 304 + i * 28 - ((t * 4) % 28), 96 - ((i * 37) % 34), 22, 60);
      c.restore();
      presenter(c, 158, 112, 1, '#27304a', '#3a2a20', t);
      rect(c, '#0d2a48', 0, 206, W, 34);
      rect(c, '#c8372d', 0, 206, 96, 34);
      text(c, 'ADARVE', 48, 224, 19, '#fff', 'center');
      text(c, NEWS[Math.floor(t / 7) % NEWS.length]!, 108, 224, 18, '#fff', 'left', 600);
      rect(c, '#f1ede2', 0, 240, W, 26);
      const line = NEWS.join('   ·   ');
      c.font = '500 15px "Segoe UI", system-ui, sans-serif';
      const wide = c.measureText(line).width + 60;
      for (let x = -((t * 46) % wide); x < W; x += wide) text(c, line, x, 254, 15, '#1b2533', 'left', 500);
      rect(c, '#0a1b30', 0, 266, W, 22);
    },
  },
  {
    name: 'Campo Once',
    paint(c, t) {
      const pan = Math.sin(t * 0.35) * 90;
      fade(c, '#4d9a3d', '#3c8432');
      for (let i = -3; i < 12; i += 1) if (i % 2 === 0) rect(c, 'rgba(255,255,255,.06)', i * 64 - pan, 62, 64, H);
      rect(c, '#31353d', 0, 0, W, 62);
      for (let i = 0; i < 180; i += 1) disc(c, ['#c9574a', '#e8ddc6', '#4a78b5', '#d9b04c'][i % 4]!, ((i * 29) % (W + 20)) - (pan % 20), 8 + ((i * 17) % 44) + Math.sin(t * 6 + i) * 1.2, 3);
      rect(c, '#e9e4d6', 0, 54, W, 9);
      c.strokeStyle = 'rgba(255,255,255,.75)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(256 - pan, 63);
      c.lineTo(256 - pan, H);
      c.stroke();
      c.beginPath();
      c.ellipse(256 - pan, 178, 74, 42, 0, 0, Math.PI * 2);
      c.stroke();
      const ball = { x: 256 + Math.sin(t * 0.8) * 190, y: 176 + Math.sin(t * 1.3) * 72 };
      for (let i = 0; i < 12; i += 1) {
        const mine = i % 2 === 0;
        const home = { x: 60 + ((i * 97) % 420), y: 92 + ((i * 53) % 168) };
        const k = i < 2 ? 0.86 : 0.25;
        const [x, y] = [home.x + (ball.x - home.x) * k + Math.sin(t * 1.1 + i) * 12 - pan * 0.3, home.y + (ball.y - home.y) * k + Math.cos(t * 0.9 + i * 2) * 9];
        disc(c, 'rgba(0,0,0,.22)', x + 5, y + 2, 9, 3);
        const run = Math.sin(t * 11 + i) * 5;
        rect(c, '#dca985', x - 4 + run * 0.5, y - 9, 3, 11);
        rect(c, '#dca985', x + 1 - run * 0.5, y - 9, 3, 11);
        rect(c, mine ? '#b5322b' : '#f3f0e6', x - 5, y - 25, 10, 12);
        rect(c, mine ? '#f3f0e6' : '#27406d', x - 5, y - 14, 10, 6);
        disc(c, i % 3 ? '#3a2a20' : '#dca985', x, y - 29, 4.2);
      }
      disc(c, 'rgba(0,0,0,.25)', ball.x - pan * 0.3 + 3, ball.y + 2, 5, 2);
      disc(c, '#fff', ball.x - pan * 0.3, ball.y - 3 - Math.abs(Math.sin(t * 3)) * 6, 4);
      rect(c, 'rgba(12,16,24,.85)', 18, 16, 190, 26);
      text(c, `VERDES  1 · 1  ROJOS`, 28, 30, 14, '#fff');
      text(c, `${34 + (Math.floor(t / 6) % 50)}'`, 200, 30, 14, '#f4cf5c', 'right');
    },
  },
  {
    name: 'La Cuchara',
    paint(c, t) {
      fade(c, '#f0d9b0', '#dfbd88');
      for (let i = 0; i < 9; i += 1) for (let j = 0; j < 4; j += 1) rect(c, (i + j) % 2 ? '#e9cb97' : '#f6e6c8', i * 58, j * 40, 55, 37);
      presenter(c, 206, 96, 0.95, '#f6f3ea', '#8b8378', t);
      // Gorro de cocinero.
      disc(c, '#fbf9f2', 206, 42, 32, 20);
      rect(c, '#fbf9f2', 182, 44, 48, 22);
      rect(c, '#8a5c38', 0, 206, W, 82);
      rect(c, '#a5713f', 0, 206, W, 8);
      // Sartén con algo que salta cada pocos segundos.
      const toss = Math.max(0, Math.sin(t * 1.4)) ** 3;
      disc(c, '#26282b', 352, 210, 62, 15);
      rect(c, '#26282b', 408, 204, 78, 9);
      disc(c, '#e9b93f', 352, 204 - toss * 84, 46 * (0.55 + 0.45 * Math.abs(Math.cos(t * 1.4 * 3))), 11);
      for (let i = 0; i < 6; i += 1) {
        const k = (t * 0.45 + i / 6) % 1;
        disc(c, `rgba(255,255,255,${0.3 * (1 - k)})`, 330 + i * 9 + Math.sin(t * 2 + i) * 9, 196 - k * 92, 8 + k * 17);
      }
      for (const [i, x] of [40, 78, 112].entries()) disc(c, ['#c43c2c', '#d9632f', '#6d9a3b'][i]!, x, 214, 19, 17);
      rect(c, '#7d2b22', 24, 246, 250, 30);
      text(c, 'Hoy: tortilla sin discutir', 36, 262, 18, '#fff3da');
    },
  },
  {
    name: 'Cine Farol',
    paint(c, t) {
      // Persecución en blanco y negro, con sus rayas de película vieja.
      fade(c, '#5a5a58', '#a8a6a0', 0, 190);
      disc(c, '#d9d7cf', 396, 62, 24);
      for (let k = 0; k < 2; k += 1) for (let i = -1; i < 9; i += 1) {
        const w = 74 - k * 8;
        const x = i * w - ((t * (26 + k * 52)) % w);
        const h = 48 + (((i + Math.floor((t * (26 + k * 52)) / w)) * 31 + 400) % 52) + k * 16;
        rect(c, k ? '#2f2f2e' : '#4b4b49', x, 190 - h, w - 6, h);
        if (k) for (let n = 0; n < 4; n += 1) rect(c, '#b9b6ab', x + 10 + (n % 2) * 26, 200 - h + Math.floor(n / 2) * 24, 9, 12);
      }
      rect(c, '#1f1f1e', 0, 190, W, 98);
      for (let i = -1; i < 8; i += 1) rect(c, '#8d8b84', i * 84 - ((t * 300) % 84), 236, 44, 5);
      for (const [x, tint] of [[150 + Math.sin(t * 0.7) * 34, '#d0cdc3'], [352 + Math.sin(t * 0.9 + 2) * 42, '#0e0e0e']] as const) {
        const y = 214 + Math.sin(t * 17 + x) * 1.2;
        disc(c, tint, x, y - 20, 34, 18);
        rect(c, tint, x - 62, y - 18, 124, 24);
        rect(c, '#77756e', x - 22, y - 32, 40, 13);
        for (const s of [-38, 38]) {
          disc(c, '#050505', x + s, y + 8, 13);
          disc(c, '#98968e', x + s, y + 8, 5);
        }
      }
      if (Math.sin(t * 23) > 0.6) rect(c, 'rgba(255,255,255,.35)', (t * 977) % W, 0, 1.5, H);
      rect(c, `rgba(0,0,0,${0.07 + 0.05 * Math.sin(t * 31)})`, 0, 0, W, H);
      rect(c, '#000', 0, 0, W, 24);
      rect(c, '#000', 0, 264, W, 24);
      if (t % 9 > 5) text(c, '— ¡Siga a ese coche! — Es el suyo, jefe.', W / 2, 250, 17, '#f4f1e4', 'center', 600);
    },
  },
  {
    name: 'Ganga Total',
    paint(c, t) {
      const spin = t * 0.5;
      rect(c, '#e2478a', 0, 0, W, H);
      c.save();
      c.translate(150, 130);
      for (let i = 0; i < 12; i += 1) {
        c.fillStyle = i % 2 ? '#f7a8c8' : '#ef6aa3';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 420, spin + (i * Math.PI) / 6, spin + ((i + 1) * Math.PI) / 6);
        c.fill();
      }
      c.restore();
      // El producto: una lámpara que también es radio, paraguas y abrelatas.
      const bob = Math.sin(t * 2) * 6;
      disc(c, 'rgba(0,0,0,.2)', 150, 226, 62, 10);
      rect(c, '#5b3a92', 142, 130 + bob, 16, 84);
      disc(c, '#5b3a92', 150, 216 + bob, 40, 9);
      c.fillStyle = '#ffd84a';
      c.beginPath();
      c.moveTo(104, 134 + bob);
      c.lineTo(196, 134 + bob);
      c.lineTo(174, 74 + bob);
      c.lineTo(126, 74 + bob);
      c.fill();
      rect(c, '#fff', 284, 34, 200, 132);
      text(c, 'MULTILUZ 5 en 1', 384, 58, 21, '#5b3a92', 'center', 800);
      text(c, 'Alumbra. Suena. Abre latas.', 384, 84, 13, '#444', 'center', 600);
      text(c, '199 €', 342, 120, 22, '#999', 'center', 600);
      rect(c, '#c8372d', 308, 119, 70, 3);
      if (Math.sin(t * 6) > -0.4) text(c, '19,95 €', 432, 126, 31, '#c8372d', 'center', 800);
      rect(c, '#ffd84a', 0, 240, W, 48);
      text(c, `¡QUEDAN ${120 - (Math.floor(t * 1.3) % 97)}! Llame ya y pregunte por Pilar`, W / 2, 265, 20, '#2d1c48', 'center', 800);
    },
  },
];

/** La tele de casa: hay una sola, que se enciende en la pantalla de quien la está viendo. */
export class Telly {
  readonly root = new THREE.Group();
  readonly face: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly c: Ctx;
  private readonly map: THREE.CanvasTexture;
  private channel = 0;
  private t = 0;
  private due = 0;
  /** Segundos desde el último cambio: la nieve y el nombre de la cadena. */
  private since = 0;
  on = false;

  constructor(w: number, h: number) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    this.c = canvas.getContext('2d')!;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.map, toneMapped: false }));
    this.root.add(this.face);
    this.root.visible = false;
  }

  /** La enciende en ese sitio; `face`, hacia dónde mira la pantalla, y `size`, sus medidas si no son las de siempre. */
  show(at: { x: number; y: number; z: number }, face: number, size?: { w: number; h: number }): void {
    const { width, height } = this.face.geometry.parameters;
    this.root.scale.set(size ? size.w / width : 1, size ? size.h / height : 1, 1);
    this.root.position.set(at.x + Math.sin(face) * 0.006, at.y, at.z + Math.cos(face) * 0.006);
    this.root.rotation.y = face;
    this.root.visible = this.on = true;
    this.since = this.due = 0;
    this.paint();
  }

  hide(): void {
    this.root.visible = this.on = false;
  }

  /** Pasa a la siguiente cadena y dice cuál es. */
  next(): string {
    this.channel = (this.channel + 1) % CHANNELS.length;
    this.since = this.due = 0;
    return `${this.channel + 1} · ${CHANNELS[this.channel]!.name}`;
  }

  update(dt: number): void {
    if (!this.on) return;
    this.t += dt;
    this.since += dt;
    this.due -= dt;
    if (this.due > 0) return;
    this.due = 1 / RATE;
    this.paint();
  }

  private paint(): void {
    const { c } = this;
    if (this.since < 0.22) {
      rect(c, '#191b1e', 0, 0, W, H);
      for (let i = 0; i < 700; i += 1) rect(c, `rgba(230,235,240,${Math.random() * 0.7})`, Math.random() * W, Math.random() * H, 7, 2);
    } else {
      const channel = CHANNELS[this.channel]!;
      channel.paint(c, this.t);
      if (this.since < 3.5) {
        rect(c, 'rgba(0,0,0,.72)', W - 212, 14, 198, 36);
        text(c, `${this.channel + 1}  ${channel.name}`, W - 200, 33, 20, '#fff');
      }
    }
    this.map.needsUpdate = true;
  }
}
