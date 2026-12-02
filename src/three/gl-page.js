/**
 * The page side of Volito's GPU route for three.js: runs in headless Chrome, rebuilds the scene a program
 * handed over (three.js JSON from renderThree), draws it with three.js's own WebGLRenderer on a transparent
 * canvas and returns a PNG. Geometry, textures and materials are kept between frames by uuid, so after the
 * first frame only what moves is sent.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const loader = new THREE.ObjectLoader();
const geometries = {}, shapes = {}, sources = {}, textures = {}, textureKeys = {}, materials = {}, materialKeys = {};
let room = null, last = null;
const TONES = { none: THREE.NoToneMapping, aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping, agx: THREE.AgXToneMapping, linear: THREE.LinearToneMapping, reinhard: THREE.ReinhardToneMapping, cineon: THREE.CineonToneMapping };

async function source(id, url) {
  if (sources[id]) return sources[id];
  const img = new Image();
  img.src = url;
  await img.decode();
  return (sources[id] = new THREE.Source(img));
}

// Film passes (opts.post): ambient occlusion, depth of field, bloom, then tone mapping and sRGB in the
// output pass — rebuilt only when the size or the set of passes changes.
let film = null;
function renderFilm(post, w, h, scene, camera) {
  const key = JSON.stringify([w, h, !!post.ao, !!post.dof, !!post.bloom]);
  if (!film || film.key !== key) {
    if (film) film.composer.dispose();
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, target);
    composer.setPixelRatio(1);
    composer.setSize(w, h);
    const render = new RenderPass(scene, camera);
    composer.addPass(render);
    const gtao = post.ao ? new GTAOPass(scene, camera, w, h) : null;
    if (gtao) composer.addPass(gtao);
    const bokeh = post.dof ? new BokehPass(scene, camera, { focus: 5, aperture: 0.002, maxblur: 0.01 }) : null;
    if (bokeh) composer.addPass(bokeh);
    const bloom = post.bloom ? new UnrealBloomPass(new THREE.Vector2(w, h), 0.5, 0.4, 0.85) : null;
    if (bloom) composer.addPass(bloom);
    composer.addPass(new OutputPass());
    film = { key, composer, render, gtao, bokeh, bloom };
  }
  film.render.scene = scene;
  film.render.camera = camera;
  if (film.gtao) {
    const ao = post.ao === true ? {} : post.ao;
    film.gtao.scene = scene;
    film.gtao.camera = camera;
    film.gtao.blendIntensity = ao.intensity ?? 1;
    film.gtao.updateGtaoMaterial({ radius: ao.radius ?? 0.25, distanceExponent: ao.distanceExponent ?? 1, thickness: ao.thickness ?? 1, scale: ao.scale ?? 1, samples: ao.samples ?? 16 });
  }
  if (film.bokeh) {
    const d = post.dof === true ? {} : post.dof, u = film.bokeh.uniforms;
    film.bokeh.scene = scene;
    film.bokeh.camera = camera;
    u.focus.value = d.focus ?? 5;
    u.aperture.value = d.aperture ?? 0.002;
    u.maxblur.value = d.maxblur ?? 0.01;
    u.aspect.value = camera.aspect;
    u.nearClip.value = camera.near;
    u.farClip.value = camera.far;
  }
  if (film.bloom) {
    const b = post.bloom === true ? {} : post.bloom;
    film.bloom.strength = b.strength ?? 0.5;
    film.bloom.radius = b.radius ?? 0.4;
    film.bloom.threshold = b.threshold ?? 0.85;
  }
  film.composer.render();
}

function dispose(scene) {
  scene.traverse((o) => {
    if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose();
    if (o.isInstancedMesh) o.dispose();
  });
}

window.__volitoThree = async function (p, media, scale) {
  // Shapes and geometry new this frame (or changed) replace what the page had under that uuid.
  Object.assign(shapes, loader.parseShapes(p.shapes || []));
  const geos = loader.parseGeometries(p.geometries || [], shapes);
  for (const k in geos) { if (geometries[k]) geometries[k].dispose(); geometries[k] = geos[k]; }
  // Pictures: Volito textures name one of the graphic's pictures; the rest come as three.js images.
  const images = {};
  for (const img of p.images || []) if (img.url) images[img.uuid] = new THREE.Source(await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = img.url; }));
  const texOut = {};
  for (const t of p.textures || []) {
    const key = JSON.stringify(t);
    if (textures[t.uuid] && textureKeys[t.uuid] === key) { texOut[t.uuid] = textures[t.uuid]; continue; }
    const id = t.userData && t.userData.volitoMedia;
    if (id && media[id]) images[t.image] = await source(id, media[id]);
    if (!images[t.image]) continue;
    const tex = loader.parseTextures([t], images)[t.uuid];
    tex.needsUpdate = true;
    if (textures[t.uuid]) textures[t.uuid].dispose();
    textures[t.uuid] = texOut[t.uuid] = tex;
    textureKeys[t.uuid] = key;
  }
  // Materials keep their compiled programs: a changed one copies its new values into the old object.
  const parsed = loader.parseMaterials(p.materials || [], texOut);
  const mats = {};
  for (const m of p.materials || []) {
    const key = JSON.stringify(m), had = materials[m.uuid];
    if (had && materialKeys[m.uuid] === key) { mats[m.uuid] = had; continue; }
    if (had && had.type === parsed[m.uuid].type) { const hadMap = !!had.map; had.copy(parsed[m.uuid]); if (hadMap !== !!had.map) had.needsUpdate = true; mats[m.uuid] = had; }
    else { if (had) had.dispose(); mats[m.uuid] = materials[m.uuid] = parsed[m.uuid]; }
    materialKeys[m.uuid] = key;
  }
  for (const k in materials) if (!mats[k]) mats[k] = materials[k];

  const scene = loader.parseObject(p.object, geometries, mats, texOut, {});
  loader.bindLightTargets(scene);
  scene.traverse((o) => {
    const at = p.targets && p.targets[o.uuid];
    if (at && o.target) { o.target.position.fromArray(at); if (!o.target.parent) scene.add(o.target); }
  });
  const camera = loader.parseObject(p.camera, {}, {}, {}, {});
  camera.matrix.fromArray(p.cameraWorld);
  camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
  camera.updateMatrixWorld(true);
  if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();

  const o = p.opts || {};
  if (!o.background) scene.background = null;
  if (o.environment === "room") {
    if (!room) room = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = room;
    if (o.environmentIntensity != null) scene.environmentIntensity = o.environmentIntensity;
  }
  renderer.toneMapping = TONES[o.toneMapping] ?? THREE.NoToneMapping;
  renderer.toneMappingExposure = o.exposure ?? 1;
  renderer.shadowMap.enabled = o.shadows !== false;
  const shadowType = o.shadowType === "vsm" ? THREE.VSMShadowMap : o.shadowType === "pcf" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (renderer.shadowMap.type !== shadowType) { renderer.shadowMap.type = shadowType; renderer.shadowMap.needsUpdate = true; for (const k in materials) materials[k].needsUpdate = true; }
  const w = Math.max(1, Math.round(p.box.w * scale)), h = Math.max(1, Math.round(p.box.h * scale));
  renderer.setSize(w, h, false);
  renderer.setClearColor(0x000000, 0);
  if (o.post && (o.post.ao || o.post.dof || o.post.bloom)) renderFilm(o.post, w, h, scene, camera);
  else renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL("image/png");
  if (last) dispose(last);
  last = scene;
  return url;
};

window.__volitoThreeInfo = function () {
  const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
  return { renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown", three: THREE.REVISION };
};
