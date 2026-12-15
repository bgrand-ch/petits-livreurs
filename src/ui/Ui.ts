import type { Screen, UiContext } from './Screen';
import {
  CompleteScreen,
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

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'ui';
    for (const screen of this.screens) this.root.appendChild(screen.element);
    container.appendChild(this.root);
  }

  update(context: UiContext): void {
    for (const screen of this.screens) screen.update(context);
  }

  showError(): void {
    this.root.innerHTML = errorScreenMarkup();
  }
}
