// Run blender -b --python blender/fans.py first, then npm run dev and node tools/bake-crowd.mjs.
// Render each bird from front to back. The shader mirrors the other half-turn.
import { chromium } from 'playwright';
import sharp from 'sharp';

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.route('**/models/fan*.glb', route => route.fulfill({ path: 'blender/out/crowd/' + route.request().url().split('/').pop() }));
  await page.goto((process.env.BASE ?? 'http://localhost:5190/') + '?skip&test');
  await page.waitForFunction('window.ready', null, { timeout: 60000 });
  const png = await page.evaluate(async () => {
    window.hold = true;
    const { Character } = await import('/src/render/character.js');
    const T = window.THREE, renderer = pipe.renderer, scene = new T.Scene();
    // The track lights the atlas again. Bake soft form shadows without the racer's bright feather rim.
    const light = new T.DirectionalLight('#fff1db', 1.65), rim = new T.DirectionalLight('#badfff', 0.5);
    scene.add(light, rim, new T.HemisphereLight('#fffaff', '#edc3b2', 1.45));
    scene.environment = game.film.arena.world.scene.environment;
    scene.environmentIntensity = 0.32;
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    const size = 192, rt = new T.WebGLRenderTarget(size, size, { type: T.FloatType, samples: 4 });
    const canvas = document.createElement('canvas');
    canvas.width = size * 20;
    canvas.height = size * 12;
    const ctx = canvas.getContext('2d'), image = ctx.createImageData(size, size), pixels = new Float32Array(size * size * 4);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0, 0);
    renderer.shadowMap.enabled = false;
    for (let row = 0; row < 12; row++) {
      const spec = { id: 'fan' + row, scale: 1 };
      const bird = await Character.create(spec, { rich: false, shadow: false, rimPower: 0.04 });
      scene.add(bird.root);
      const clip = bird.act.cheer.a;
      clip.weight = 1;
      clip.setLoop(T.LoopOnce);
      clip.clampWhenFinished = true;
      const pose = frame => {
        clip.time = bird.act.cheer.dur * frame / 3;
        bird.mixer.update(0);
        bird.root.updateMatrixWorld(true);
      };
      // Size all four poses together. A moving wing must never change the
      // scale of the bird or the contact point of its feet.
      const bounds = new T.Box3();
      for (let frame = 0; frame < 4; frame++) {
        pose(frame);
        for (const mesh of bird.lods.hi) {
          mesh.computeBoundingBox();
          bounds.union(mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld));
        }
      }
      const span = Math.max(bounds.max.y - bounds.min.y, 2 * bounds.max.x, -2 * bounds.min.x, 2 * bounds.max.z, -2 * bounds.min.z) * 1.11;
      const center = new T.Vector3(0, bounds.min.y + 0.46 * span, 0);
      camera.zoom = 2 / span;
      camera.updateProjectionMatrix();
      for (let col = 0; col < 20; col++) {
        if (col % 5 === 0) pose(col / 5);
        const angle = Math.PI * (col % 5) / 4;
        camera.position.set(0, 0, 6).applyAxisAngle(T.Object3D.DEFAULT_UP, angle).add(center);
        camera.lookAt(center);
        light.position.set(-3, 5, 4).applyQuaternion(camera.quaternion);
        rim.position.set(4, 3, -3).applyQuaternion(camera.quaternion);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
          const i = (y * size + x) * 4, j = ((size - y - 1) * size + x) * 4, alpha = pixels[i + 3];
          for (let c = 0; c < 3; c++) {
            const v = alpha ? pixels[i + c] / alpha : 0;
            // Compress bright feathers gradually, leaving the eyes and midtones intact.
            const tone = v <= 0.45 ? v : 0.45 + 0.3 * (1 - Math.exp(-(v - 0.45) / 0.3));
            image.data[j + c] = 255 * Math.pow(tone, 1 / 2.2);
          }
          image.data[j + 3] = alpha * 255;
        }
        ctx.putImageData(image, size * col, size * row);
      }
      scene.remove(bird.root);
      bird.dispose();
    }
    return canvas.toDataURL();
  });
  await sharp(Buffer.from(png.split(',')[1], 'base64')).resize(1920).webp({ quality: 81 }).toFile('public/textures/crowd.webp');
} finally {
  await browser.close();
}
