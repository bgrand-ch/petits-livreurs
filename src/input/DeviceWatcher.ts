import type { Device, PadFamily } from '../config/input';

/** What the watcher reads of the gamepads and of the keyboard, after each poll. */
export interface WatchedPads {
  readonly connectedCount: number;
  readonly family: PadFamily | null;
  readonly used: boolean;
}
export interface WatchedKeyboard {
  readonly used: boolean;
}

/**
 * Follows what the child plays with, so the UI and the voice show the right keys: the device used
 * last. A gamepad plugged in is shown at once; unplugged while in use, it is "lost" until it comes
 * back or the keyboard takes over.
 */
export class DeviceWatcher {
  private current: Device = 'keyboard';
  private connected = false;
  private lost = false;

  constructor(
    private readonly pads: WatchedPads,
    private readonly keyboard: WatchedKeyboard,
  ) {}

  get device(): Device {
    return this.current;
  }
  get gamepadConnected(): boolean {
    return this.connected;
  }
  /** The gamepad in use was unplugged, and nothing has replaced it yet. */
  get gamepadLost(): boolean {
    return this.lost;
  }

  /** Call once per frame, after the poll. Returns true when the gamepad in use was just unplugged. */
  update(): boolean {
    const wasConnected = this.connected;
    const family = this.pads.family;
    this.connected = this.pads.connectedCount > 0;
    const justLost = wasConnected && !this.connected && this.current !== 'keyboard';
    if (justLost) {
      this.current = 'keyboard';
      this.lost = true;
    }
    if (this.connected) this.lost = false;

    const padInUse = this.pads.used || !wasConnected || this.current !== 'keyboard';
    if (this.keyboard.used && !this.pads.used) {
      this.current = 'keyboard';
      this.lost = false;
    } else if (family && padInUse) {
      this.current = family;
    }
    return justLost;
  }
}
