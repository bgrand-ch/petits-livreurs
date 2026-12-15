import { describe, expect, it } from 'vitest';
import { GameState, TRANSITIONS, type GameStateId } from '../../src/game/GameState';

function stateAt(target: GameStateId): GameState {
  const toOrder: GameStateId[] = ['MISSION_MAP', 'LEVEL_SELECT', 'ORDER_PRESENTATION'];
  const path: Record<string, GameStateId[]> = {
    BOOT: [],
    MISSION_MAP: ['MISSION_MAP'],
    LEVEL_SELECT: ['MISSION_MAP', 'LEVEL_SELECT'],
    JOURNAL: ['MISSION_MAP', 'JOURNAL'],
    ORDER_PRESENTATION: toOrder,
    LOADING: [...toOrder, 'LOADING'],
    DRIVING: [...toOrder, 'LOADING', 'DRIVING'],
    ROUTE_DECISION: [...toOrder, 'LOADING', 'DRIVING', 'ROUTE_DECISION'],
    ARRIVAL: [...toOrder, 'LOADING', 'DRIVING', 'ARRIVAL'],
    DELIVERY: [...toOrder, 'LOADING', 'DRIVING', 'ARRIVAL', 'DELIVERY'],
    MISSION_COMPLETE: [...toOrder, 'LOADING', 'DRIVING', 'ARRIVAL', 'DELIVERY', 'MISSION_COMPLETE'],
  };
  const state = new GameState();
  for (const step of path[target]!) state.go(step as Exclude<GameStateId, 'PAUSED'>);
  return state;
}

describe('GameState', () => {
  it('starts in BOOT and only accepts transitions from the table', () => {
    const state = new GameState();
    expect(state.current).toBe('BOOT');
    expect(() => state.go('DRIVING')).toThrow();
    state.go('MISSION_MAP');
    expect(state.current).toBe('MISSION_MAP');
  });

  it('every state in the table can reach MISSION_MAP again (no trap)', () => {
    for (const from of Object.keys(TRANSITIONS)) {
      const seen = new Set<string>();
      const queue = [from];
      while (queue.length) {
        const s = queue.shift()!;
        if (seen.has(s)) continue;
        seen.add(s);
        queue.push(...TRANSITIONS[s as keyof typeof TRANSITIONS]);
      }
      expect(seen.has('MISSION_MAP')).toBe(true);
    }
  });

  it('can pause from every play state except BOOT, and resume to the exact same state', () => {
    for (const id of Object.keys(TRANSITIONS) as Exclude<GameStateId, 'PAUSED'>[]) {
      const state = stateAt(id);
      state.pause();
      if (id === 'BOOT') {
        expect(state.isPaused).toBe(false);
        continue;
      }
      expect(state.current).toBe('PAUSED');
      expect(state.playState).toBe(id);
      expect(() => state.go('MISSION_MAP')).toThrow();
      state.resume();
      expect(state.current).toBe(id);
    }
  });
});
