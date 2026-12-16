import { describe, expect, it } from 'vitest';
import type { GamepadMapping } from '../../src/config/input';
import { GAMEPAD_MAPPINGS, STANDARD_GAMEPAD_MAPPING } from '../../src/config/input';
import { DeviceWatcher } from '../../src/input/DeviceWatcher';
import { applyDeadzone, GamepadManager, padFamily, type PadLike } from '../../src/input/GamepadManager';
import { emptyButtons, keepPresses, withoutPresses, type InputSource, type PadState } from '../../src/input/InputActions';
import { InputMapper } from '../../src/input/InputMapper';
import { KeyboardSource } from '../../src/input/KeyboardSource';

function fakePad(id: string, pressedIndexes: number[] = [], axisX = 0, axisY = 0): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: pressedIndexes.includes(i), value: pressedIndexes.includes(i) ? 1 : 0 }));
  return { id, connected: true, buttons, axes: [axisX, axisY, 0, 0] };
}

class StubSource implements InputSource {
  state: PadState = { buttons: emptyButtons(), stickX: 0 };
  read(): PadState {
    return this.state;
  }
}

describe('GamepadManager', () => {
  it('maps the standard layout', () => {
    const manager = new GamepadManager(() => [fakePad('pad', [0, 3, 14])]);
    const state = manager.read();
    expect(state.buttons.a).toBe(true);
    expect(state.buttons.y).toBe(true);
    expect(state.buttons.left).toBe(true);
    expect(state.buttons.b).toBe(false);
  });

  it('applies the stick dead zone and rescales', () => {
    expect(applyDeadzone(0.1, 0.25)).toBe(0);
    expect(applyDeadzone(1, 0.25)).toBeCloseTo(1);
    expect(applyDeadzone(-1, 0.25)).toBeCloseTo(-1);
    expect(new GamepadManager(() => [fakePad('pad', [], 0.2)]).read().stickX).toBe(0);
  });

  it('reads the stick pushed up or down as the up or down arrow (speed, menus), not a slight tilt', () => {
    expect(new GamepadManager(() => [fakePad('pad', [], 0, -0.9)]).read().buttons.up).toBe(true);
    expect(new GamepadManager(() => [fakePad('pad', [], 0, 0.9)]).read().buttons.down).toBe(true);
    const slight = new GamepadManager(() => [fakePad('pad', [], 0, -0.3)]).read();
    expect(slight.buttons.up || slight.buttons.down).toBe(false);
  });

  it('merges two gamepads (two children, one truck)', () => {
    const manager = new GamepadManager(() => [fakePad('big', [0]), fakePad('small', [12])]);
    const state = manager.read();
    expect(state.buttons.a && state.buttons.up).toBe(true);
    expect(manager.connectedCount).toBe(2);
  });

  it('handles unplugging and plugging back in', () => {
    let pads: (PadLike | null)[] = [fakePad('pad', [0])];
    const manager = new GamepadManager(() => pads);
    expect(manager.read().buttons.a).toBe(true);
    expect(manager.activeDevice).toBe('pad');

    pads = [null];
    expect(manager.read().buttons.a).toBe(false);
    expect(manager.connectedCount).toBe(0);
    expect(manager.activeDevice).toBeNull();

    pads = [fakePad('pad', [1])];
    expect(manager.read().buttons.b).toBe(true);
    expect(manager.connectedCount).toBe(1);
  });

  it('accepts another mapping without code change (remapping)', () => {
    const swapped: GamepadMapping = {
      ...STANDARD_GAMEPAD_MAPPING,
      buttons: { ...STANDARD_GAMEPAD_MAPPING.buttons, a: [1], b: [0] },
    };
    const state = new GamepadManager(() => [fakePad('pad', [1])], { ...GAMEPAD_MAPPINGS, xbox: swapped }).read();
    expect(state.buttons.a).toBe(true);
    expect(state.buttons.b).toBe(false);
  });

  it('tells the family of a pad from its id, Xbox when unknown', () => {
    // Ids as given by Chrome, then by Firefox.
    expect(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)')).toBe('xbox');
    expect(padFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('playstation');
    expect(padFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('playstation');
    expect(padFamily('054c-0ce6-DualSense Wireless Controller')).toBe('playstation');
    expect(padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')).toBe('nintendo');
    expect(padFamily('57e-2009-Pro Controller')).toBe('nintendo');
    expect(padFamily('8BitDo Pro 2 (Vendor: 2dc8 Product: 6003)')).toBe('xbox');
    expect(padFamily('Some USB Gamepad')).toBe('xbox');
  });

  it('follows the letters printed on a Nintendo pad: A, on the right, stays "go"', () => {
    const state = new GamepadManager(() => [fakePad('Pro Controller (Vendor: 057e Product: 2009)', [1, 2])]).read();
    expect(state.buttons.a && state.buttons.y).toBe(true);
    expect(state.buttons.b).toBe(false);
  });
});

describe('DeviceWatcher', () => {
  const setup = () => {
    const pads = { connectedCount: 0, family: null as 'xbox' | 'playstation' | null, used: false };
    const keyboard = { used: false };
    return { pads, keyboard, watcher: new DeviceWatcher(pads, keyboard) };
  };

  it('starts with the keyboard, then follows the device used last', () => {
    const { pads, keyboard, watcher } = setup();
    watcher.update();
    expect(watcher.device).toBe('keyboard');
    Object.assign(pads, { connectedCount: 1, family: 'playstation' }); // plugged in: shown at once
    watcher.update();
    expect(watcher.device).toBe('playstation');
    keyboard.used = true;
    watcher.update();
    keyboard.used = false;
    watcher.update(); // an idle pad does not take over
    expect(watcher.device).toBe('keyboard');
    pads.used = true;
    watcher.update();
    expect(watcher.device).toBe('playstation');
  });

  it('reports the pad in use as lost, until it is back or the keyboard takes over', () => {
    const { pads, keyboard, watcher } = setup();
    const plug = (on: boolean): void => void Object.assign(pads, { connectedCount: on ? 1 : 0, family: on ? 'xbox' : null });
    plug(true);
    expect(watcher.update()).toBe(false);
    plug(false);
    expect(watcher.update()).toBe(true);
    expect(watcher.update()).toBe(false);
    expect([watcher.gamepadLost, watcher.device]).toEqual([true, 'keyboard']);
    plug(true);
    watcher.update();
    expect([watcher.gamepadLost, watcher.device]).toEqual([false, 'xbox']);
    plug(false);
    watcher.update();
    keyboard.used = true;
    watcher.update();
    expect(watcher.gamepadLost).toBe(false);
  });

  it('does not interrupt a child on the keyboard when an unused pad goes away', () => {
    const { pads, keyboard, watcher } = setup();
    Object.assign(pads, { connectedCount: 1, family: 'xbox' });
    keyboard.used = true;
    watcher.update();
    keyboard.used = false;
    Object.assign(pads, { connectedCount: 0, family: null });
    expect(watcher.update()).toBe(false);
    expect(watcher.gamepadLost).toBe(false);
  });
});

describe('InputMapper', () => {
  it('fires a long press only once', () => {
    const source = new StubSource();
    const mapper = new InputMapper([source]);
    source.state = { buttons: { ...emptyButtons(), start: true }, stickX: 0 };
    expect(mapper.poll().pressed.start).toBe(true);
    for (let i = 0; i < 100; i++) expect(mapper.poll().pressed.start).toBe(false);
  });

  it('cancels opposite directions to a stable zero', () => {
    const source = new StubSource();
    source.state = { buttons: { ...emptyButtons(), left: true, right: true }, stickX: 0 };
    expect(new InputMapper([source]).poll().steer).toBe(0);
  });

  it('merges sources and lets the stick act as an arrow in menus', () => {
    const pad = new StubSource();
    const keyboard = new StubSource();
    pad.state = { buttons: emptyButtons(), stickX: -0.8 };
    keyboard.state = { buttons: { ...emptyButtons(), a: true }, stickX: 0 };
    const result = new InputMapper([pad, keyboard]).poll();
    expect(result.held.a).toBe(true);
    expect(result.pressed.left).toBe(true);
    expect(result.steer).toBeCloseTo(-0.8);
  });
});

describe('keepPresses', () => {
  it('keeps a press polled on a frame without simulation step', () => {
    const source = new StubSource();
    const mapper = new InputMapper([source]);
    source.state = { buttons: { ...emptyButtons(), a: true }, stickX: 0 };
    const pressedFrame = mapper.poll();
    source.state = { buttons: emptyButtons(), stickX: 0 };
    const next = keepPresses(mapper.poll(), pressedFrame);
    expect(next.pressed.a).toBe(true);
    expect(next.held.a).toBe(false);
    expect(withoutPresses(next).pressed.a).toBe(false);
  });
});

describe('KeyboardSource', () => {
  const key = (type: string, code: string): Event => Object.assign(new Event(type), { code });

  it('maps keys, releases them and clears on blur', () => {
    const target = new EventTarget();
    const keyboard = new KeyboardSource(target);
    target.dispatchEvent(key('keydown', 'Space'));
    target.dispatchEvent(key('keydown', 'ArrowLeft'));
    expect(keyboard.read().buttons.a).toBe(true);
    expect(keyboard.read().buttons.left).toBe(true);

    target.dispatchEvent(key('keyup', 'Space'));
    expect(keyboard.read().buttons.a).toBe(false);

    target.dispatchEvent(new Event('blur'));
    expect(keyboard.read().buttons.left).toBe(false);
    keyboard.dispose();
  });

  it('never loses a tap shorter than one frame', () => {
    const target = new EventTarget();
    const keyboard = new KeyboardSource(target);
    target.dispatchEvent(key('keydown', 'Backspace'));
    target.dispatchEvent(key('keyup', 'Backspace'));
    expect(keyboard.read().buttons.b).toBe(true);
    expect(keyboard.used).toBe(true);
    expect(keyboard.read().buttons.b).toBe(false);
    expect(keyboard.used).toBe(false);
    keyboard.dispose();
  });

  it('keeps the browser from acting on a game key, Alt+← (previous page) included', () => {
    const target = new EventTarget();
    const keyboard = new KeyboardSource(target);
    const cancelable = (code: string, altKey = false): Event => Object.assign(new Event('keydown', { cancelable: true }), { code, altKey });
    for (const event of [cancelable('Space'), cancelable('Backspace'), cancelable('ArrowLeft', true)]) {
      target.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    keyboard.dispose();
  });

  it('leaves the browser shortcuts alone (Ctrl+P)', () => {
    const target = new EventTarget();
    const keyboard = new KeyboardSource(target);
    target.dispatchEvent(Object.assign(key('keydown', 'KeyP'), { ctrlKey: true }));
    expect(keyboard.read().buttons.start).toBe(false);
    keyboard.dispose();
  });
});
