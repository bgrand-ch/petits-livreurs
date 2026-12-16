import { KEYBOARD_MAPPING } from '../config/input';
import { BUTTONS, emptyButtons, type Button, type InputSource, type PadState } from './InputActions';

/** The keyboard, a full way to play beside the gamepads (GDD §9.1). */
export class KeyboardSource implements InputSource {
  private readonly down = new Set<string>();
  /** Keys pressed since the last read: a tap shorter than one frame is never lost. */
  private readonly tapped = new Set<string>();
  private readonly codeToButton = new Map<string, Button>();
  private hasInput = false;

  private readonly onKeyDown = (event: Event): void => {
    const { code, ctrlKey, metaKey } = event as KeyboardEvent;
    // Browser shortcuts (Ctrl+P, Ctrl+C…) keep working and never act in the game. Alt is not one of
    // them: Alt+← would leave the game (previous page), so it counts as the plain arrow.
    if (ctrlKey || metaKey || !this.codeToButton.has(code)) return;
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

  /** A game key was in use at the last read. */
  get used(): boolean {
    return this.hasInput;
  }

  read(): PadState {
    const buttons = emptyButtons();
    for (const code of [...this.down, ...this.tapped]) {
      const button = this.codeToButton.get(code);
      if (button) buttons[button] = true;
    }
    this.hasInput = this.down.size + this.tapped.size > 0;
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
