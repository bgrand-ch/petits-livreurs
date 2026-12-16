import './ui/styles.css';
import { App } from './app/App';
import { resolveQuality } from './config/quality';
import { MISSIONS, TRAINING_MISSIONS } from './game/mission/missions';
import { allModelSpecs } from './config/models';
import { ModelLibrary } from './rendering/ModelLibrary';
import { supportsWebGL2 } from './rendering/Renderer';

const container = document.getElementById('app');
if (!container) throw new Error('Missing #app container');

if (!supportsWebGL2()) {
  // Player-facing message (French): calm, no technical jargon.
  container.innerHTML = `<div class="screen error visible"><p>Cet ordinateur ne peut pas afficher le jeu en 3D.</p></div>`;
} else {
  const params = new URLSearchParams(window.location.search);
  const timeScale = import.meta.env.DEV ? Number(params.get('speed') ?? 1) || 1 : 1;
  // The models are local files: loading them takes a moment, then the game starts.
  const models = await ModelLibrary.load(allModelSpecs());
  new App(container, {
    models,
    missions: MISSIONS,
    training: TRAINING_MISSIONS,
    quality: resolveQuality(params.get('quality')),
    timeScale,
    debug: import.meta.env.DEV,
    fullscreenOnInput: import.meta.env.PROD,
  }).start();
}
