/**
 * Explicit game state machine (GDD §17.1). Every allowed transition is listed in one table.
 * MAIN_MENU and MISSION_INTRO are not needed yet: the mission map is the home screen and the
 * order presentation introduces the mission (KISS / YAGNI).
 */
export type GameStateId =
  | 'BOOT'
  | 'MISSION_MAP'
  | 'LEVEL_SELECT'
  | 'JOURNAL'
  | 'ORDER_PRESENTATION'
  | 'LOADING'
  | 'DRIVING'
  | 'ROUTE_DECISION'
  | 'ARRIVAL'
  | 'DELIVERY'
  | 'MISSION_COMPLETE'
  | 'PAUSED';

type PlayState = Exclude<GameStateId, 'PAUSED'>;

export const TRANSITIONS: Readonly<Record<PlayState, readonly PlayState[]>> = {
  BOOT: ['MISSION_MAP'],
  MISSION_MAP: ['LEVEL_SELECT', 'JOURNAL'],
  LEVEL_SELECT: ['ORDER_PRESENTATION', 'MISSION_MAP'],
  JOURNAL: ['MISSION_MAP'],
  ORDER_PRESENTATION: ['LOADING', 'MISSION_MAP'],
  LOADING: ['DRIVING'],
  DRIVING: ['ROUTE_DECISION', 'ARRIVAL'],
  ROUTE_DECISION: ['DRIVING'],
  ARRIVAL: ['DELIVERY'],
  DELIVERY: ['MISSION_COMPLETE'],
  MISSION_COMPLETE: ['ORDER_PRESENTATION', 'MISSION_MAP'],
};

export class GameState {
  private state: GameStateId = 'BOOT';
  private pausedFrom: PlayState | null = null;

  get current(): GameStateId {
    return this.state;
  }

  get isPaused(): boolean {
    return this.state === 'PAUSED';
  }

  /** The state to resume after a pause, or the current state when not paused. */
  get playState(): PlayState {
    return this.pausedFrom ?? (this.state as PlayState);
  }

  can(to: PlayState): boolean {
    return !this.isPaused && TRANSITIONS[this.state as PlayState].includes(to);
  }

  go(to: PlayState): void {
    if (!this.can(to)) throw new Error(`Illegal game state transition ${this.state} → ${to}`);
    this.state = to;
  }

  /** Pause is possible from any state except BOOT (GDD §21.4). */
  pause(): void {
    if (this.isPaused || this.state === 'BOOT') return;
    this.pausedFrom = this.state as PlayState;
    this.state = 'PAUSED';
  }

  /** Resuming restores exactly the state that was paused. */
  resume(): void {
    if (!this.pausedFrom) return;
    this.state = this.pausedFrom;
    this.pausedFrom = null;
  }

  togglePause(): void {
    if (this.isPaused) this.resume();
    else this.pause();
  }
}
