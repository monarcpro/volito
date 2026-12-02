/**
 * Volito × three.js — the part of the "three" library Volito writes itself. It sits after the three.js core
 * bundle (the global THREE, no WebGL renderer) and draws a three.js scene as SVG, so a program written with
 * the ordinary three.js API renders in Volito's sandbox, in Node and in the browser, with no GPU:
 *
 *   renderThree($, scene, camera, opts)   the scene as SVG markup, inside opts.box (default the whole frame)
 *   threeText($, str, opts)               extruded text in the brand's faces → THREE.ExtrudeGeometry
 *   threeImage($, id)                     one of the graphic's pictures as a THREE.Texture (material.map)
 *   threeToScreen($, camera, point, box)  where a 3D point lands on the frame: {x, y, depth, visible}
 *
 * Every triangle is clipped at the near plane, culled, lit with three.js's own light maths (physical
 * light units, Lambert, Blinn-Phong and GGX for Standard/Physical, averaged over the face's corners),
 * fogged, tone mapped, projected and drawn far to near. Flat meshes every other object stands in front of
 * (floors, back walls) are drawn first and take the shadows casters throw on them. Pictures on meshes are
 * mapped triangle by triangle (subdivided where perspective bends them). When the host renders three.js on
 * a GPU instead, VOLITO_THREE_GL is set and renderThree hands the scene over instead of drawing it.
 *
 * Plain script, no modules: it is prepended to programs like every Volito library.
 */
