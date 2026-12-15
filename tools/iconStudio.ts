/**
 * Dev tool (not shipped): renders the UI pictures from the pack models, so a product, a
 * character or a vehicle looks the same on screen and in the world (DRY, appendix A1).
 * Run with `npm run icons`, which opens this page in Playwright and writes assets/icons/*.png.
 */
import { AmbientLight, Box3, DirectionalLight, PerspectiveCamera, Scene, Sphere, Vector3, WebGLRenderer, type Object3D } from 'three';
import { ICON_RENDERS } from '../src/config/icons';
import { allModelSpecs } from '../src/config/models';
import { PALETTE } from '../src/config/palette';
import { ModelLibrary } from '../src/rendering/ModelLibrary';

const SIZE = 256;

async function main(): Promise<void> {
  // Every model the game uses, plus the ones only drawn as pictures (menu places).
  const models = await ModelLibrary.load([...allModelSpecs(), ...ICON_RENDERS.map((render) => render.spec)]);
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.setClearColor(0x000000, 0);
  document.body.append(renderer.domElement);

  const icons: Array<{ path: string; dataUrl: string }> = [];
  for (const render of ICON_RENDERS) {
    const scene = new Scene();
    scene.add(new AmbientLight('#ffffff', 2.2));
    const sun = new DirectionalLight('#ffffff', 2.4);
    sun.position.set(3, 6, 5);
    scene.add(sun);
    const object = models.create(render.spec);
    if (render.paint) models.paint(object, PALETTE.vehicleColours[render.paint.colour]!, render.paint.swatches);
    scene.add(object);
    const camera = frame(object, render.view);
    renderer.render(scene, camera);
    icons.push({ path: render.path, dataUrl: renderer.domElement.toDataURL('image/png') });
  }
  (window as unknown as { __icons: typeof icons }).__icons = icons;
}

/** A camera that fits the whole object, seen from `view` (a direction towards the camera). */
function frame(object: Object3D, view: readonly [number, number, number]): PerspectiveCamera {
  object.updateWorldMatrix(true, true);
  const sphere = new Box3().setFromObject(object).getBoundingSphere(new Sphere());
  const camera = new PerspectiveCamera(30, 1, 0.01, 100);
  const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.02;
  camera.position.copy(new Vector3(...view).normalize().multiplyScalar(distance).add(sphere.center));
  camera.lookAt(sphere.center);
  return camera;
}

void main();
