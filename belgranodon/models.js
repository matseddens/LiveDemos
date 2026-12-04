function texture(THREE, width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  map.minFilter = THREE.NearestMipmapNearestFilter;
  return { map, ctx };
}

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Horizontal octagonal sections describe the changing cross-section of dressed stone.
function masonry(THREE, sections) {
  const rings = sections.map(([y, width, depth, x = 0, z = 0, corner = 0.16]) => {
    const w = width / 2;
    const d = depth / 2;
    const c = Math.min(w, d) * corner;
    return [[-w + c, d], [-w, d - c], [-w, -d + c], [-w + c, -d],
      [w - c, -d], [w, -d + c], [w, d - c], [w - c, d]]
      .map(([px, pz]) => [x + px, y, z + pz]);
  });
  const positions = [];
  const uv = [];
  function triangle(a, b, c, ta, tb, tc) {
    positions.push(...a, ...b, ...c);
    uv.push(...ta, ...tb, ...tc);
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const lower = rings[r];
    const upper = rings[r + 1];
    const h = (upper[0][1] - lower[0][1]) * 0.43;
    for (let side = 0; side < 8; side++) {
      const next = (side + 1) % 8;
      const a = lower[side], b = lower[next];
      const c = upper[side], d = upper[next];
      const w = Math.hypot(a[0] - b[0], a[2] - b[2]) * 0.43;
      const ox = (side % 3) * 0.11;
      const oy = (r % 3) * 0.19;
      triangle(a, c, b, [ox, oy], [ox, oy + h], [ox + w, oy]);
      triangle(b, c, d, [ox + w, oy], [ox, oy + h], [ox + w, oy + h]);
    }
  }
  const low = rings[0];
  const high = rings.at(-1);
  const planar = (p) => [p[0] * 0.43, p[2] * 0.43];
  for (let i = 1; i < 7; i++) {
    triangle(low[0], low[i], low[i + 1], planar(low[0]), planar(low[i]), planar(low[i + 1]));
    triangle(high[0], high[i + 1], high[i], planar(high[0]), planar(high[i + 1]), planar(high[i]));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildGuardian(THREE) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const { map: pavers } = texture(THREE, 64, 64, (ctx) => {
    const next = rng(87);
    for (let y = 0; y < 64; y += 13) {
      ctx.fillStyle = "#837a83";
      ctx.fillRect(0, y, 64, 13);
      for (let x = -((y / 13) % 2) * 9; x < 64; x += 19) {
        const shade = Math.floor(174 + next() * 37);
        ctx.fillStyle = `rgb(${shade + 9},${shade + 2},${shade})`;
        ctx.fillRect(x, y, 18, 12);
        ctx.fillStyle = "#ffffff35";
        ctx.fillRect(x, y, 17, 1);
        ctx.fillStyle = "#44374035";
        ctx.fillRect(x, y + 11, 18, 1);
        for (let j = 0; j < 12; j++) {
          ctx.fillStyle = next() > 0.55 ? "#fff3ce24" : "#382b3d18";
          ctx.fillRect(x + Math.floor(next() * 18), y + Math.floor(next() * 11), 1 + Math.floor(next() * 4), 1);
        }
      }
    }
  });
  pavers.wrapS = pavers.wrapT = THREE.RepeatWrapping;
  const lit = (color, map = null) => new THREE.MeshLambertMaterial({ color, map, flatShading: true });
  const stone = lit(0xe2d3ca, pavers);
  const limestone = lit(0xffead3, pavers);
  const shadow = lit(0x8d8799, pavers);
  const blue = lit(0x72ace0);
  const cream = lit(0xf2e1cb);
  const gold = lit(0xca954b);
  const goldLight = lit(0xffd47b);
  const bronze = lit(0x583e42);
  const recess = lit(0x342932);
  const eye = lit(0xffcb64);
  eye.emissive.set(0xffab42);
  eye.emissiveIntensity = 1.1;

  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  function building(parent, material, sections) {
    return mesh(parent, masonry(THREE, sections), material);
  }

  function carved(parent, shape, material, depth, x, y, z, bevel = 0.055) {
    const outline = new THREE.Shape();
    shape.forEach(([px, py], i) => (i === 0 ? outline.moveTo(px, py) : outline.lineTo(px, py)));
    outline.closePath();
    const geometry = new THREE.ExtrudeGeometry(outline, {
      depth, bevelEnabled: Boolean(bevel), bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 1, steps: 1, curveSegments: 1
    });
    return mesh(parent, geometry, material, x, y, z);
  }

  function bridge(parent, x, z, width, top, bottom, color) {
    return building(parent, color, [
      [bottom, width * 0.92, 1.12, x, z, 0.32],
      [top - 0.13, width, 1.28, x, z, 0.32],
      [top, width, 1.24, x, z, 0.32]
    ]);
  }

  function drum(parent, radius, depth, material, x, y, z, sides = 12) {
    const part = mesh(parent, new THREE.CylinderGeometry(radius, radius, depth, sides), material, x, y, z);
    part.rotation.x = Math.PI / 2;
    return part;
  }

  function sun(parent, radius, x, y, z, glow) {
    const emblem = new THREE.Group();
    emblem.position.set(x, y, z);
    parent.add(emblem);
    drum(emblem, radius * 0.55, 0.095, bronze, 0, 0, -0.035);
    drum(emblem, radius * 0.48, 0.095, goldLight, 0, 0, 0.018);
    const rays = [];
    const count = 28;
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const length = radius * (i % 2 === 0 ? 1 : 0.84);
      const r = radius * 0.47;
      const point = (a, d) => [Math.cos(a) * d, Math.sin(a) * d, 0];
      rays.push(...point(angle - 0.077, r), ...point(angle + 0.069, r), ...point(angle - (i % 2) * 0.024, length));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(rays, 3));
    geometry.computeVertexNormals();
    const rayMaterial = gold.clone();
    rayMaterial.side = THREE.DoubleSide;
    mesh(emblem, geometry, rayMaterial);
    if (glow) {
      const visor = lit(0xffce73);
      visor.emissive.set(0xffb14d);
      visor.emissiveIntensity = 0.15;
      rayMaterial.emissive.copy(visor.emissive);
      const disc = drum(emblem, radius * 0.39, 0.034, visor, 0, 0, 0.084);
      disc.userData.rays = rayMaterial;
      const mark = new THREE.MeshBasicMaterial({ color: 0x744627 });
      for (const side of [-1, 1]) {
        const eyebrow = mesh(emblem, new THREE.PlaneGeometry(radius * 0.18, radius * 0.039), mark, side * radius * 0.15, radius * 0.085, 0.106);
        eyebrow.rotation.z = side * -0.13;
        drum(emblem, radius * 0.035, 0.01, mark, side * radius * 0.14, radius * 0.011, 0.105, 5);
      }
      const nose = mesh(emblem, new THREE.PlaneGeometry(radius * 0.044, radius * 0.16), mark, 0, -radius * 0.045, 0.107);
      nose.rotation.z = -0.17;
      mesh(emblem, new THREE.PlaneGeometry(radius * 0.15, radius * 0.024), mark, 0, -radius * 0.18, 0.107);
      return { emblem, disc };
    }
    return { emblem };
  }

  const { map: ensign } = texture(THREE, 96, 64, (ctx) => {
    ctx.fillStyle = "#79b9ef";
    ctx.fillRect(0, 0, 96, 64);
    ctx.fillStyle = "#eef2ee";
    ctx.fillRect(0, 21, 96, 22);
    ctx.fillStyle = "#ad702d";
    ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const angle = i * Math.PI / 24;
      const r = i % 2 ? 5.5 : 10;
      ctx.lineTo(48 + Math.cos(angle) * r, 32 + Math.sin(angle) * r);
    }
    ctx.fill();
    ctx.fillStyle = "#fed37b";
    ctx.beginPath();
    ctx.arc(48, 32, 5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = "#825224";
    ctx.fillRect(46, 31, 1, 1);
    ctx.fillRect(50, 31, 1, 1);
    ctx.fillRect(47, 34, 3, 1);
  });
  const flagMaterial = new THREE.MeshLambertMaterial({
    map: ensign, side: THREE.DoubleSide, flatShading: true, emissive: 0x2e4359, emissiveIntensity: 0.6
  });
  const flags = [];
  function flag(parent, x, y, z, angle, size) {
    const frame = new THREE.Group();
    frame.position.set(x, y, z);
    frame.rotation.y = angle;
    parent.add(frame);
    mesh(frame, new THREE.CylinderGeometry(0.042, 0.064, size * 0.89, 6), bronze, 0, size * 0.425, 0);
    mesh(frame, new THREE.IcosahedronGeometry(0.09), goldLight, 0, size * 0.9, 0);
    const cloth = new THREE.PlaneGeometry(size, size * 0.62, 13, 4);
    cloth.translate(size * 0.5, size * 0.51, 0);
    mesh(frame, cloth, flagMaterial);
    flags.push({ position: cloth.getAttribute("position"), cloth, size, phase: flags.length * 1.5 });
  }

  // The narrow prow and its armor continue the main keel instead of floating in front of it.
  building(chassis, shadow, [
    [2.55, 2.1, 3.7, 0, -0.63, 0.4], [3.13, 4.56, 6.25, 0, -0.45, 0.38],
    [4.3, 5.77, 7.95, 0, -0.54, 0.42], [4.65, 5.58, 8.31, 0, -0.49, 0.41]
  ]);
  building(chassis, stone, [
    [4.61, 5.54, 8.31, 0, -0.49, 0.41], [5.12, 5.33, 7.64, 0, -0.55, 0.34],
    [5.48, 3.33, 6.01, 0, -0.32, 0.27]
  ]);
  const prowOutline = [[-2.03, 1.23], [2.03, 1.23], [1.74, 0.39], [1.04, -0.28], [0.55, -0.75],
    [0, -0.94], [-0.55, -0.75], [-1.04, -0.28], [-1.74, 0.39]];
  const prow = new THREE.Group();
  chassis.add(prow);
  prow.position.set(0, 3.76, 3.78);
  prow.rotation.x = -0.24;
  carved(prow, prowOutline, shadow, 0.32, 0, 0, 0, 0.16);
  carved(prow, prowOutline.map(([x, y]) => [x * 0.9, y * 0.92]), limestone, 0.09, 0, 0.01, 0.43, 0.08);
  carved(prow, [[-1.82, 0.88], [1.82, 0.88], [1.72, 0.76], [-1.72, 0.76]], gold, 0.034, 0, 0, 0.53, 0.018);

  // Hand-built relief on the breastplate: wing, drapery, and a raised torch.
  carved(prow, [[-0.14, -0.46], [0.18, -0.42], [0.4, -0.28], [0.22, 0.09], [0.32, 0.45],
    [0.15, 0.57], [-0.14, 0.49], [-0.25, 0.17]], cream, 0.075, 0, 0, 0.53, 0.035);
  mesh(prow, new THREE.DodecahedronGeometry(0.145), cream, 0.054, 0.68, 0.62).scale.set(0.8, 1.12, 0.8);
  carved(prow, [[0.14, 0.41], [0.75, 0.62], [1.27, 0.61], [0.97, 0.38], [0.59, 0.23],
    [0.93, 0.28], [0.72, 0.06], [0.37, -0.07], [0.15, 0.12]], cream, 0.055, 0, 0, 0.54, 0.03);
  carved(prow, [[-0.14, 0.45], [-0.43, 0.38], [-0.65, 0.92], [-0.52, 0.98], [-0.34, 0.59], [-0.04, 0.57]],
    cream, 0.046, 0, 0, 0.55, 0.025);
  mesh(prow, new THREE.CylinderGeometry(0.034, 0.05, 0.27, 5), bronze, -0.6, 1.06, 0.63).rotation.z = 0.15;
  mesh(prow, new THREE.OctahedronGeometry(0.12), goldLight, -0.62, 1.25, 0.63).scale.set(0.63, 1.2, 0.61);

  const inscribed = building(chassis, limestone, [
    [4.79, 2.24, 0.56, 0, 2.96], [6.32, 1.85, 0.52, 0, 2.64]
  ]);
  inscribed.receiveShadow = true;
  const { emblem, disc } = sun(chassis, 0.72, 0, 5.6, 3.19, true);
  emblem.rotation.x = -0.19;
  const core = new THREE.Object3D();
  emblem.add(core);
  core.position.z = 0.17;

  // The center tower is set back from the breastplate, with recessed vertical ribs.
  building(chassis, shadow, [
    [5.28, 2.82, 3.37, 0, 0.5], [8.05, 2.68, 2.65, 0, 0.42],
    [10.54, 2.22, 2.08, 0, 0.32], [10.91, 1.88, 1.81, 0, 0.27]
  ]);
  building(chassis, limestone, [
    [5.26, 2.23, 0.61, 0, 1.94], [8.11, 1.96, 0.54, 0, 1.61],
    [10.53, 1.72, 0.48, 0, 1.37], [10.77, 1.53, 0.62, 0, 1.19]
  ]);
  for (const side of [-1, 1]) {
    building(chassis, stone, [
      [5.35, 0.38, 0.63, side * 1.07, 2.06],
      [8.16, 0.34, 0.55, side * 0.93, 1.76], [10.6, 0.28, 0.3, side * 0.8, 1.56]
    ]);
    building(chassis, recess, [
      [6.22, 0.103, 0.064, side * 0.8, 2.22], [8.9, 0.1, 0.062, side * 0.67, 1.82]
    ]);
  }
  const brow = [[-0.94, 0.56], [-0.51, 0.42], [0, 0.49], [0.51, 0.42], [0.94, 0.56],
    [0.7, -0.14], [0.29, -0.26], [0, -0.68], [-0.29, -0.26], [-0.7, -0.14]];
  carved(chassis, brow, recess, 0.18, 0, 9.68, 1.6, 0.07);
  carved(chassis, [[-0.9, 0.52], [-0.56, 0.39], [0, 0.47], [0.56, 0.39], [0.9, 0.52],
    [0.63, 0.04], [0.3, 0.08], [0, -0.27], [-0.3, 0.08], [-0.63, 0.04]], limestone, 0.16, 0, 9.91, 1.77, 0.06);
  const eyes = [];
  for (const side of [-1, 1]) {
    const lens = [[0.22, 0.12], [0.68, 0.24], [0.61, 0.06], [0.25, -0.055]]
      .map(([x, y]) => [side * x, y]);
    eyes.push(carved(chassis, lens, eye, 0.018, 0, 9.66, 1.86, 0));
    carved(chassis, [[0.66, 0], [0.77, 0.11], [0.53, -0.39], [0.35, -0.43]]
      .map(([x, y]) => [side * x, y]), stone, 0.08, 0, 9.63, 1.82, 0.035);
  }
  carved(chassis, [[-0.23, -0.02], [0, 0.19], [0.23, -0.02], [0, -0.46]],
    shadow, 0.18, 0, 9.56, 1.83, 0.052);
  for (const crown of [
    [10.57, 10.76, 2.13, 1.85], [10.77, 10.95, 1.79, 1.65], [10.94, 11.1, 1.49, 1.47]
  ]) {
    building(chassis, limestone, [
      [crown[0], crown[2], crown[3], 0, 0.33, 0.23],
      [crown[1], crown[2] * 0.92, crown[3] * 0.95, 0, 0.3, 0.23]
    ]);
  }

  function obelisk(side, rear) {
    const tower = new THREE.Group();
    tower.position.set(side * (rear ? 2.17 : 2.61), rear ? 4.69 : 4.45, rear ? -3.33 : 1.92);
    tower.rotation.z = side * (rear ? -0.22 : -0.29);
    tower.rotation.x = rear ? -0.2 : -0.06;
    chassis.add(tower);
    const factor = rear ? 0.63 : 1;
    tower.scale.setScalar(factor);
    const widths = (at) => [1.66 - at * 0.238, 1.49 - at * 0.21];
    function stretch(y0, y1, material) {
      return building(tower, material, [[y0, ...widths(y0)], [y1, ...widths(y1)]]);
    }
    building(tower, shadow, [[-0.27, 1.36, 1.19], [0, 1.66, 1.49], [0.18, 1.62, 1.43]]);
    stretch(0.16, 0.93, limestone);
    stretch(0.93, 1.06, gold);
    stretch(1.06, 1.42, blue);
    stretch(1.42, 1.77, cream);
    stretch(1.77, 2.28, blue);
    stretch(2.28, 2.39, gold);
    stretch(2.39, 4.78, stone);
    building(tower, limestone, [[4.78, ...widths(4.78)], [5.11, 0.19, 0.18]]);
    const seal = sun(tower, 0.42, 0, 0.45, 0.72, false);
    seal.emblem.rotation.x = -0.105;
    flag(tower, 0, 5.04, 0, side === 1 ? -0.27 : 2.87, rear ? 1.72 : 1.31);

    const pierX = side * (rear ? 1.55 : 2.15);
    const pierZ = rear ? -2.77 : 1.35;
    bridge(chassis, pierX, pierZ, 2.1, 5.48, 5.11, shadow);
    bridge(chassis, pierX, pierZ, 2.2, 5.56, 5.42, blue);
    bridge(chassis, pierX, pierZ, 2.17, 5.69, 5.55, cream);
    bridge(chassis, pierX, pierZ, 2.12, 5.82, 5.68, blue);
    for (let i = -1; i <= 1; i++) {
      drum(chassis, 0.072, 0.04, gold, pierX + i * 0.46, 5.618, pierZ + 0.623, 7);
    }
  }
  for (const side of [-1, 1]) {
    obelisk(side, true);
    obelisk(side, false);
  }

  const legs = [];
  function leg(side, rear) {
    const hipX = side * (rear ? 1.98 : 2.63);
    const hipZ = rear ? -2.69 : 1.87;
    const hipY = rear ? 3.89 : 4.19;
    const upper = new THREE.Group();
    const lower = new THREE.Group();
    const foot = new THREE.Group();
    root.add(upper, lower, foot);
    const knee = new THREE.Vector3(side * (rear ? 2.65 : 3.17), 2.35, rear ? -2.95 : 2.3);
    const ankle = new THREE.Vector3(side * (rear ? 3.14 : 3.88), 0.73, rear ? -3.18 : 2.76);
    const natural = ankle.clone();
    const top = new THREE.Vector3();
    const joint = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const scale = rear ? 0.79 : 1;
    upper.scale.set(scale, 1, scale);
    lower.scale.set(scale, 1, scale);
    foot.scale.setScalar(scale);
    upper.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.94, 0), shadow));
    building(upper, stone, [
      [0, 1.08, 1.1], [0.18, 1.72, 1.52], [0.79, 1.56, 1.36], [1, 1.07, 1.02]
    ]);
    building(upper, shadow, [[0.16, 1.73, 1.53], [0.24, 1.72, 1.5]]);
    building(upper, limestone, [[0.65, 1.63, 1.41], [0.75, 1.63, 1.41]]);
    building(lower, shadow, [[0, 1.74, 1.27], [0.24, 1.5, 1.14], [0.85, 1.04, 0.92], [1, 1.25, 1.07]]);
    for (const rib of [-0.54, -0.18, 0.18, 0.54]) {
      building(lower, limestone, [
        [0.06, 0.21, 0.23, rib, 0.57], [0.75, 0.12, 0.19, rib * 0.73, 0.48],
        [0.86, 0.16, 0.19, rib * 0.71, 0.47]
      ]);
    }
    building(lower, stone, [[0.9, 1.19, 1], [1, 1.28, 1.11]]);
    building(foot, stone, [[0, 2.36, 2.06, 0, 0.17], [0.18, 2.14, 1.95, 0, 0.18],
      [0.77, 1.53, 1.53, 0, -0.06], [0.85, 1.53, 1.46, 0, -0.06]]);
    for (const edge of [-1, 1]) {
      building(foot, limestone, [
        [0.08, 0.49, 1.98, edge * 0.82, 0.22], [0.72, 0.33, 1.3, edge * 0.6, -0.03]
      ]);
    }
    for (let i = 0; i < 6; i++) {
      const y = 0.05 + i * 0.121;
      mesh(foot, new THREE.BoxGeometry(1.1 - i * 0.063, 0.122, 0.47), i % 2 ? limestone : stone,
        0, y, 1.12 - i * 0.121);
    }

    function pointSegment(part, start, end) {
      direction.subVectors(end, start);
      part.position.copy(start);
      part.scale.y = direction.length();
      part.quaternion.setFromUnitVectors(up, direction.normalize());
    }
    legs.push((t, plant, settle) => {
      const stride = Math.sin(t * 2.6 + side + (rear ? Math.PI : 0)) * (1 - plant);
      ankle.set(natural.x, natural.y + Math.max(0, stride) * 0.48, natural.z + stride * 0.39);
      foot.position.set(ankle.x, ankle.y - natural.y, ankle.z);
      foot.rotation.y = side * 0.14;
      top.set(hipX, hipY + settle, hipZ);
      joint.set(knee.x, knee.y + (stride * 0.22 + settle * 0.46), knee.z + stride * 0.24);
      pointSegment(upper, joint, top);
      pointSegment(lower, ankle, joint);
    });
  }
  for (const side of [-1, 1]) {
    leg(side, true);
    leg(side, false);
  }

  function update(t, plant = 1, charge = 0) {
    const settle = Math.cos(t * 2.7) * (1 - plant) * 0.15 - charge * 0.12;
    chassis.position.y = settle;
    chassis.rotation.x = charge * -0.018;
    eye.emissiveIntensity = 1.05 + charge * 2.75 + 0.14 * Math.sin(t * 13);
    disc.material.emissiveIntensity = 0.26 + charge * 3.2;
    disc.userData.rays.emissiveIntensity = charge * 1.8;
    for (const { position, cloth, size, phase } of flags) {
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i) / size;
        const y = (1 - cloth.attributes.uv.getY(i)) * -size * 0.62 + size * 0.82;
        const wave = 5.7 * x - t * 4.8 + phase;
        position.setY(i, y - x * size * 0.11 + Math.sin(wave + 0.7) * x * size * 0.095);
        position.setZ(i, Math.sin(wave) * x * size * (0.2 + charge * 0.1)
          + Math.sin(wave * 2.4 + y * 3) * x * size * 0.041);
      }
      position.needsUpdate = true;
      cloth.computeVertexNormals();
    }
    for (const animateLeg of legs) animateLeg(t, plant, settle);
  }
  update(0);
  return { root, core, eyes, update };
}

