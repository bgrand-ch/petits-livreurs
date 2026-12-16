import { describe, expect, it } from 'vitest';
import { DialogueManager, type VoicePlayer } from '../../src/audio/DialogueManager';
import { LINES, lineText, type LineId } from '../../src/game/dialogue/lines';

class FakePlayer implements VoicePlayer {
  readonly played: string[] = [];
  speaking = false;
  maxSimultaneous = 0;
  private current = 0;

  play(text: string): void {
    if (this.speaking) this.current -= 1; // a new play replaces what was said
    this.current += 1;
    this.maxSimultaneous = Math.max(this.maxSimultaneous, this.current);
    this.played.push(text);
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
    dialogue.say('lionHello');
    dialogue.say('letsGo');
    dialogue.say('rightWay', true);
    dialogue.say('count1', true);
    advance(1);
    expect(player.maxSimultaneous).toBe(1);
  });

  it('keeps a calm gap between non-priority lines and only the latest pending line', () => {
    const { player, dialogue, advance } = setup();
    dialogue.say('lionHello');
    dialogue.say('notInOrder');
    dialogue.say('allLoaded');
    player.finish();
    advance(0.1);
    expect(player.played).toEqual([LINES.lionHello]);
    advance(1);
    expect(player.played).toEqual([LINES.lionHello]);
    advance(2.5);
    expect(player.played).toEqual([LINES.lionHello, LINES.allLoaded]);
  });

  it('lets a priority line interrupt the current one', () => {
    const { player, dialogue } = setup();
    dialogue.say('deliverPrompt');
    dialogue.say('count1', true);
    expect(player.played).toEqual([lineText('deliverPrompt', 'xbox'), LINES.count1]);
  });

  it('never repeats a line by itself', () => {
    const { player, dialogue, advance } = setup();
    dialogue.say('findIceCreamSign');
    player.finish();
    for (let i = 0; i < 100; i++) advance(1);
    expect(player.played).toEqual([LINES.findIceCreamSign]);
  });

  it('stays silent when disabled and stops on pause', () => {
    const { player, dialogue } = setup();
    dialogue.say('lionHello');
    dialogue.stop();
    expect(player.speaking).toBe(false);
    dialogue.setEnabled(false);
    dialogue.say('letsGo', true);
    expect(player.played).toEqual([LINES.lionHello]);
  });

  it('names a menu choice once the selection rests, cutting what was said; scrolling stays quiet', () => {
    let time = 0;
    const player = new FakePlayer();
    const dialogue = new DialogueManager(player, () => time, 3, 0.4);
    const advance = (seconds: number): void => {
      time += seconds;
      dialogue.update();
    };
    dialogue.say('lionHello');
    dialogue.sayLabel('Niveau un');
    advance(0.2);
    dialogue.sayLabel('Niveau deux'); // scrolled on before the first was said
    advance(0.2);
    expect(player.played).toEqual([LINES.lionHello]);
    advance(0.25);
    expect(player.played).toEqual([LINES.lionHello, 'Niveau deux']);
    expect(player.maxSimultaneous).toBe(1);
    // Stopping (pause, mission change) forgets a label not said yet.
    dialogue.sayLabel('Niveau trois');
    dialogue.stop();
    advance(1);
    expect(player.played).toEqual([LINES.lionHello, 'Niveau deux']);
  });
});

describe('lineText', () => {
  it('names the key of the device in use, and never leaves a blank', () => {
    expect(lineText('deliverPrompt', 'nintendo')).toBe('Appuie sur A pour livrer la commande.');
    expect(lineText('deliverPrompt', 'playstation')).toBe('Appuie sur la croix pour livrer la commande.');
    expect(lineText('trainingSlowDown', 'keyboard')).toBe('Appuie sur la flèche du bas pour ralentir.');
    for (const line of Object.keys(LINES) as LineId[]) {
      for (const device of ['xbox', 'playstation', 'nintendo', 'keyboard'] as const) expect(lineText(line, device)).not.toMatch(/[{}]/);
    }
  });
});
