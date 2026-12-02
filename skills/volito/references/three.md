# three.js in Volito

When a graphic wants real 3D beyond the `scene3d` kit — any three.js geometry, materials, lights, instancing, a
scene with a camera move — write it with the three.js API (r187). Use `THREE` and the library comes with the program.

## Shape of a program

```js
function setup($) {                     // runs once: build the scene, return what frame moves
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, $.W / $.H, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(4, 6, 5); sun.castShadow = true; scene.add(sun);
  const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(0.9, 0.3, 140, 18),
    new THREE.MeshStandardMaterial({ color: $.c.accent, roughness: 0.3 }));
  hero.castShadow = true; scene.add(hero);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; scene.add(floor);
  return { scene, camera, hero };
}
function frame(t, $) {                  // set EVERY moving property from t (frames render in any order)
  const S = $.state;
  S.camera.position.set(Math.sin(t * 0.4) * 6.5, 1.4, Math.cos(t * 0.4) * 6.5);
  S.camera.lookAt(0, 0, 0);
  S.hero.rotation.set(t * 0.5, t * 0.8, 0);
  return $.panel(t) + renderThree($, S.scene, S.camera);   // the brand's ground, then the scene
}
```

## Rules

- Build geometry in `setup` (not in `frame`): it is built once, and on the WebGL route it is sent once.
- Every moving thing is set from `t` in `frame` — never `+=` — so any frame can be drawn alone.
- Colours come from the brand: `new THREE.Color($.c.accent)`, `$.c.fg`, `$.c.accent2`, `$.c.surface`.
- Animation clips work: `mixer.setTime(t)` samples an `AnimationMixer` at the frame's time.
- Text: `threeText($, "WORD", { size, depth, bevel })` (the brand's display face; `face: $.font("text")` for the text one).
- Pictures: `threeImage($, name)` as `material.map` — an image prop's name, or `--image name=path` / MCP `images`.
- Labels over the 3D: `threeToScreen($, camera, mesh.position)` → `{x, y, visible}`, then `$.text` / `M.part`.
- Shadows fall on flat meshes with `receiveShadow` that everything stands in front of (floors, back walls).
- Units are three.js's: DirectionalLight 2–3, HemisphereLight / AmbientLight 0.4–1, PointLight in candela (20–60 at 2–4 m).
- No network loaders (GLTFLoader, TextureLoader), no custom shaders (ShaderMaterial is ignored on the SVG route).

## Choosing how it is drawn

| | `--three svg` (default) | `--three webgl` / `gpu` |
|---|---|---|
| Needs | nothing | a Chrome (`volito doctor`) |
| Looks | smooth Gouraud shading, soft projected shadows, pictures mapped per triangle | per-pixel PBR, shadow maps, `environment: "room"`, MSAA; film passes `shadowType: "vsm"`, `post: { ao, dof, bloom }` (backdrop in `scene.background`) |
| Same pixels everywhere | yes | `webgl` yes (software); `gpu` to the eye |
| Live in `<volito-player>` | yes | renders only |

Use the default for previews, sheets and anything that must render anywhere; `--three webgl` for a final render
with glossy materials, environment reflections or many overlapping objects (the SVG route sorts by triangle, so
meshes that cut through each other can show the far one in front).

## Look before rendering

`volito sheet my.js --three webgl` shows the GPU look; compare it with the default sheet when the scene has
metals, glass or interpenetrating meshes. Keep triangle counts sensible on the SVG route (a few thousand visible
triangles render at ~100 ms a frame at 1080p). On the SVG route light, fog and colour are worked out at each
triangle's corners and blended across it, so give big flat surfaces segments — a 40-unit floor as
`PlaneGeometry(40, 40, 32, 32)`, not two triangles — or a fogged or point-lit floor shades as two flat halves. The
WebGL route lights every pixel and does not need it.