export function buildBoss(THREE) {
  const root = new THREE.Group();
  const portrait = texture(THREE, 144, 144, () => {});
  portrait.map.generateMipmaps = false;
  portrait.map.minFilter = THREE.NearestFilter;
  const material = new THREE.MeshBasicMaterial({
    map: portrait.map, transparent: true, alphaTest: 0.48, side: THREE.DoubleSide
  });
  const figure = new THREE.Mesh(new THREE.PlaneGeometry(4.38, 4.38), material);
  figure.position.set(0, 2.19, 0);
  root.add(figure);

  const ctx = portrait.ctx;
  const ink = "#19182e";
  const royal = "#24264f";
  const navy = "#141631";
  const highlight = "#494a7d";
  const skin = "#d99d82";
  const blush = "#aa625d";
  const light = "#f8bea1";
  const pearl = "#fff0df";

  function fill(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.fill();
  }

  function pixel(x, y, color, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function head(stunned, braced) {
    ctx.save();
    ctx.translate(43, 43);
    ctx.rotate(stunned ? .34 : braced ? .10 : -.035);
    ctx.scale(.79, .82);
    ctx.translate(-43, -43);
    // The bouffant rises over the forehead, then curls in behind one ear.
    fill(ink, [[18,22],[19,17],[22,13],[23,9],[29,6],[35,3],[43,3],[48,5],[53,5],
      [59,9],[62,13],[65,15],[67,21],[66,26],[68,30],[65,36],[61,38],[59,42],
      [52,44],[42,50],[35,49],[29,44],[25,39],[21,37],[19,32]]);
    fill('#6e4951', [[20,23],[23,15],[26,11],[32,7],[40,4],[47,6],[53,6],[60,11],
      [64,17],[65,26],[66,30],[62,35],[58,40],[51,41],[28,39],[23,35],[21,30]]);
    fill('#90634f', [[20,23],[24,16],[27,12],[34,8],[43,6],[50,8],[56,9],[61,13],
      [63,18],[61,23],[58,24],[51,19],[43,21],[37,27],[32,34],[28,36],[23,31]]);
    fill('#be9979', [[21,24],[25,15],[31,11],[40,7],[47,7],[53,10],[55,13],
      [48,12],[42,13],[34,17],[30,21],[27,22],[26,29],[23,30]]);
    fill('#e3c0a3', [[25,17],[30,12],[41,8],[47,9],[42,11],[35,13],[31,17],[28,18],[26,23]]);
    fill('#bb896c', [[38,16],[45,12],[51,12],[59,15],[62,19],[60,22],[53,18],[47,17],[40,21],[34,23]]);
    fill('#856055', [[24,28],[29,24],[35,21],[42,16],[47,16],[43,20],[35,25],[31,32],[29,35],[24,34]]);
    fill('#9a6b58', [[58,22],[61,21],[64,23],[63,29],[65,31],[61,35],[59,37],[55,38],[57,32]]);
    fill('#4f3645', [[53,13],[60,12],[63,15],[65,20],[65,23],[62,24],[59,19],[55,17],[50,17]]);
    fill('#e1bd99', [[48,9],[55,10],[60,13],[61,16],[57,15],[54,13],[49,12],[44,14],[38,17],[34,18],[38,14]]);
    fill('#be957c', [[61,19],[64,21],[65,25],[63,27],[61,25],[59,24],[58,21]]);
    fill('#674659', [[59,26],[63,29],[61,33],[58,36],[55,36],[58,31]]);
    for (const [x,y,w] of [[28,15,4],[35,12,3],[48,10,4],[54,13,3],[30,20,3],[52,17,4],[60,29,3],[58,34,3]]) {
      pixel(x,y,'#e0ae85',w,1);
    }

    // Long cheek, strong nose, compressed lips and a heavy upper eyelid.
    fill('#733f4c', [[33,26],[40,23],[46,19],[52,20],[56,25],[57,31],[56,39],
      [52,44],[47,48],[41,49],[36,47],[33,44],[30,41],[29,36],[28,33],[30,30]]);
    fill('#c48273', [[33,27],[40,25],[47,21],[51,22],[54,25],[55,31],[54,38],
      [51,43],[46,46],[41,47],[37,46],[37,43],[33,42],[32,39],[29,37],[30,34]]);
    fill('#e6ae92', [[34,27],[41,25],[47,22],[50,23],[52,26],[52,30],[49,33],
      [51,36],[48,40],[44,43],[40,44],[37,42],[36,39],[32,38],[32,36],[36,33],[37,30],[33,31]]);
    fill('#f7c5a6', [[40,26],[46,23],[49,24],[50,27],[46,27],[44,30],[41,32],
      [40,35],[35,37],[32,36],[35,34],[36,31],[39,30]]);
    fill('#b56e69', [[31,36],[35,37],[37,39],[43,36],[46,37],[44,39],[40,40],
      [38,43],[35,42],[35,40],[31,39]]);
    fill('#a36264', [[51,30],[54,28],[54,34],[52,39],[47,43],[45,42],[49,38]]);
    fill('#efd1ad', [[39,43],[42,44],[46,42],[46,44],[43,46],[40,46]]);
    fill('#9c5c60', [[34,38],[36,39],[39,38],[40,36],[42,36],[40,39],[38,40],[36,40]]);
    fill('#ffe3c0', [[33,35],[36,33],[38,31],[39,34],[36,36],[33,36]]);
    fill('#86535e', [[33,34],[36,34],[39,30],[40,31],[38,36],[35,37],[31,37]]);
    fill('#f4cbb1', [[34,34],[37,31],[39,30],[38,34],[36,36],[32,36]]);
    fill('#a57173', [[44,33],[47,32],[52,32],[50,34],[46,35]]);
    fill('#ab7279', [[40,36],[43,36],[45,38],[47,39],[46,40],[42,38]]);
    pixel(47,42,'#885762',2,1);
    pixel(51,34,'#f1ad91',2,2);
    pixel(49,38,'#884951',2);
    pixel(47,40,'#a66368',2);
    pixel(35,33,'#b07a73',2);
    if (stunned) {
      fill('#5b323f', [[34,31],[36,27],[39,27],[38,30],[35,32]]);
      fill('#5b323f', [[44,29],[47,27],[50,28],[49,30],[46,30]]);
      fill('#4d273d', [[35,42],[37,38],[40,36],[44,37],[47,40],[46,44],[43,47],[39,47],[37,45]]);
      pixel(39,38,'#f6d1bd',5,2);
      pixel(40,44,'#d97e84',4,1);
    } else {
      fill('#543844', [[32,30],[34,27],[37,26],[40,28],[39,29],[35,28],[34,30]]);
      fill('#543844', [[43,28],[45,25],[48,24],[51,26],[50,27],[47,26],[45,27]]);
      pixel(35,31,'#684957',4);
      pixel(36,32,'#262c44',2);
      pixel(44,30,'#684957',6);
      pixel(45,31,'#e9d1bb',4);
      pixel(46,31,'#34354b',2);
      pixel(46,32,'#9d6c69',3);
      fill('#863b52', [[36,42],[39,40],[42,40],[46,38],[47,39],[45,41],[41,43],[38,43]]);
      pixel(40,42,'#df8b8b',3);
    }
    fill('#be8276', [[53,33],[55,32],[57,34],[56,38],[53,39],[52,37]]);
    pixel(54,36,pearl,2,2);
    pixel(53,38,'#f9e0bf',3,2);
    ctx.restore();
  }

  function arm(x, y, angle, side, bag, open) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(side, 1);
    fill(ink, [[-1, -3], [6, -1], [8, 4], [9, 14], [6, 22], [1, 23], [-2, 20], [-2, 10], [-4, 2]]);
    fill(royal, [[-1, -2], [5, 0], [7, 5], [7, 12], [5, 18], [0, 18], [-1, 9], [-3, 3]]);
    fill(highlight, [[-1, 0], [3, 0], [5, 5], [5, 9], [2, 13], [1, 7], [-2, 2]]);
    fill(navy, [[5, 9], [7, 10], [7, 15], [5, 19], [2, 18]]);
    fill(pearl, [[0, 17], [6, 17], [6, 19], [0, 19]]);
    if (open) {
      fill(ink, [[-2,18],[6,18],[8,23],[10,26],[9,28],[6,27],[6,31],[3,32],[1,29],[-2,30],[-4,28],[-3,24],[-5,22],[-4,20]]);
      fill(skin, [[0,18],[5,19],[6,23],[8,26],[7,27],[5,24],[5,29],[3,30],[2,25],[1,28],[-1,29],[-2,27],[-1,23],[-3,22],[-3,21]]);
      pixel(1,22,light,3,2);
    } else {
      fill(skin, [[0,19],[5,19],[6,22],[3,24],[1,23]]);
      pixel(2,20,light,2,2);
    }
    if (bag) {
      fill(ink, [[-1, 24], [0, 22], [7, 22], [10, 28], [14, 29], [15, 40], [12, 44],
        [-5, 44], [-8, 41], [-7, 29], [-2, 27]]);
      fill("#745a66", [[1, 24], [6, 24], [7, 29], [5, 29], [5, 26], [2, 26], [1, 29], [-1, 29]]);
      fill("#403442", [[-5, 29], [11, 29], [13, 31], [13, 39], [11, 42], [-5, 42], [-6, 40]]);
      fill("#69515a", [[-5, 30], [10, 30], [10, 34], [7, 36], [-4, 35]]);
      pixel(3, 34, "#d6ae69", 4, 2);
    }
    ctx.restore();
  }

  let lastFrame = "";
  function update(t, pose = "idle", hit = 0) {
    const frame = Math.round(t * 15);
    const key = frame + pose + Math.round(hit * 40);
    if (key === lastFrame) return;
    lastFrame = key;
    const idle = Math.sin(frame * 0.18);
    const scramble = Math.sin(frame * 1.06);
    const braced = pose === "brace";
    const struck = pose === "hit";
    const recovering = pose === "recover";
    const lin = struck ? hit : 0;
    const tilt = braced ? -0.13 : struck ? .43 * lin : recovering ? .1 * idle : .025 * idle;
    const shift = Math.round(lin * (4 + scramble * 1.5));
    figure.position.set(lin * .44, 2.19 + lin * .39, 0);
    figure.rotation.z = -lin * .14;
    material.color.setRGB(1, 1 - lin * 0.13, 1 - lin * 0.05);
    ctx.clearRect(0, 0, 144, 144);
    ctx.save();
    ctx.translate(19, 9);
    ctx.scale(1.25, 1.25);
    ctx.translate(shift, braced ? 2 : Math.round(idle * 0.55));
    ctx.translate(41, 92);
    ctx.scale(.98, 1.04);
    ctx.translate(-41, -92);
    // Shoes, legs and tailored pencil skirt.
    fill(ink, [[26, 70], [56, 70], [58, 82], [53, 86], [53, 97], [57, 101], [56, 104], [44, 104],
      [41, 99], [39, 88], [37, 99], [35, 104], [22, 104], [22, 101], [28, 97], [29, 85], [25, 81]]);
    fill(skin, [[32, 81], [39, 82], [36, 97], [33, 100], [29, 99], [31, 93]]);
    fill(blush, [[44, 82], [51, 81], [51, 96], [53, 100], [47, 101], [45, 97]]);
    fill(royal, [[27, 70], [54, 70], [55, 82], [49, 86], [33, 86], [27, 82]]);
    fill(navy, [[45, 71], [54, 72], [55, 82], [49, 86], [41, 86], [45, 82]]);
    pixel(29, 102, "#55547f", 6);
    pixel(49, 102, "#55547f", 5);
    ctx.save();
    ctx.translate(41, 71);
    ctx.rotate(tilt);
    ctx.translate(-41, -71);


    fill(ink, [[31, 44], [37, 43], [49, 43], [55, 45], [61, 50], [59, 57], [56, 62],
      [58, 70], [57, 76], [53, 78], [29, 76], [25, 72], [28, 60], [21, 55], [23, 50]]);
    fill(royal, [[30, 46], [37, 44], [48, 44], [56, 47], [59, 51], [55, 59], [54, 65],
      [56, 73], [51, 75], [30, 74], [27, 71], [30, 63], [29, 57], [23, 53], [26, 49]]);
    fill(navy, [[45, 49], [54, 47], [57, 51], [54, 61], [53, 67], [55, 73], [48, 75], [42, 73], [44, 62]]);
    fill(highlight, [[26, 51], [30, 47], [34, 47], [32, 54], [39, 61], [43, 65],
      [40, 67], [34, 62], [31, 58], [28, 56]]);
    fill(skin, [[36, 41], [48, 42], [49, 48], [44, 54], [39, 50], [35, 46]]);
    fill("#171a38", [[36,47],[39,52],[44,54],[48,51],[49,46],[53,56],[47,63],[38,62],[34,53]]);
    fill(highlight, [[34, 45], [38, 50], [40, 55], [43, 61], [37, 56], [33, 53]]);
    fill("#4d549d", [[50, 45], [51, 51], [48, 57], [44, 63], [46, 55]]);
    for (const [x, y] of [[35,46],[36,48],[37,50],[39,51],[41,52],[43,52],[45,51],[47,50],[48,48],[49,46]]) {
      pixel(x, y, pearl, 2, 2);
      pixel(x, y+1, '#d4b8b1', 1, 1);
    }
    pixel(42, 64, "#dccba9", 2, 2);
    pixel(42, 70, "#dccba9", 2, 2);
    for (const [x,y] of [[52,53],[50,54],[54,54],[51,55],[53,55],[49,56],[50,57],[52,56],[54,56],[55,57],[52,58],[54,59]]) {
      pixel(x,y,pearl,1,1);
    }
    arm(26, 50, braced ? -.82 : lin * 2.18 + .31 + idle * .045, 1, lin < .23, lin >= .23);
    head(lin > 0.2, braced);
    arm(56, 50, braced ? 1.02 : -lin * 2.18 - .25 - idle * .05, -1, false, lin >= .23);
    ctx.restore();
    ctx.restore();
    portrait.map.needsUpdate = true;
  }

  update(0);
  return { root, update };
}


