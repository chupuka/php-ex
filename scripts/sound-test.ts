import assert from "node:assert/strict";
import { MASTER_GAIN, SOUND_STORAGE_KEY, SoundManager, type AudioContextFactory, type AudioContextLike } from "../apps/web/lib/sound";

/* Unit-тест звукового менеджера §4.9 с подставным WebAudio и localStorage. */

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    _data: data,
  };
}

interface FakeContextOptions { suspended?: boolean }

function fakeFactory(calls: { created: number; resumed: number; tones: number[] }, options: FakeContextOptions = {}): AudioContextFactory {
  return () => {
    calls.created++;
    let gainValue = MASTER_GAIN;
    const master = {
      gain: { get value() { return gainValue; }, set value(v: number) { gainValue = v; } },
      connect: () => undefined,
    };
    const context: AudioContextLike = {
      currentTime: 0,
      state: options.suspended ? "suspended" : "running",
      destination: {},
      createGain: () => ({
        gain: {
          get value() { return gainValue; },
          set value(v: number) { gainValue = v; calls.tones.push(v); },
        },
        connect: () => undefined,
      }),
      createOscillator: () => ({
        frequency: { value: 0 },
        type: "sine",
        connect: () => undefined,
        start: () => undefined,
        stop: () => undefined,
      }),
      resume: () => { calls.resumed++; },
    };
    // сохраняем мастер-гейн доступным через замыкание
    Object.defineProperty(context, "__master", { value: master });
    return context;
  };
}

const results: string[] = [];
function check(label: string, fn: () => void) {
  fn();
  results.push(`PASS  ${label}`);
}

function main() {
  // 1. По умолчанию включён, контекст не создаётся до жеста.
  const calls = { created: 0, resumed: 0, tones: [] as number[] };
  const storage = fakeStorage();
  const manager = new SoundManager({ storage, factory: fakeFactory(calls) });
  check("по умолчанию включён и не создаёт контекст до unlock", () => {
    assert.equal(manager.isEnabled(), true);
    assert.equal(calls.created, 0);
    assert.equal(manager.isUnlocked(), false);
  });

  // 2. unlock по жесту создаёт контекст и resume при suspended.
  const suspendedCalls = { created: 0, resumed: 0, tones: [] as number[] };
  const suspended = new SoundManager({ storage: fakeStorage(), factory: fakeFactory(suspendedCalls, { suspended: true }) });
  check("unlock создаёт контекст и вызывает resume", () => {
    suspended.unlock();
    assert.equal(suspendedCalls.created, 1);
    assert.equal(suspendedCalls.resumed, 1);
    assert.equal(suspended.isUnlocked(), true);
  });

  // 3. Персистентность: off из storage → выключен; toggle пишет в storage.
  const offStorage = fakeStorage();
  offStorage.setItem(SOUND_STORAGE_KEY, "off");
  const off = new SoundManager({ storage: offStorage, factory: fakeFactory({ created: 0, resumed: 0, tones: [] }) });
  check("состояние off загружается из storage", () => {
    assert.equal(off.isEnabled(), false);
    assert.equal(off.isUnlocked(), false);
  });

  const persistStorage = fakeStorage();
  const persist = new SoundManager({ storage: persistStorage, factory: fakeFactory({ created: 0, resumed: 0, tones: [] }) });
  check("toggle персистит в localStorage", () => {
    persist.toggle();
    assert.equal(persist.isEnabled(), false);
    assert.equal(persistStorage.getItem(SOUND_STORAGE_KEY), "off");
    persist.toggle();
    assert.equal(persist.isEnabled(), true);
    assert.equal(persistStorage.getItem(SOUND_STORAGE_KEY), "on");
  });

  // 4. Mute мгновенно глушит мастер-гейн, события не создают новые тона.
  const muteCalls = { created: 0, resumed: 0, tones: [] as number[] };
  let masterGain = 0;
  const muteFactory: AudioContextFactory = () => {
    muteCalls.created++;
    masterGain = MASTER_GAIN;
    return {
      currentTime: 0,
      state: "running",
      destination: {},
      createGain: () => ({
        gain: { get value() { return masterGain; }, set value(v: number) { masterGain = v; muteCalls.tones.push(v); } },
        connect: () => undefined,
      }),
      createOscillator: () => ({ frequency: { value: 0 }, type: "sine", connect: () => undefined, start: () => undefined, stop: () => undefined }),
      resume: () => undefined,
    };
  };
  const mute = new SoundManager({ storage: fakeStorage(), factory: muteFactory });
  check("мастер-гейн = 0.13 после unlock", () => {
    mute.unlock();
    assert.equal(masterGain, MASTER_GAIN);
  });
  check("выключение одной кнопкой мгновенно обнуляет гейн", () => {
    const tonesBefore = muteCalls.tones.filter((v) => v === MASTER_GAIN).length;
    mute.setEnabled(false);
    assert.equal(masterGain, 0);
    mute.success();
    mute.failure();
    mute.submit();
    mute.testTick();
    assert.equal(masterGain, 0, "события не должны включать звук обратно");
    assert.equal(muteCalls.tones.filter((v) => v === MASTER_GAIN).length, tonesBefore, "новые тоны не создаются при mute");
  });
  check("повторный unlock не создаёт второй контекст", () => {
    const before = muteCalls.created;
    mute.setEnabled(true);
    mute.unlock();
    assert.equal(muteCalls.created, before);
    assert.equal(masterGain, MASTER_GAIN);
  });

  console.log(results.join("\n"));
  console.log(`\nSound manager unit: ${results.length}/${results.length} passed`);
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
