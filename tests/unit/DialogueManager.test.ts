import { describe, expect, it } from 'vitest';
import { DialogueManager, type VoicePlayer } from '../../src/audio/DialogueManager';
import type { LineId } from '../../src/game/dialogue/lines';

class FakePlayer implements VoicePlayer {
  readonly played: LineId[] = [];
  speaking = false;
  maxSimultaneous = 0;
  private current = 0;

  play(id: LineId): void {
    this.current += 1;
    this.maxSimultaneous = Math.max(this.maxSimultaneous, this.current);
    this.played.push(id);
    this.speaking = true;
  }
  stop(): void {
    if (this.speaking) this.current -= 1;
    this.speaking = false;
  }
  finish(): void {
    this.stop();
  }
}

function setup() {
  let time = 0;
  const player = new FakePlayer();
  const dialogue = new DialogueManager(player, () => time, 3);
  const advance = (seconds: number): void => {
    time += seconds;
    dialogue.update();
  };
  return { player, dialogue, advance };
}

describe('DialogueManager', () => {
  it('never plays two lines at the same time', () => {
    const { player, dialogue, advance } = setup();
    dialogue.say('bearOrder1');
    dialogue.say('letsGo');
    dialogue.say('rightWay', true);
    dialogue.say('count1', true);
    advance(1);
    expect(player.maxSimultaneous).toBe(1);
  });

  it('keeps a calm gap between non-priority lines and only the latest pending line', () => {
    const { player, dialogue, advance } = setup();
    dialogue.say('bearOrder1');
    dialogue.say('notInOrder');
    dialogue.say('allLoaded');
    player.finish();
    advance(0.1);
    expect(player.played).toEqual(['bearOrder1']);
    advance(1);
    expect(player.played).toEqual(['bearOrder1']);
    advance(2.5);
    expect(player.played).toEqual(['bearOrder1', 'allLoaded']);
  });

  it('lets a priority line interrupt the current one', () => {
    const { player, dialogue } = setup();
    dialogue.say('deliverPrompt');
    dialogue.say('count1', true);
    expect(player.played).toEqual(['deliverPrompt', 'count1']);
  });

  it('never repeats a line by itself', () => {
    const { player, dialogue, advance } = setup();
    dialogue.say('findIceCreamSign');
    player.finish();
    for (let i = 0; i < 100; i++) advance(1);
    expect(player.played).toEqual(['findIceCreamSign']);
  });

  it('stays silent when disabled and stops on pause', () => {
    const { player, dialogue } = setup();
    dialogue.say('bearOrder1');
    dialogue.stop();
    expect(player.speaking).toBe(false);
    dialogue.setEnabled(false);
    dialogue.say('letsGo', true);
    expect(player.played).toEqual(['bearOrder1']);
  });
});
