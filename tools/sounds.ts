// Dev tool (npm run dev, then /tools/sounds.html): one button per sound of the game, to listen and tune.
import { AudioManager } from '../src/audio/AudioManager';
import type { EffectId } from '../src/config/audio';

const SOUNDS = {
  Animaux: {
    moo: 'Vache', woof: 'Chien', meow: 'Chat', oink: 'Cochon, sanglier', cheep: 'Poussin', trumpet: 'Éléphant', chatter: 'Singe', roar: 'Lion', yip: 'Renard',
    squeak: 'Lapine, castor', bleat: 'Panda, cerf', buzz: 'Abeille', squawk: 'Perroquet, pingouin', hum: 'Girafe', bird: 'Oiseau au loin', plop: 'Poisson', pop: 'Chenille, surprise',
  },
  Véhicules: { horn: 'Klaxon', whistle: 'Sifflet du train', bell: 'Passage à niveau', bump: 'Bosse', splash: 'Flaque', fall: 'Marchandise tombée' },
  Lavage: { foam: 'Mousse', scrub: 'Brosses', rinse: 'Rinçage', sparkle: 'Tout propre' },
  'Menus et livraison': { select: 'Sélection', validate: 'Validation', load: 'Chargement', return: 'Retour sur l’étagère', unload: 'Déchargement', yum: 'Miam !', star: 'Étoile' },
} as const satisfies Record<string, Partial<Record<EffectId, string>>>;

const audio = new AudioManager();
const main = document.querySelector('#sounds')!;
for (const [group, sounds] of Object.entries(SOUNDS)) {
  const title = document.createElement('h2');
  title.textContent = group;
  const row = document.createElement('div');
  row.className = 'sounds';
  for (const [id, name] of Object.entries(sounds) as Array<[EffectId, string]>) {
    const button = document.createElement('button');
    const code = document.createElement('small');
    code.textContent = id;
    button.append(name, code);
    button.addEventListener('click', () => {
      audio.unlock();
      setTimeout(() => audio.play(id), 100); // The first click also has to wake the audio up.
    });
    row.append(button);
  }
  main.append(title, row);
}
