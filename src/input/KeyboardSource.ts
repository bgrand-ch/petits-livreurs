import { KEYBOARD_MAPPING } from '../config/input';
import { BUTTONS, emptyButtons, type Button, type InputSource, type PadState } from './InputActions';

/** Fallback keyboard (development and tests, GDD §9.1). No essential action depends on it. */
export class KeyboardSource implements InputSource {
  private readonly down = new Set<string>();
  /** Keys pressed since the last read: a tap shorter than one frame is never lost. */
  private readonly tapped = new Set<string>();
  private readonly codeToButton = new Map<string, Button>();

  private readonly onKeyDown = (event: Event): void => {
    const code = (event as KeyboardEvent).code;
    if (!this.codeToButton.has(code)) return;
    event.preventDefault();
    this.down.add(code);
    this.tapped.add(code);
  };

  private readonly onKeyUp = (event: Event): void => {
    this.down.delete((event as KeyboardEvent).code);
  };

  private readonly onBlur = (): void => {
    this.down.clear();
    this.tapped.clear();
  };

  constructor(
    private readonly target: EventTarget,
    mapping: Readonly<Record<Button, readonly string[]>> = KEYBOARD_MAPPING,
  ) {
    for (const button of BUTTONS) {
      for (const code of mapping[button]) this.codeToButton.set(code, button);
    }
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  read(): PadState {
    const buttons = emptyButtons();
    for (const code of [...this.down, ...this.tapped]) {
      const button = this.codeToButton.get(code);
      if (button) buttons[button] = true;
    }
    this.tapped.clear();
    return { buttons, stickX: 0 };
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.down.clear();
  }
}