var VOLITO_THREE = (function () {
  var T = THREE;
  var PI = Math.PI;
  var _c = new T.Color();
  var LIN = T.LinearSRGBColorSpace;

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function fx(n) { return (Math.round(n * 10) / 10).toString(); }

  // ----------------------------------------------------------------------------------------------
  // Colour: lighting happens in linear light (as three.js does), then tone mapping, then sRGB.
  // ----------------------------------------------------------------------------------------------

  function acesFilmic(v) {
    // three.js's ACESFilmicToneMapping (the RRT + ODT fit, with its exposure / 0.6 pre-scale).
    var c = [v[0] / 0.6, v[1] / 0.6, v[2] / 0.6];
    var a = [0.59719 * c[0] + 0.35458 * c[1] + 0.04823 * c[2], 0.076 * c[0] + 0.90834 * c[1] + 0.01566 * c[2], 0.0284 * c[0] + 0.13383 * c[1] + 0.83777 * c[2]];
    for (var i = 0; i < 3; i++) { var x = a[i]; a[i] = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081); }
    var o = [1.60475 * a[0] - 0.53108 * a[1] - 0.07367 * a[2], -0.10208 * a[0] + 1.10813 * a[1] - 0.00605 * a[2], -0.00327 * a[0] - 0.07276 * a[1] + 1.07602 * a[2]];
    return [clamp01(o[0]), clamp01(o[1]), clamp01(o[2])];
  }
  function neutral(v) {
    // Khronos PBR Neutral, as three.js's NeutralToneMapping.
    var start = 0.8 - 0.04, desat = 0.15, r = v[0], g = v[1], b = v[2];
    var x = Math.min(r, Math.min(g, b)), off = x < 0.08 ? x - 6.25 * x * x : 0.04;
    r -= off; g -= off; b -= off;
    var peak = Math.max(r, Math.max(g, b));
    if (peak < start) return [r, g, b];
    var d = 1 - start, np = 1 - (d * d) / (peak + d - start);
    r *= np / peak; g *= np / peak; b *= np / peak;
    var gg = 1 - 1 / (desat * (peak - np) + 1);
    return [r + (np - r) * gg, g + (np - g) * gg, b + (np - b) * gg];
  }
  function outColor(v, tone, exposure) {
    var c = [v[0] * exposure, v[1] * exposure, v[2] * exposure];
    if (tone === "aces") c = acesFilmic(c);
    else if (tone === "neutral") c = neutral(c);
    return "#" + _c.setRGB(clamp01(c[0]), clamp01(c[1]), clamp01(c[2]), LIN).getHexString();
  }

  // ----------------------------------------------------------------------------------------------
  // Lights and materials
  // ----------------------------------------------------------------------------------------------

  function collectLights(scene) {
    var L = { ambient: [0, 0, 0], hemis: [], dirs: [], points: [], spots: [] };
    scene.traverseVisible(function (o) {
      if (!o.isLight) return;
      var c = [o.color.r * o.intensity, o.color.g * o.intensity, o.color.b * o.intensity];
      if (o.isAmbientLight) { L.ambient[0] += c[0]; L.ambient[1] += c[1]; L.ambient[2] += c[2]; }
      else if (o.isHemisphereLight) {
        var up = new T.Vector3().setFromMatrixPosition(o.matrixWorld).normalize();
        L.hemis.push({ sky: c, ground: [o.groundColor.r * o.intensity, o.groundColor.g * o.intensity, o.groundColor.b * o.intensity], up: up.lengthSq() > 0 ? up : new T.Vector3(0, 1, 0) });
      } else if (o.isDirectionalLight) {
        var p = new T.Vector3().setFromMatrixPosition(o.matrixWorld), q = new T.Vector3().setFromMatrixPosition(o.target.matrixWorld);
        L.dirs.push({ light: o, c: c, d: p.sub(q).normalize() });
      } else if (o.isSpotLight) {
        var sp = new T.Vector3().setFromMatrixPosition(o.matrixWorld), st = new T.Vector3().setFromMatrixPosition(o.target.matrixWorld);
        L.spots.push({ light: o, c: c, p: sp, axis: st.sub(sp).normalize(), cosO: Math.cos(o.angle), cosI: Math.cos(o.angle * (1 - o.penumbra)), dist: o.distance, decay: o.decay });
      } else if (o.isPointLight) {
        L.points.push({ light: o, c: c, p: new T.Vector3().setFromMatrixPosition(o.matrixWorld), dist: o.distance, decay: o.decay });
      }
    });
    return L;
  }

  function falloff(d, cutoff, decay) {
    var f = 1 / Math.max(Math.pow(d, decay), 0.01);
    if (cutoff > 0) { var r = clamp01(1 - Math.pow(d / cutoff, 4)); f *= r * r; }
    return f;
  }

  var _V = new T.Vector3(), _H = new T.Vector3(), _Ld = new T.Vector3();

  /** Linear RGB leaving point P (normal N, unit) of a material with base colour base (linear [r,g,b]). */
  function shadePoint(ctx, mat, P, N, base) {
    var L = ctx.lights;
    if (mat.isMeshBasicMaterial || mat.isLineBasicMaterial || mat.isPointsMaterial || mat.isLineDashedMaterial) return base.slice();
    if (mat.isMeshNormalMaterial) {
      var vn = N.clone().transformDirection(ctx.view);
      _c.setRGB(vn.x * 0.5 + 0.5, vn.y * 0.5 + 0.5, vn.z * 0.5 + 0.5, T.SRGBColorSpace);
      return [_c.r, _c.g, _c.b];
    }
    var standard = mat.roughness !== undefined && mat.metalness !== undefined;
    var phong = !!mat.isMeshPhongMaterial;
    var toon = !!mat.isMeshToonMaterial;
    var metal = standard ? mat.metalness : 0;
    var diffuse = [base[0] * (1 - metal), base[1] * (1 - metal), base[2] * (1 - metal)];
    var f0 = standard ? [0.04 + (base[0] - 0.04) * metal, 0.04 + (base[1] - 0.04) * metal, 0.04 + (base[2] - 0.04) * metal] : phong ? [mat.specular.r, mat.specular.g, mat.specular.b] : null;
    var rough = standard ? Math.max(0.0525, mat.roughness) : 0;
    var alpha = rough * rough, a2 = alpha * alpha;
    var shin = phong ? mat.shininess : 0;
    _V.subVectors(ctx.camPos, P).normalize();
    var dotNV = Math.max(1e-4, N.dot(_V));
    var irr = [L.ambient[0] + ctx.env, L.ambient[1] + ctx.env, L.ambient[2] + ctx.env];
    for (var h = 0; h < L.hemis.length; h++) {
      var hm = L.hemis[h], k = N.dot(hm.up) * 0.5 + 0.5;
      irr[0] += hm.ground[0] + (hm.sky[0] - hm.ground[0]) * k; irr[1] += hm.ground[1] + (hm.sky[1] - hm.ground[1]) * k; irr[2] += hm.ground[2] + (hm.sky[2] - hm.ground[2]) * k;
    }
    var out = [diffuse[0] * irr[0] / PI, diffuse[1] * irr[1] / PI, diffuse[2] * irr[2] / PI];
    function direct(c, dir, att) {
      var nl = N.dot(dir);
      // MeshToonMaterial without a gradient map: two tones, 0.7 and 1, split where (n·l) / 2 + 0.5 = 0.7.
      if (toon) nl = nl * 0.5 + 0.5 > 0.7 ? 1 : 0.7;
      if (nl <= 0 || att <= 0) return;
      var e0 = c[0] * nl * att, e1 = c[1] * nl * att, e2 = c[2] * nl * att;
      out[0] += e0 * diffuse[0] / PI; out[1] += e1 * diffuse[1] / PI; out[2] += e2 * diffuse[2] / PI;
      if (!f0) return;
      _H.addVectors(dir, _V).normalize();
      var nh = Math.max(0, N.dot(_H)), vh = Math.max(0, _V.dot(_H)), fr = Math.pow(1 - vh, 5), s;
      if (standard) {
        var dd = nh * nh * (a2 - 1) + 1, D = a2 / (PI * dd * dd);
        var gv = nl * Math.sqrt(a2 + (1 - a2) * dotNV * dotNV), gl = dotNV * Math.sqrt(a2 + (1 - a2) * nl * nl), Vis = 0.5 / Math.max(gv + gl, 1e-6);
        s = Vis * D;
      } else {
        s = 0.25 * (1 / PI) * (shin * 0.5 + 1) * Math.pow(nh, shin);
      }
      out[0] += e0 * (f0[0] + (1 - f0[0]) * fr) * s; out[1] += e1 * (f0[1] + (1 - f0[1]) * fr) * s; out[2] += e2 * (f0[2] + (1 - f0[2]) * fr) * s;
    }
    for (var d = 0; d < L.dirs.length; d++) direct(L.dirs[d].c, L.dirs[d].d, 1);
    for (var p = 0; p < L.points.length; p++) {
      var pt = L.points[p]; _Ld.subVectors(pt.p, P); var dist = _Ld.length(); _Ld.multiplyScalar(1 / (dist || 1));
      direct(pt.c, _Ld, falloff(dist, pt.dist, pt.decay));
    }
    for (var q = 0; q < L.spots.length; q++) {
      var sp = L.spots[q]; _Ld.subVectors(sp.p, P); var sd = _Ld.length(); _Ld.multiplyScalar(1 / (sd || 1));
      var cosA = -_Ld.dot(sp.axis), cone = sp.cosI > sp.cosO ? clamp01((cosA - sp.cosO) / (sp.cosI - sp.cosO)) : cosA >= sp.cosO ? 1 : 0;
      cone = cone * cone * (3 - 2 * cone);
      direct(sp.c, _Ld, falloff(sd, sp.dist, sp.decay) * cone);
    }
    // An environment (opts.environment) also reflects: a soft, rough-weighted share of f0.
    if (ctx.env > 0 && f0) { var r = ctx.env * (1 - 0.7 * rough); out[0] += f0[0] * r; out[1] += f0[1] * r; out[2] += f0[2] * r; }
    if (mat.emissive) { var ei = mat.emissiveIntensity != null ? mat.emissiveIntensity : 1; out[0] += mat.emissive.r * ei; out[1] += mat.emissive.g * ei; out[2] += mat.emissive.b * ei; }
    return out;
  }

  function fogged(ctx, rgb, depth) {
    var f = ctx.fog;
    if (!f) return rgb;
    var k = f.isFogExp2 ? 1 - Math.exp(-f.density * f.density * depth * depth) : clamp01((depth - f.near) / Math.max(1e-6, f.far - f.near));
    if (!f.isFogExp2) k = k * k * (3 - 2 * k);
    return [rgb[0] + (f.color.r - rgb[0]) * k, rgb[1] + (f.color.g - rgb[1]) * k, rgb[2] + (f.color.b - rgb[2]) * k];
  }

  // ----------------------------------------------------------------------------------------------
  // Geometry: clip space, the near plane, projection
  // ----------------------------------------------------------------------------------------------

  /** Clip a polygon of {c: Vector4 clip, w: Vector3 world, n: Vector3 normal, uv} at the near plane (z > -w). */
  function clipNear(poly) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i], b = poly[(i + 1) % poly.length];
      var da = a.c.z + a.c.w, db = b.c.z + b.c.w;
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) {
        var t = da / (da - db);
        out.push({
          c: a.c.clone().lerp(b.c, t), w: a.w ? a.w.clone().lerp(b.w, t) : null, n: a.n ? a.n.clone().lerp(b.n, t) : null,
          uv: a.uv ? a.uv.clone().lerp(b.uv, t) : null,
        });
      }
    }
    return out;
  }
  function toScreen(ctx, c) {
    var iw = 1 / c.w;
    return [ctx.box.x + (c.x * iw + 1) * 0.5 * ctx.box.w, ctx.box.y + (1 - c.y * iw) * 0.5 * ctx.box.h];
  }
  /** Offset every edge outward by d px (mitred, the mitre capped): neighbours overlap, so no hairline seams. */
  function outset(pts, d) {
    if (d <= 0) return pts;
    var n = pts.length, sgn = area2(pts) > 0 ? 1 : -1, nrm = [];
    for (var i = 0; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      nrm.push([sgn * dy / l, -sgn * dx / l]);
    }
    var out = [];
    for (var j = 0; j < n; j++) {
      var a = nrm[(j + n - 1) % n], b = nrm[j], dot = a[0] * b[0] + a[1] * b[1], mx = a[0] + b[0], my = a[1] + b[1];
      var f = d / Math.max(0.12, 1 + dot), len = Math.sqrt(mx * mx + my * my) * f;
      if (len > 3 * d) f *= (3 * d) / len;
      out.push([pts[j][0] + mx * f, pts[j][1] + my * f]);
    }
    return out;
  }
  function polyD(pts) { var s = "M" + fx(pts[0][0]) + " " + fx(pts[0][1]); for (var i = 1; i < pts.length; i++) s += "L" + fx(pts[i][0]) + " " + fx(pts[i][1]); return s + "Z"; }
  function area2(pts) { var a = 0; for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; }

  // ----------------------------------------------------------------------------------------------
  // The scene, as primitives
  // ----------------------------------------------------------------------------------------------

  var _P = new T.Vector3(), _N = new T.Vector3();
  var _a = new T.Vector3(), _b = new T.Vector3(), _cc = new T.Vector3(), _n = new T.Vector3(), _ctr = new T.Vector3(), _toCam = new T.Vector3();
  var _e1 = new T.Vector3(), _e2 = new T.Vector3();
  var _M = new T.Matrix4(), _NM = new T.Matrix3(), _IM = new T.Matrix4();

  function matOf(o, mat, group) { return Array.isArray(mat) ? mat[group ? group.materialIndex : 0] : mat; }

  /** Whether every vertex of a mesh lies on one plane (a floor, a wall, a card face): {point, normal} or null. */
  function planeOf(o) {
    var g = o.geometry, pos = g.attributes.position;
    if (!pos || pos.count < 3 || pos.count > 4096 || o.isInstancedMesh) return null;
    o.updateWorldMatrix(true, false);
    var p0 = new T.Vector3().fromBufferAttribute(pos, 0).applyMatrix4(o.matrixWorld), n = null;
    var pa = new T.Vector3(), pb = new T.Vector3();
    for (var i = 1; i + 1 < pos.count && !n; i++) {
      pa.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).sub(p0);
      for (var j = i + 1; j < pos.count; j++) {
        pb.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld).sub(p0);
        var c = new T.Vector3().crossVectors(pa, pb);
        if (c.lengthSq() > 1e-10 * pa.lengthSq() * pb.lengthSq()) { n = c.normalize(); break; }
      }
    }
    if (!n) return null;
    var size = new T.Box3().setFromObject(o).getSize(new T.Vector3()).length() || 1, q = new T.Vector3();
    for (var k = 0; k < pos.count; k++) if (Math.abs(q.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld).sub(p0).dot(n)) > 1e-4 * size) return null;
    return { point: p0, normal: n };
  }

  function render($, scene, camera, opts) {
    opts = opts || {};
    var k = $.k || 1;
    var box = opts.box || $.region || { x: 0, y: 0, w: $.W, h: $.H };
    if (camera.isPerspectiveCamera && opts.fitAspect !== false && Math.abs(camera.aspect - box.w / box.h) > 1e-6) { camera.aspect = box.w / box.h; }
    if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
    scene.updateMatrixWorld(true);
    if (!camera.parent) camera.updateMatrixWorld(true);
    if (typeof VOLITO_THREE_MODE !== "undefined" && VOLITO_THREE_MODE === "gl") return handoff($, scene, camera, box, opts);

    var view = camera.matrixWorldInverse.clone();
    var vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, view);
    var ctx = {
      box: box, view: view, camPos: new T.Vector3().setFromMatrixPosition(camera.matrixWorld), lights: collectLights(scene),
      fog: scene.fog || null, env: opts.environment ? (opts.environmentIntensity != null ? opts.environmentIntensity : scene.environmentIntensity != null ? scene.environmentIntensity : 1) * 0.9 : 0,
      tone: opts.toneMapping || "none", exposure: opts.exposure != null ? opts.exposure : 1,
      smooth: opts.shading !== "flat",
    };
    var seam = opts.seam != null ? opts.seam : 0.45 * Math.max(0.6, k);
    var lineW = (opts.lineWidth != null ? opts.lineWidth : 1.5) * k;
    var prims = [], backdrops = [];

    // Meshes that are flat and have everything else on the camera's side are drawn first (floors, walls).
    var meshes = [];
    scene.traverseVisible(function (o) { if ((o.isMesh || o.isLine || o.isPoints) && o.geometry && o.geometry.attributes && o.geometry.attributes.position) meshes.push(o); });
    var boxes = meshes.map(function (o) { return new T.Box3().setFromObject(o); });
    meshes.forEach(function (o, i) {
      if (!o.isMesh || opts.backdrops === false) return;
      var pl = planeOf(o);
      if (!pl) return;
      var camSide = ctx.camPos.clone().sub(pl.point).dot(pl.normal);
      if (Math.abs(camSide) < 1e-6) return;
      // Every other object's centre on the camera's side (a ball dipping into the floor keeps it a floor).
      var sgn = camSide > 0 ? 1 : -1, ok = true, centre = new T.Vector3();
      var scale = boxes[i].getSize(new T.Vector3()).length() || 1;
      for (var j = 0; j < meshes.length && ok; j++) {
        if (j === i || boxes[j].isEmpty()) continue;
        boxes[j].getCenter(centre);
        if (centre.sub(pl.point).dot(pl.normal) * sgn < -2e-3 * scale) ok = false;
      }
      if (ok) backdrops.push({ o: o, plane: pl, sign: sgn, prims: [], outline: [] });
    });
    function backdropOf(o) { for (var i = 0; i < backdrops.length; i++) if (backdrops[i].o === o) return backdrops[i]; return null; }

    var clipV = function (v) { return new T.Vector4(v.x, v.y, v.z, 1).applyMatrix4(vp); };
    var ortho = !!camera.isOrthographicCamera, camDir = new T.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);

    meshes.forEach(function (o) {
      var g = o.geometry, pos = g.attributes.position, idx = g.index, nrm = g.attributes.normal, col = g.attributes.color, uvA = g.attributes.uv;
      var bd = backdropOf(o), sink = bd ? bd.prims : prims;
      var instances = o.isInstancedMesh ? o.count : 1;
      for (var inst = 0; inst < instances; inst++) {
        _M.copy(o.matrixWorld);
        var instColor = null;
        if (o.isInstancedMesh) {
          o.getMatrixAt(inst, _IM); _M.multiply(_IM);
          if (o.instanceColor) { o.getColorAt(inst, _c); instColor = [_c.r, _c.g, _c.b]; }
        }
        _NM.getNormalMatrix(_M);
        // Every vertex transformed once: world position, clip coordinates, depth, normal.
        var nV = pos.count, WP = new Float64Array(nV * 3), CP = new Float64Array(nV * 4), DEP = new Float64Array(nV), NW = nrm ? new Float64Array(nV * 3) : null;
        var me = _M.elements, pe = vp.elements, ve = view.elements, ne = _NM.elements;
        for (var vx = 0; vx < nV; vx++) {
          var px = pos.getX(vx), py = pos.getY(vx), pz = pos.getZ(vx);
          var wx = me[0] * px + me[4] * py + me[8] * pz + me[12], wy = me[1] * px + me[5] * py + me[9] * pz + me[13], wz = me[2] * px + me[6] * py + me[10] * pz + me[14];
          WP[vx * 3] = wx; WP[vx * 3 + 1] = wy; WP[vx * 3 + 2] = wz;
          CP[vx * 4] = pe[0] * wx + pe[4] * wy + pe[8] * wz + pe[12]; CP[vx * 4 + 1] = pe[1] * wx + pe[5] * wy + pe[9] * wz + pe[13];
          CP[vx * 4 + 2] = pe[2] * wx + pe[6] * wy + pe[10] * wz + pe[14]; CP[vx * 4 + 3] = pe[3] * wx + pe[7] * wy + pe[11] * wz + pe[15];
          DEP[vx] = -(ve[2] * wx + ve[6] * wy + ve[10] * wz + ve[14]);
          if (NW) {
            var qx = nrm.getX(vx), qy = nrm.getY(vx), qz = nrm.getZ(vx);
            var mx = ne[0] * qx + ne[3] * qy + ne[6] * qz, my = ne[1] * qx + ne[4] * qy + ne[7] * qz, mz = ne[2] * qx + ne[5] * qy + ne[8] * qz, ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
            NW[vx * 3] = mx / ml; NW[vx * 3 + 1] = my / ml; NW[vx * 3 + 2] = mz / ml;
          }
        }
        var cache = new Map();
        var scr = function (v) { var w = CP[v * 4 + 3]; return [box.x + (CP[v * 4] / w + 1) * 0.5 * box.w, box.y + (1 - CP[v * 4 + 1] / w) * 0.5 * box.h]; };
        var vert = function (v) { return { c: new T.Vector4(CP[v * 4], CP[v * 4 + 1], CP[v * 4 + 2], CP[v * 4 + 3]), w: new T.Vector3(WP[v * 3], WP[v * 3 + 1], WP[v * 3 + 2]), n: null, uv: uvA ? new T.Vector2().fromBufferAttribute(uvA, v) : null }; };
        var groups = g.groups && g.groups.length ? g.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
        for (var gi = 0; gi < groups.length; gi++) {
          var grp = groups[gi], mat = matOf(o, o.material, grp);
          if (!mat || mat.visible === false) continue;
          var end = Math.min(grp.start + grp.count, idx ? idx.count : pos.count);
          var op = mat.transparent || mat.opacity < 1 ? mat.opacity : 1;
          var vi = function (i) { return idx ? idx.getX(i) : i; };
          if (o.isMesh && !mat.wireframe && !mat.isShadowMaterial) {
            var media = mat.map && mat.map.userData && mat.map.userData.volitoMedia;
            var smoothN = !!(NW && !mat.flatShading);
            var base = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1];
            if (instColor) { base[0] *= instColor[0]; base[1] *= instColor[1]; base[2] *= instColor[2]; }
            var vcol = col && mat.vertexColors;
            var cornerLit = function (v, flip, fnx, fny, fnz) {
              // Each vertex is lit once per frame (per side) when the mesh has smooth normals.
              var key = smoothN ? (gi * nV + v) * 2 + (flip ? 1 : 0) : -1;
              if (key >= 0 && cache.has(key)) return cache.get(key);
              _P.set(WP[v * 3], WP[v * 3 + 1], WP[v * 3 + 2]);
              if (smoothN) { _N.set(NW[v * 3], NW[v * 3 + 1], NW[v * 3 + 2]); if (flip) _N.negate(); } else _N.set(fnx, fny, fnz);
              var bc = vcol ? [base[0] * col.getX(v), base[1] * col.getY(v), base[2] * col.getZ(v)] : base;
              var lc = shadePoint(ctx, mat, _P, _N, media ? [1, 1, 1] : bc);
              if (ctx.fog) lc = fogged(ctx, lc, DEP[v]);
              if (key >= 0) cache.set(key, lc);
              return lc;
            };
            for (var i = grp.start; i + 2 < end; i += 3) {
              var i0 = vi(i), i1 = vi(i + 1), i2 = vi(i + 2);
              var ax = WP[i0 * 3], ay = WP[i0 * 3 + 1], az = WP[i0 * 3 + 2];
              var e1x = WP[i1 * 3] - ax, e1y = WP[i1 * 3 + 1] - ay, e1z = WP[i1 * 3 + 2] - az;
              var e2x = WP[i2 * 3] - ax, e2y = WP[i2 * 3 + 1] - ay, e2z = WP[i2 * 3 + 2] - az;
              var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x, nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
              if (nl < 1e-12) continue;
              nx /= nl; ny /= nl; nz /= nl;
              var cx = ax + (e1x + e2x) / 3, cy = ay + (e1y + e2y) / 3, cz = az + (e1z + e2z) / 3;
              var facing = ortho ? -(nx * camDir.x + ny * camDir.y + nz * camDir.z) : nx * (ctx.camPos.x - cx) + ny * (ctx.camPos.y - cy) + nz * (ctx.camPos.z - cz);
              if (mat.side === T.FrontSide && facing <= 0) continue;
              if (mat.side === T.BackSide && facing >= 0) continue;
              var flip = facing < 0;
              if (flip) { nx = -nx; ny = -ny; nz = -nz; }
              var inFront = CP[i0 * 4 + 2] + CP[i0 * 4 + 3] >= 0 && CP[i1 * 4 + 2] + CP[i1 * 4 + 3] >= 0 && CP[i2 * 4 + 2] + CP[i2 * 4 + 3] >= 0;
              var cp = null, pts;
              if (inFront && !media) {
                pts = [scr(i0), scr(i1), scr(i2)];
              } else {
                cp = clipNear([vert(i0), vert(i1), vert(i2)]);
                if (cp.length < 3) continue;
                pts = cp.map(function (p) { return toScreen(ctx, p.c); });
              }
              if (Math.abs(area2(pts)) < 0.02) continue;
              // Light the face at its corners (each with its own normal and colour): the corners feed a
              // Gouraud gradient, their average a flat fill.
              var c0 = cornerLit(i0, flip, nx, ny, nz), c1 = cornerLit(i1, flip, nx, ny, nz), c2 = cornerLit(i2, flip, nx, ny, nz);
              var lit = [(c0[0] + c1[0] + c2[0]) / 3, (c0[1] + c1[1] + c2[1]) / 3, (c0[2] + c1[2] + c2[2]) / 3];
              if (media && mat.color) { lit[0] *= mat.color.r; lit[1] *= mat.color.g; lit[2] *= mat.color.b; }
              var depth = (DEP[i0] + DEP[i1] + DEP[i2]) / 3;
              if (bd) bd.outline.push(pts);
              if (media) {
                sink.push({ z: depth, tex: { media: media, poly: cp, lit: lit, flipY: mat.map.flipY !== false }, op: op });
              } else {
                var fill = ctx.smooth && pts.length === 3 && smoothN ? gouraud($, ctx, pts, [c0, c1, c2]) : null;
                sink.push({ z: depth, d: polyD(outset(pts, op < 1 ? 0 : seam)), fill: fill || outColor(lit, ctx.tone, ctx.exposure), op: op });
              }
            }
          } else if (o.isMesh && mat.isShadowMaterial) {
            if (bd) for (var si = grp.start; si + 2 < end; si += 3) {
              var sp = [vi(si), vi(si + 1), vi(si + 2)].map(function (id) { return { c: clipV(new T.Vector3().fromBufferAttribute(pos, id).applyMatrix4(_M)) }; });
              var scp = clipNear(sp);
              if (scp.length >= 3) bd.outline.push(scp.map(function (p) { return toScreen(ctx, p.c); }));
            }
            if (bd) bd.shadowMaterial = mat;
          } else if (o.isLine || o.isLineSegments || (o.isMesh && mat.wireframe)) {
            var segs = [];
            if (o.isMesh) { for (var w = grp.start; w + 2 < end; w += 3) segs.push([vi(w), vi(w + 1)], [vi(w + 1), vi(w + 2)], [vi(w + 2), vi(w)]); }
            else if (o.isLineSegments) { for (var s2 = grp.start; s2 + 1 < end; s2 += 2) segs.push([vi(s2), vi(s2 + 1)]); }
            else { for (var s3 = grp.start; s3 + 1 < end; s3++) segs.push([vi(s3), vi(s3 + 1)]); if (o.isLineLoop && end - grp.start > 2) segs.push([vi(end - 1), vi(grp.start)]); }
            var lw = mat.isMeshBasicMaterial || !o.isMesh ? lineW * (mat.linewidth || 1) : lineW;
            segs.forEach(function (sg) {
              var A = new T.Vector3().fromBufferAttribute(pos, sg[0]).applyMatrix4(_M), B = new T.Vector3().fromBufferAttribute(pos, sg[1]).applyMatrix4(_M);
              var lc = col && mat.vertexColors ? [col.getX(sg[0]) * mat.color.r, col.getY(sg[0]) * mat.color.g, col.getZ(sg[0]) * mat.color.b] : [mat.color.r, mat.color.g, mat.color.b];
              var ca = clipV(A), cb = clipV(B);
              var da = ca.z + ca.w, db = cb.z + cb.w;
              if (da < 0 && db < 0) return;
              if (da < 0) { var ta = da / (da - db); ca.lerp(cb, ta); A.lerp(B, ta); }
              else if (db < 0) { var tb = db / (db - da); cb.lerp(ca, tb); B.lerp(A, tb); }
              var p0 = toScreen(ctx, ca), p1 = toScreen(ctx, cb);
              // Long lines are cut into short pieces, so each sorts at its own depth (a grid stays under objects).
              var pieces = Math.max(1, Math.min(64, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / (48 * k))));
              for (var q = 0; q < pieces; q++) {
                var u0 = q / pieces, u1 = (q + 1) / pieces;
                var m = A.clone().lerp(B, (u0 + u1) / 2), dz = -m.applyMatrix4(view).z;
                var c0 = ca.clone().lerp(cb, u0), c1 = ca.clone().lerp(cb, u1);
                var s0 = toScreen(ctx, c0), s1 = toScreen(ctx, c1);
                (bd ? bd.prims : prims).push({ z: dz - 1e-4, line: [s0, s1], w: lw, fill: outColor(fogged(ctx, lc, dz), ctx.tone, ctx.exposure), op: op });
              }
            });
          } else if (o.isPoints) {
            var size = mat.size || 1;
            for (var pi = grp.start; pi < end; pi++) {
              var P = new T.Vector3().fromBufferAttribute(pos, vi(pi)).applyMatrix4(_M), pc = clipV(P);
              if (pc.z + pc.w < 0) continue;
              var ps = toScreen(ctx, pc), pd = -P.clone().applyMatrix4(view).z;
              var px = mat.sizeAttenuation !== false && camera.isPerspectiveCamera ? size * (box.h / 2) * camera.projectionMatrix.elements[5] / Math.max(1e-6, pd) : size * k;
              var pcol = col && mat.vertexColors ? [col.getX(vi(pi)) * mat.color.r, col.getY(vi(pi)) * mat.color.g, col.getZ(vi(pi)) * mat.color.b] : [mat.color.r, mat.color.g, mat.color.b];
              prims.push({ z: pd, pt: [ps[0], ps[1], px], fill: outColor(fogged(ctx, pcol, pd), ctx.tone, ctx.exposure), op: op });
            }
          }
        }
      }
    });

    // Shadows: casters' triangles projected from each shadow-casting light onto each backdrop plane.
    var shadowLights = ctx.lights.dirs.concat(ctx.lights.points, ctx.lights.spots).filter(function (l) { return l.light.castShadow; });
    var casters = meshes.filter(function (o) { return o.isMesh && o.castShadow && !backdropOf(o); });
    var out = "";
    if (scene.background && scene.background.isColor && opts.background !== false) {
      out += '<rect x="' + fx(box.x) + '" y="' + fx(box.y) + '" width="' + fx(box.w) + '" height="' + fx(box.h) + '" fill="' + outColor([scene.background.r, scene.background.g, scene.background.b], "none", 1) + '"/>';
    }
    backdrops.forEach(function (bd) { bd.dist = new T.Box3().setFromObject(bd.o).getCenter(new T.Vector3()).distanceToSquared(ctx.camPos); });
    backdrops.sort(function (p, q) { return q.dist - p.dist; });
    backdrops.forEach(function (bd) {
      out += emit($, ctx, bd.prims, seam);
      if (opts.shadows === false || !bd.o.receiveShadow || !shadowLights.length || !casters.length || !bd.outline.length) return;
      shadowLights.forEach(function (l) {
        var dirToLight = l.d || null, n = bd.plane.normal, P0 = bd.plane.point, d = "";
        var tri = [new T.Vector3(), new T.Vector3(), new T.Vector3()], hit = new T.Vector3();
        casters.forEach(function (o) {
          var g = o.geometry, pos = g.attributes.position, idx = g.index, count = idx ? idx.count : pos.count;
          var instances = o.isInstancedMesh ? o.count : 1;
          for (var inst = 0; inst < instances; inst++) {
            _M.copy(o.matrixWorld);
            if (o.isInstancedMesh) { o.getMatrixAt(inst, _IM); _M.multiply(_IM); }
            for (var i = 0; i + 2 < count; i += 3) {
              var ok = true, pts = [];
              for (var v = 0; v < 3; v++) tri[v].fromBufferAttribute(pos, idx ? idx.getX(i + v) : i + v).applyMatrix4(_M);
              // Only the side facing the light: the far side projects onto the same patch.
              _e1.subVectors(tri[1], tri[0]); _e2.subVectors(tri[2], tri[0]); _n.crossVectors(_e1, _e2);
              var toL = dirToLight ? dirToLight : _toCam.subVectors(l.p, tri[0]);
              if (_n.dot(toL) <= 0 && o.material.side !== T.DoubleSide) continue;
              for (var v2 = 0; v2 < 3 && ok; v2++) {
                var P = tri[v2], ray = dirToLight ? dirToLight : new T.Vector3().subVectors(l.p, P).normalize();
                var above = P.clone().sub(P0).dot(n) * bd.sign;
                var denom = ray.dot(n) * bd.sign;
                if (above < -1e-6 || denom <= 1e-6) { ok = false; break; }
                hit.copy(P).addScaledVector(ray, -above / denom);
                var c = clipV(hit);
                if (c.z + c.w < 0) { ok = false; break; }
                pts.push(toScreen(ctx, c));
              }
              // One winding for every piece, so overlaps add up under the nonzero rule instead of cancelling.
              if (ok && Math.abs(area2(pts)) > 0.05) d += polyD(area2(pts) < 0 ? pts.reverse() : pts);
            }
          }
        });
        if (!d) return;
        var sm = bd.shadowMaterial, strength = l.light.shadow && l.light.shadow.intensity != null ? l.light.shadow.intensity : 1;
        var a = sm ? sm.opacity : 0.55 * strength * share(ctx, l, bd.plane.normal.clone().multiplyScalar(bd.sign));
        var sc = sm ? sm.color : new T.Color(0, 0, 0);
        var cid = $.uid("t3c");
        $.def('<clipPath id="' + cid + '"><path d="' + bd.outline.map(function (p) { return polyD(outset(p, 0.6)); }).join("") + '"/></clipPath>');
        var blur = opts.shadowBlur != null ? opts.shadowBlur : 2.5 * k * Math.max(1, (l.light.shadow && l.light.shadow.radius) || 1);
        var fid = "";
        if (blur > 0.2) { fid = $.uid("t3f"); $.def('<filter id="' + fid + '" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="' + fx(blur) + '"/></filter>'); }
        out += '<g clip-path="url(#' + cid + ')"><g opacity="' + fx(clamp01(a) * 100) / 100 + '"' + (fid ? ' filter="url(#' + fid + ')"' : "") + '><path d="' + d + '" fill="' + outColor([sc.r, sc.g, sc.b], "none", 1) + '"/></g></g>';
      });
    });
    out += emit($, ctx, prims, seam);
    return out;
  }

  /**
   * Gouraud shading in SVG: across a triangle, colour interpolated from its corners is linear in x and y,
   * so one linear gradient (along the brightness slope, from the darkest corner's colour to the brightest's)
   * reproduces it. Only where the corners differ visibly; otherwise null (a flat fill).
   */
  function gouraud($, ctx, pts, corner) {
    var cols = corner.map(function (c) { return outColor(c, ctx.tone, ctx.exposure); });
    var rgb = cols.map(function (h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; });
    var Y = rgb.map(function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; });
    var lo = 0, hi = 0;
    for (var i = 1; i < 3; i++) { if (Y[i] < Y[lo]) lo = i; if (Y[i] > Y[hi]) hi = i; }
    if (Y[hi] - Y[lo] < 0.75) return null;
    // L(x, y) = a x + b y + c through the three corners.
    var x0 = pts[0][0], y0 = pts[0][1], x1 = pts[1][0] - x0, y1 = pts[1][1] - y0, x2 = pts[2][0] - x0, y2 = pts[2][1] - y0;
    var det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-6) return null;
    var dY1 = Y[1] - Y[0], dY2 = Y[2] - Y[0];
    var a = (dY1 * y2 - dY2 * y1) / det, b = (dY2 * x1 - dY1 * x2) / det, g2 = a * a + b * b;
    if (g2 < 1e-9) return null;
    var span = (Y[hi] - Y[lo]) / g2, sx = pts[lo][0], sy = pts[lo][1];
    var id = $.uid("t3g");
    $.def('<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + fx(sx) + '" y1="' + fx(sy) + '" x2="' + fx(sx + a * span) + '" y2="' + fx(sy + b * span) + '"><stop offset="0" stop-color="' + cols[lo] + '"/><stop offset="1" stop-color="' + cols[hi] + '"/></linearGradient>');
    return "url(#" + id + ")";
  }

  /** The share of a surface's light that one light gives it (how dark that light's shadow is). */
  function share(ctx, l, normal) {
    var lum = function (c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    var total = lum(ctx.lights.ambient) + ctx.env;
    ctx.lights.hemis.forEach(function (h) { total += lum(h.sky) * 0.75 + lum(h.ground) * 0.25; });
    var mine = l.d ? lum(l.c) * Math.max(0, normal.dot(l.d)) : lum(l.c) * 0.5;
    ctx.lights.dirs.forEach(function (d) { total += lum(d.c) * Math.max(0, normal.dot(d.d)); });
    ctx.lights.points.concat(ctx.lights.spots).forEach(function (p) { total += lum(p.c) * 0.5; });
    return total > 0 ? clamp01(mine / total) : 0;
  }

  /** Primitives sorted far to near, neighbours with the same fill merged into one path. */
  function emit($, ctx, prims, seam) {
    prims.sort(function (p, q) { return q.z - p.z; });
    var out = "", runD = "", runFill = null, runOp = 1;
    function flush() { if (runD) out += '<path d="' + runD + '" fill="' + runFill + '"' + (runOp < 1 ? ' opacity="' + fx(runOp * 100) / 100 + '"' : "") + "/>"; runD = ""; runFill = null; }
    for (var i = 0; i < prims.length; i++) {
      var p = prims[i];
      if (p.d) {
        if (p.fill !== runFill || p.op !== runOp || p.op < 1) flush();
        runFill = p.fill; runOp = p.op; runD += p.d;
        continue;
      }
      flush();
      if (p.line) out += '<line x1="' + fx(p.line[0][0]) + '" y1="' + fx(p.line[0][1]) + '" x2="' + fx(p.line[1][0]) + '" y2="' + fx(p.line[1][1]) + '" stroke="' + p.fill + '" stroke-width="' + fx(p.w * 100) / 100 + '" stroke-linecap="round"' + (p.op < 1 ? ' opacity="' + fx(p.op * 100) / 100 + '"' : "") + "/>";
      else if (p.pt) { var r = Math.max(0.5, p.pt[2] / 2); out += '<rect x="' + fx(p.pt[0] - r) + '" y="' + fx(p.pt[1] - r) + '" width="' + fx(2 * r) + '" height="' + fx(2 * r) + '" fill="' + p.fill + '"' + (p.op < 1 ? ' opacity="' + fx(p.op * 100) / 100 + '"' : "") + "/>"; }
      else if (p.tex) out += texTriangle($, ctx, p.tex, p.op, seam);
    }
    flush();
    return out;
  }

  // ----------------------------------------------------------------------------------------------
  // Pictures on meshes: each triangle shows its part of the picture through an affine map, split
  // where perspective bends it, darkened (multiply) by its light.
  // ----------------------------------------------------------------------------------------------

  function texTriangle($, ctx, t, op, seam) {
    var tris = [];
    (function split(poly, depth) {
      if (poly.length > 3) { for (var i = 1; i + 1 < poly.length; i++) split([poly[0], poly[i], poly[i + 1]], depth); return; }
      var ws = poly.map(function (p) { return p.c.w; }), wmax = Math.max(ws[0], ws[1], ws[2]), wmin = Math.min(ws[0], ws[1], ws[2]);
      if (depth < 3 && wmin > 0 && wmax / wmin > 1.12) {
        var mid = function (a, b) { return { c: a.c.clone().lerp(b.c, 0.5), uv: a.uv.clone().lerp(b.uv, 0.5) }; };
        // Halve in clip space, which is linear in the world (and in uv): every piece is then nearly affine on screen.
        var ab = mid(poly[0], poly[1]), bc = mid(poly[1], poly[2]), ca = mid(poly[2], poly[0]);
        split([poly[0], ab, ca], depth + 1); split([ab, poly[1], bc], depth + 1); split([ca, bc, poly[2]], depth + 1); split([ab, bc, ca], depth + 1);
        return;
      }
      tris.push(poly);
    })(t.poly, 0);
    ctx.images = ctx.images || {};
    var imgId = ctx.images[t.media];
    if (!imgId) {
      imgId = ctx.images[t.media] = $.uid("t3i");
      $.def($.image(t.media, 0, 0, 1, 1, { fit: "cover" }).replace(/preserveAspectRatio="[^"]*"/, 'preserveAspectRatio="none"').replace("<image ", '<image id="' + imgId + '" '));
    }
    var img = '<use href="#' + imgId + '"/>';
    var shade = outColor(t.lit, ctx.tone, ctx.exposure), out = "";
    tris.forEach(function (tri) {
      var s = tri.map(function (p) { return toScreen(ctx, p.c); });
      var u = tri.map(function (p) { return [p.uv.x, t.flipY ? 1 - p.uv.y : p.uv.y]; });
      // Solve the affine map from (u, v) to screen (x, y) through the three corners.
      var du1 = u[1][0] - u[0][0], dv1 = u[1][1] - u[0][1], du2 = u[2][0] - u[0][0], dv2 = u[2][1] - u[0][1];
      var det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-12) return;
      var dx1 = s[1][0] - s[0][0], dy1 = s[1][1] - s[0][1], dx2 = s[2][0] - s[0][0], dy2 = s[2][1] - s[0][1];
      var a = (dx1 * dv2 - dx2 * dv1) / det, c = (dx2 * du1 - dx1 * du2) / det;
      var b = (dy1 * dv2 - dy2 * dv1) / det, d = (dy2 * du1 - dy1 * du2) / det;
      var e = s[0][0] - a * u[0][0] - c * u[0][1], f = s[0][1] - b * u[0][0] - d * u[0][1];
      var id = $.uid("t3t"), pd = polyD(outset(s, seam));
      $.def('<clipPath id="' + id + '"><path d="' + pd + '"/></clipPath>');
      // The shade is cut a little larger than the clip, so the clip's soft edge is the only one.
      out += '<g clip-path="url(#' + id + ')" style="isolation:isolate"' + (op < 1 ? ' opacity="' + fx(op * 100) / 100 + '"' : "") + '><g transform="matrix(' + [a, b, c, d, e, f].map(function (n) { return (Math.round(n * 1000) / 1000).toString(); }).join(" ") + ')">' + img + '</g>' +
        (shade.toLowerCase() === "#ffffff" ? "" : '<g style="mix-blend-mode:multiply"><path d="' + polyD(outset(s, seam + 2)) + '" fill="' + shade + '"/></g>') + "</g>";
    });
    return out;
  }

  // ----------------------------------------------------------------------------------------------
  // The GPU route: the scene goes to the host as three.js JSON (geometry once, then only what moves),
  // and a placeholder picture stands where the host puts the WebGL render.
  // ----------------------------------------------------------------------------------------------

  var glSent = { geometries: {}, shapes: {} }, glN = 0;
  var PLACED = { volitoCached: true };
  function geometryKey(g) {
    var v = g.index ? g.index.version : 0;
    for (var k in g.attributes) v += g.attributes[k].version + 1;
    return g.uuid + ":" + v;
  }
  function shapesOf(g) { var sh = g && g.parameters && g.parameters.shapes; return sh ? (Array.isArray(sh) ? sh : [sh]) : []; }
  function freshMeta() { return { geometries: {}, materials: {}, textures: {}, images: {}, shapes: {}, skeletons: {}, animations: {}, nodes: {} }; }
  function esc(str) { return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function handoff($, scene, camera, box, opts) {
    var meta = freshMeta();
    scene.traverse(function (o) {
      if (!o.geometry) return;
      var g = o.geometry;
      // Geometry goes as plain BufferGeometry data (exact, and loadable whatever made it — EdgesGeometry,
      // a custom class), once; after that only its uuid.
      if (glSent.geometries[g.uuid] === geometryKey(g)) meta.geometries[g.uuid] = PLACED;
      else if (!meta.geometries[g.uuid]) {
        var plain = Object.create(g);
        plain.parameters = undefined;
        plain.type = g.isInstancedBufferGeometry ? "InstancedBufferGeometry" : "BufferGeometry";
        meta.geometries[g.uuid] = T.BufferGeometry.prototype.toJSON.call(plain);
      }
      shapesOf(g).forEach(function (sh) { meta.shapes[sh.uuid] = PLACED; });
    });
    var json = scene.toJSON(meta);
    // Helpers and subclasses (GridHelper, a class of your own) travel as the base type three.js's loader knows.
    var kinds = {};
    scene.traverse(function (o) {
      kinds[o.uuid] = o.isScene ? "Scene" : o.isInstancedMesh ? "InstancedMesh" : o.isSkinnedMesh ? "SkinnedMesh" : o.isMesh ? "Mesh" : o.isLineSegments ? "LineSegments" : o.isLineLoop ? "LineLoop" : o.isLine ? "Line" : o.isPoints ? "Points" : o.isSprite ? "Sprite" : o.isLight || o.isCamera || o.isBone ? o.type : o.isGroup ? "Group" : "Object3D";
    });
    (function fix(node) {
      if (!node) return;
      if (kinds[node.uuid]) node.type = kinds[node.uuid];
      (node.children || []).forEach(fix);
    })(json.object);
    var list = function (lib) { var out = []; for (var k in lib) if (lib[k] !== PLACED) out.push(lib[k]); return out; };
    scene.traverse(function (o) {
      if (!o.geometry) return;
      glSent.geometries[o.geometry.uuid] = geometryKey(o.geometry);
      shapesOf(o.geometry).forEach(function (sh) { glSent.shapes[sh.uuid] = true; });
    });
    var targets = {};
    scene.traverse(function (o) {
      if ((o.isDirectionalLight || o.isSpotLight) && o.target) { o.target.updateMatrixWorld(true); targets[o.uuid] = new T.Vector3().setFromMatrixPosition(o.target.matrixWorld).toArray(); }
    });
    var media = [];
    for (var t in meta.textures) { var ud = meta.textures[t].userData; if (ud && ud.volitoMedia && media.indexOf(ud.volitoMedia) < 0) media.push(ud.volitoMedia); }
    var payload = {
      object: json.object, geometries: list(meta.geometries), materials: list(meta.materials), textures: list(meta.textures),
      images: list(meta.images), shapes: list(meta.shapes), camera: camera.toJSON(freshMeta()).object, cameraWorld: camera.matrixWorld.toArray(),
      targets: targets, media: media, box: { x: box.x, y: box.y, w: box.w, h: box.h },
      opts: { toneMapping: opts.toneMapping || "none", exposure: opts.exposure != null ? opts.exposure : 1, environment: opts.environment || null, environmentIntensity: opts.environmentIntensity, shadows: opts.shadows !== false, background: opts.background !== false, shadowType: opts.shadowType || null, post: opts.post || null },
    };
    var id = ++glN;
    return '<image href="volito-three:' + id + '" x="' + fx(box.x) + '" y="' + fx(box.y) + '" width="' + fx(box.w) + '" height="' + fx(box.h) + '" preserveAspectRatio="none"/>' +
      '<metadata data-volito-three="' + id + '">' + esc(JSON.stringify(payload)) + "</metadata>";
  }

  // ----------------------------------------------------------------------------------------------
  // Helpers for programs
  // ----------------------------------------------------------------------------------------------

  function glyphTable(face) {
    var g = typeof MM_GLYPHS === "object" ? MM_GLYPHS : {};
    var key = typeof face === "string" ? face : face && face.family ? face.family + ":" + (face.weight || 700) : "";
    if (g[key]) return g[key];
    var fam = String(key).split(":")[0];
    for (var k in g) if (k.split(":")[0] === fam) return g[k];
    for (var k2 in g) return g[k2];
    return null;
  }

  /** Extruded text in a bundled face: o = {face, size (world units, cap height ≈ 0.72 size), depth, anchor, ls (em), bevel, curveSegments}. */
  function text($, str, o) {
    o = o || {};
    var face = o.face || ($.font ? $.font("display") : "Inter:900");
    var G = glyphTable(face), size = o.size != null ? o.size : 1;
    var shapes = [], x = 0, sc = size / 1000, ls = (o.ls || 0) * size;
    if (!G) return new T.BufferGeometry();
    Array.from(String(str)).forEach(function (ch) {
      var gl = G.g[String(ch.codePointAt(0))];
      if (!gl) { x += 500 * sc + ls; return; }
      if (gl[1]) {
        var path = new T.ShapePath();
        var tok = String(gl[1]).match(/[MLQCZmlqcz]|-?\d*\.?\d+(?:e-?\d+)?/g) || [], i = 0, cmd = "";
        var num = function () { return Number(tok[i++]); };
        while (i < tok.length) {
          if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++];
          if (cmd === "M") path.moveTo(x + num() * sc, num() * sc);
          else if (cmd === "L") path.lineTo(x + num() * sc, num() * sc);
          else if (cmd === "Q") { var qx = x + num() * sc, qy = num() * sc; path.quadraticCurveTo(qx, qy, x + num() * sc, num() * sc); }
          else if (cmd === "C") { var c1x = x + num() * sc, c1y = num() * sc, c2x = x + num() * sc, c2y = num() * sc; path.bezierCurveTo(c1x, c1y, c2x, c2y, x + num() * sc, num() * sc); }
          else if (cmd === "Z" || cmd === "z") { /* closed by toShapes */ }
          else i++;
        }
        shapes.push.apply(shapes, path.toShapes());
      }
      x += gl[0] * sc + ls;
    });
    var depth = o.depth != null ? o.depth : size * 0.25, bevel = o.bevel || 0;
    var geo = new T.ExtrudeGeometry(shapes, { depth: depth, curveSegments: o.curveSegments || 6, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 2 });
    geo.computeBoundingBox();
    var bb = geo.boundingBox, w = Math.max(0, x - ls), capH = (G.asc || 720) * sc * 0.72;
    var ax = o.anchor === "start" ? 0 : o.anchor === "end" ? -w : -w / 2;
    geo.translate(ax, -capH / 2, -depth / 2);
    geo.userData.width = w; geo.userData.capHeight = capH;
    return geo;
  }

  /** One of the graphic's pictures as a texture: renders on meshes here and on the GPU route. */
  function image($, id) {
    var tex = new T.Texture();
    tex.colorSpace = T.SRGBColorSpace;
    tex.userData.volitoMedia = String(id);
    tex.source.data = null;
    return tex;
  }

  /** Where a world point lands in px: {x, y, depth (distance in front of the camera), visible}. */
  function screen($, camera, p, box) {
    box = box || $.region || { x: 0, y: 0, w: $.W, h: $.H };
    if (camera.isPerspectiveCamera && Math.abs(camera.aspect - box.w / box.h) > 1e-6) { camera.aspect = box.w / box.h; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(true);
    var v = new T.Vector3(p.x != null ? p.x : p[0], p.y != null ? p.y : p[1], p.z != null ? p.z : p[2]);
    var depth = -v.clone().applyMatrix4(camera.matrixWorldInverse).z;
    v.project(camera);
    return { x: box.x + (v.x + 1) / 2 * box.w, y: box.y + (1 - v.y) / 2 * box.h, depth: depth, visible: depth > 0 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
  }

  return { render: render, text: text, image: image, screen: screen };
})();

function renderThree($, scene, camera, opts) { return VOLITO_THREE.render($, scene, camera, opts); }
function threeText($, str, opts) { return VOLITO_THREE.text($, str, opts); }
function threeImage($, id) { return VOLITO_THREE.image($, id); }
function threeToScreen($, camera, point, box) { return VOLITO_THREE.screen($, camera, point, box); }
