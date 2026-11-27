// Música lo-fi sintetizada con Web Audio: acordes cálidos, bajo, un piano eléctrico suave y percusión
// hecha con clics de teclado mecánico (el «hi-hat» es una tecla y el «redoblante» es la barra espaciadora).
// Todo se genera en el navegador: no hay archivos de audio. Arranca solo con un gesto de la persona.

export type Sfx = 'enter' | 'back' | 'key' | 'tick' | 'rewind';

const BPM = 78;
const STEP = 60 / BPM / 4; // semicorchea
const VOLUME = 0.85;

// Fmaj7, Em7, Dm7, Cmaj7: el clásico loop de cuatro compases.
const CHORDS = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59],
];
const SCALE = [64, 67, 69, 72, 74, 76, 79]; // pentatónica de do, registro medio

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function mulberry(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type AudioCtor = typeof AudioContext;

export class Lofi {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private fx!: GainNode;
  private pad!: BiquadFilterNode;
  private wow!: GainNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private step = 0;
  private next = 0;
  private muted = false;
  private hidden = false;
  private rnd = mulberry(2026);
  private melody: (number | null)[] = [];

  get started(): boolean {
    return this.ac !== null;
  }

  get audible(): boolean {
    return this.ac !== null && !this.muted && !this.hidden;
  }

  /** Crea el audio y arranca el loop. Llamar solo desde un gesto (click, tecla). */
  start(): boolean {
    if (this.ac) {
      this.apply();
      return true;
    }
    const Ctor: AudioCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return false;
    let ac: AudioContext;
    try {
      ac = new Ctor({ latencyHint: 'playback' });
    } catch {
      return false;
    }
    this.ac = ac;

    // Cadena: música y efectos → filtro «lo-fi» → volumen → compresor → salida.
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 6200;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    this.master = ac.createGain();
    this.master.gain.value = 0;
    this.music = ac.createGain();
    this.music.gain.value = 1;
    this.fx = ac.createGain();
    this.fx.gain.value = 0.7;
    this.music.connect(tone);
    this.fx.connect(tone);
    tone.connect(this.master);
    this.master.connect(comp);
    comp.connect(ac.destination);

    // Los acordes pasan por un filtro bajo y una oscilación lenta de afinación (como una cinta gastada).
    this.pad = ac.createBiquadFilter();
    this.pad.type = 'lowpass';
    this.pad.frequency.value = 1800;
    this.pad.Q.value = 0.4;
    this.pad.connect(this.music);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.42;
    this.wow = ac.createGain();
    this.wow.gain.value = 7;
    lfo.connect(this.wow);
    lfo.start();

    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Ruido de vinilo de fondo.
    const crackle = ac.createBufferSource();
    crackle.buffer = this.noise;
    crackle.loop = true;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const cg = ac.createGain();
    cg.gain.value = 0.009;
    crackle.connect(hp);
    hp.connect(cg);
    cg.connect(this.music);
    crackle.start();

    // Una melodía de 4 compases que se repite con pequeñas variaciones.
    for (let i = 0; i < 32; i++) {
      const r = this.rnd();
      this.melody.push(r < 0.38 ? (SCALE[Math.floor(this.rnd() * SCALE.length)] ?? 72) : null);
    }

    void ac.resume();
    this.next = ac.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.apply(1.6);
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.apply();
  }

  /** La pestaña quedó en segundo plano: silencio y pausa del reloj de audio. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.apply();
  }

  sfx(kind: Sfx): void {
    const ac = this.ac;
    if (!ac || !this.audible || ac.state !== 'running') return;
    const t = ac.currentTime + 0.01;
    if (kind === 'enter') {
      this.key(this.fx, t, 0.5, 0.85);
      this.thock(this.fx, t + 0.05, 0.28);
    } else if (kind === 'back') {
      this.key(this.fx, t, 0.4, 1.1);
    } else if (kind === 'key') {
      this.key(this.fx, t, 0.22 + Math.random() * 0.12, 0.9 + Math.random() * 0.3);
    } else if (kind === 'tick') {
      this.key(this.fx, t, 0.08, 1.4);
    } else {
      // Rebobinado: una ráfaga de teclas cada vez más lenta.
      let at = t;
      for (let i = 0; i < 14; i++) {
        this.key(this.fx, at, 0.16, 1 + Math.random() * 0.4);
        at += 0.035 + i * 0.012;
      }
    }
  }

  private apply(fade = 0.25): void {
    const ac = this.ac;
    if (!ac) return;
    const on = !this.muted && !this.hidden;
    const now = ac.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (on) {
      if (ac.state === 'suspended') void ac.resume();
      g.linearRampToValueAtTime(VOLUME, now + fade);
    } else {
      g.linearRampToValueAtTime(0, now + 0.18);
      // Suspender ahorra batería; el reloj del audio se detiene y el loop sigue donde quedó.
      window.setTimeout(() => {
        if ((this.muted || this.hidden) && ac.state === 'running') void ac.suspend();
      }, 260);
    }
  }

  private schedule(): void {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    if (this.next < ac.currentTime - 0.2) this.next = ac.currentTime + 0.05; // nos atrasamos: retomamos
    while (this.next < ac.currentTime + 0.2) {
      this.play(this.step, this.next);
      this.step++;
      this.next += STEP;
    }
  }

  private play(step: number, t: number): void {
    const s16 = step % 16;
    const bar = Math.floor(step / 16);
    const chord = CHORDS[bar % 4] ?? CHORDS[0]!;
    const swing = s16 % 2 ? STEP * 0.16 : 0;
    const drums = bar >= 1; // el primer compás es solo acordes y teclas

    if (s16 === 0) {
      chord.forEach((note, i) => this.padNote(note, t + i * 0.014, STEP * 16 * 0.98, i % 2 ? 6 : -6));
      this.bass(chord[0]! - 12, t, STEP * 7);
    }
    if (s16 === 8) this.bass(chord[0]! - 12, t, STEP * 6, 0.7);

    if (drums) {
      if (s16 === 0 || s16 === 10 || (s16 === 7 && bar % 4 === 3)) this.kick(t, s16 === 0 ? 0.55 : 0.4);
      if (s16 === 4 || s16 === 12) this.thock(this.music, t, 0.32);
      if (s16 % 2 === 0) this.key(this.music, t + swing, s16 % 4 === 0 ? 0.09 : 0.06, 1.25);
    }

    // Alguien escribe: ráfagas cortas de teclas, como una palabra.
    if (s16 === 2 && this.rnd() < 0.7) {
      const letters = 3 + Math.floor(this.rnd() * 5);
      let at = t + this.rnd() * STEP;
      for (let i = 0; i < letters; i++) {
        this.key(this.music, at, 0.05 + this.rnd() * 0.05, 0.85 + this.rnd() * 0.35);
        at += 0.07 + this.rnd() * 0.06;
      }
    }

    // Piano eléctrico en corcheas, desde el primer compás.
    if (s16 % 2 === 0) {
      const note = this.melody[((bar % 4) * 8 + s16 / 2) % 32];
      const vary = bar % 8 >= 4 && this.rnd() < 0.25;
      if (note && !vary) this.keys(note, t + swing, STEP * 5);
    }
  }

  private padNote(midi: number, t: number, dur: number, detune: number): void {
    const ac = this.ac!;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = mtof(midi);
    o.detune.value = detune;
    this.wow.connect(o.detune);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.18);
    g.gain.setValueAtTime(0.055, t + dur - 0.6);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.pad);
    o.start(t);
    o.stop(t + dur + 0.05);
    o.onended = () => {
      try {
        this.wow.disconnect(o.detune);
      } catch {
        /* ya desconectado */
      }
    };
  }

  private bass(midi: number, t: number, dur: number, gain = 1): void {
    const ac = this.ac!;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2 * gain, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.music);
    // La fundamental más una octava arriba: los parlantes de notebook y celular no reproducen graves.
    [1, 2].forEach((mult, i) => {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = mtof(midi) * mult;
      const og = ac.createGain();
      og.gain.value = i ? 0.45 : 1;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }

  private keys(midi: number, t: number, dur: number): void {
    const ac = this.ac!;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(this.music);
    [1, 2].forEach((mult, i) => {
      const o = ac.createOscillator();
      o.type = i ? 'triangle' : 'sine';
      o.frequency.value = mtof(midi) * mult;
      const og = ac.createGain();
      og.gain.value = i ? 0.18 : 1;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + dur + 0.05);
    });
  }

  private kick(t: number, gain: number): void {
    const ac = this.ac!;
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g);
    g.connect(this.music);
    o.start(t);
    o.stop(t + 0.35);
  }

  private burst(dest: AudioNode, t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q: number, rate = 1): void {
    const ac = this.ac!;
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }

  /** Tecla mecánica: el clic del interruptor, el golpe contra el fondo y un poco de cuerpo. */
  private key(dest: AudioNode, t: number, vel: number, pitch: number): void {
    const ac = this.ac!;
    this.burst(dest, t, 0.018, vel, 'bandpass', 4200 * pitch, 1.4);
    this.burst(dest, t + 0.011, 0.04, vel * 0.7, 'bandpass', 1700 * pitch, 2.2);
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(380 * pitch, t + 0.008);
    o.frequency.exponentialRampToValueAtTime(170 * pitch, t + 0.05);
    const g = ac.createGain();
    g.gain.setValueAtTime(vel * 0.22, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g);
    g.connect(dest);
    o.start(t + 0.008);
    o.stop(t + 0.07);
  }

  /** Barra espaciadora: más grave y con más cuerpo. Hace de redoblante. */
  private thock(dest: AudioNode, t: number, vel: number): void {
    const ac = this.ac!;
    this.burst(dest, t, 0.012, vel * 0.6, 'highpass', 3800, 0.7);
    this.burst(dest, t + 0.004, 0.11, vel, 'bandpass', 950, 0.9);
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(95, t + 0.09);
    const g = ac.createGain();
    g.gain.setValueAtTime(vel * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.14);
  }
}
