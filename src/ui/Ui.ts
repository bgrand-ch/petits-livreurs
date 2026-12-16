import { keyIcon } from '../art/icons';
import type { Device } from '../config/input';
import { BUTTONS } from '../input/InputActions';
import type { Screen, UiContext } from './Screen';
import {
  CompleteScreen,
  CreditsScreen,
  DrivingHud,
  errorScreenMarkup,
  GamepadHint,
  JournalScreen,
  LevelScreen,
  LoadingScreen,
  MissionMapScreen,
  OrderScreen,
  PauseScreen,
  TrainingScreen,
} from './screens';

/** DOM layer above the 3D canvas. Each screen decides on its own when it is visible. */
export class Ui {
  readonly root: HTMLElement;
  private readonly screens: readonly Screen[] = [
    new MissionMapScreen(),
    new CreditsScreen(),
    new LevelScreen(),
    new JournalScreen(),
    new OrderScreen(),
    new LoadingScreen(),
    new DrivingHud(),
    new CompleteScreen(),
    new TrainingScreen(),
    new PauseScreen(),
    new GamepadHint(),
  ];

  private device: Device | null = null;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'ui';
    for (const screen of this.screens) this.root.appendChild(screen.element);
    container.appendChild(this.root);
  }

  update(context: UiContext): void {
    if (context.device !== this.device) {
      this.device = context.device;
      // The small key in the corner of the selected tile (a CSS pseudo-element).
      this.root.style.setProperty('--confirm-key', `url('${keyIcon(this.device, 'a')}')`);
    }
    for (const button of BUTTONS) this.root.classList.toggle(`held-${button}`, context.held[button]);
    for (const screen of this.screens) screen.update(context);
  }

  showError(): void {
    this.root.innerHTML = errorScreenMarkup(this.device ?? 'keyboard');
  }
}
