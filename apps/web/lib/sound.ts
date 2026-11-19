/**
 * Звуковой слой §4.9. Контекст WebAudio создаётся и возобновляется (resume)
 * только из обработчика пользовательского жеста (unlock) — никакого autoplay.
 * Мастер-гейн 0.13, выключение одним переключателем мгновенно обнуляет гейн.
 * Модуль не знает о React и принимает зависимости для unit-теста.
 */

export const SOUND_STORAGE_KEY = "php-ex:sound";
export const MASTER_GAIN = 0.13;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

interface ParamLike {
  value: number;
}
interface GainNodeLike {
  gain: ParamLike;
  connect(node: unknown): unknown;
}
interface OscillatorLike {
  frequency: ParamLike;
  type: string;
  connect(node: unknown): unknown;
  start(when?: number): void;
  stop(when?: number): void;
}
export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  createGain(): GainNodeLike;
  createOscillator(): OscillatorLike;
  resume(): Promise<void> | void;
}
export type AudioContextFactory = () => AudioContextLike | null;

function browserStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    // доступ к localStorage запрещён — работаем без персистентности
  }
  return null;
}

function browserFactory(): AudioContextFactory {
  return () => {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    return new Ctor() as unknown as AudioContextLike;
  };
}

export class SoundManager {
  private enabled = true;
  private storage: StorageLike | null;
  private factory: AudioContextFactory;
  private context: AudioContextLike | null = null;
  private master: GainNodeLike | null = null;

  constructor(options?: { storage?: StorageLike | null; factory?: AudioContextFactory }) {
    this.storage = options?.storage === undefined ? browserStorage() : options.storage;
    this.factory = options?.factory ?? browserFactory();
    if (this.storage?.getItem(SOUND_STORAGE_KEY) === "off") this.enabled = false;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isUnlocked(): boolean {
    return this.context !== null;
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    this.storage?.setItem(SOUND_STORAGE_KEY, next ? "on" : "off");
    if (next) this.unlock();
    else this.applyMute();
  }

  toggle(): void {
    this.setEnabled(!this.enabled);
  }

  /** Только из обработчика пользовательского жеста: клик по кнопке или отправка. */
  unlock(): void {
    if (!this.enabled) return;
    if (!this.context) {
      const created = this.factory();
      if (!created) return;
      this.context = created;
      this.master = created.createGain();
      this.master.gain.value = MASTER_GAIN;
      this.master.connect(created.destination);
    }
    if (this.context.state === "suspended") void this.context.resume();
    this.applyMute();
  }

  private applyMute(): void {
    if (this.master) this.master.gain.value = this.enabled ? MASTER_GAIN : 0;
  }

  private tone(frequency: number, offset: number, duration: number, type: "sine" | "sawtooth" = "sine"): void {
    if (!this.enabled || !this.context || !this.master) return;
    const osc = this.context.createOscillator();
    osc.frequency.value = frequency;
    osc.type = type;
    osc.connect(this.master);
    const start = this.context.currentTime + offset;
    osc.start(start);
    osc.stop(start + duration);
  }

  /** Клик отправки — короткий щелчок. */
  submit(): void {
    this.tone(420, 0, 0.05);
  }

  /** Тик пройденного теста. */
  testTick(): void {
    this.tone(880, 0, 0.03);
  }

  /** Арпеджио на AC. */
  success(): void {
    [523, 659, 784].forEach((frequency, index) => this.tone(frequency, index * 0.08, 0.12));
  }

  /** Низкий буз на WA/CE. */
  failure(): void {
    this.tone(120, 0, 0.22, "sawtooth");
  }
}

/** Синглтон для клиентских компонентов. */
export const sound = new SoundManager();
