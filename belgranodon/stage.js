export function makeStage(THREE, scene) {
  const tau = Math.PI * 2;
  let seed = 441211;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const colors = {
    night: new THREE.Color('#121e3c'),
    sky: new THREE.Color('#2e446e'),
    storm: new THREE.Color('#10112d')
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(145, 28, 15), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { t: { value: 0 }, energy: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec3 p;
      uniform float t, energy;
      float hash(vec2 v){return fract(sin(dot(v, vec2(23.1, 71.7)))*4178.21);}
      void main(){
        vec3 d=normalize(p);
        float altitude=max(0., d.y);
        float strip=smoothstep(.58,.92,.55+.27*sin(12.*d.x+8.*d.z+32.*d.y+.08*t)+.19*sin(9.*d.z-27.*d.y));
        vec3 c=mix(vec3(.235,.33,.50),vec3(.025,.035,.098),smoothstep(0.,.66,altitude));
        c+=strip*(.035+energy*.11)*vec3(.78,.71,1.);
        vec2 cell=floor(d.xz/(1.+d.y)*230.);
        c+=smoothstep(.996,1.,hash(cell)) * smoothstep(.09,.42,altitude)*.65;
        c+=vec3(.80,.68,.59)*max(0.,1.-length(d-normalize(vec3(-.36,.05,-1.)))*2.)*.23;
        gl_FragColor=vec4(floor(c*49.+.5)/49.,1.);
      }`
  }));
  scene.add(sky);

  const waterUniforms = {
    t: { value: 0 }, power: { value: 0 }, reveal: { value: 0 },
    center: { value: new THREE.Vector2() }
  };
  const river = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 32, 32), new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      varying vec3 p;
      uniform float t, power, reveal;
      uniform vec2 center;
      void main(){
        vec4 q=modelMatrix*vec4(position,1.);
        float d=length(q.xz-center);
        q.y+=.055*sin(q.x*.38+t*1.75)*sin(q.z*.58-t)+reveal*.16*sin(d*2.-t*4.)*exp(-.061*d);
        p=q.xyz;
        gl_Position=projectionMatrix*viewMatrix*q;
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float t, power, reveal;
      uniform vec2 center;
      float hash(vec2 v){return fract(sin(dot(v,vec2(123.1,19.17)))*4351.9);}
      void main(){
        vec2 grid=floor(p.xz*9.)/9.;
        float x=grid.x, z=grid.y, r=length(grid-center);
        float waves=.52+.22*sin(z*3.4+.6*sin(x*.31+t*.5)-t*2.1)+.15*sin(x*.7-z*1.46+t*1.9);
        float flow=smoothstep(.51,.87,waves)*(.34+.66*hash(floor(vec2(x*1.8,z*4.+t*.75))));
        float sky=mix(.44,.04, exp(-length(p-cameraPosition)*.044));
        float bands=max(0.,1.-abs(x-center.x+.75*sin(z*.78-t*2.))*.23)*flow;
        float swell=exp(-r*.105)*pow(max(0.,sin(r*3.-t*5.5)),8.)*reveal;
        vec3 c=vec3(.037,.074,.17)+vec3(.095,.145,.24)*sky+vec3(.16,.24,.43)*flow;
        c+=vec3(.27,.48,.88)*(bands*(.22+power*.9)+swell*.68);
        c+=vec3(.24,.19,.075)*pow(max(0.,sin(x*.22+.51*sin(z*.83-t))),12.)*flow;
        float fog=smoothstep(34.,100.,length(p-cameraPosition));
        c=mix(c,vec3(.21,.28,.42),fog*.91);
        gl_FragColor=vec4(floor(c*41.+hash(mod(gl_FragCoord.xy,4.)))/41.,1.);
      }`
  }));
  river.rotation.x = -Math.PI / 2;
  scene.add(river);

  const fog = new THREE.FogExp2('#6380af', .0205);
  scene.fog = fog;
  scene.add(new THREE.HemisphereLight('#e0ebff', '#5673af', 2.0));
  const key = new THREE.DirectionalLight('#fff0d2', 2.55);
  key.position.set(-11, 19, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#99b6ff', 2.5);
  rim.position.set(8, 6, -12);
  scene.add(rim);
  const chargeLight = new THREE.PointLight('#92bdff', 0, 26, 1.35);
  scene.add(chargeLight);

  const ruins = new THREE.Group();
  scene.add(ruins);
  const stone = [0x596580, 0x7c7890, 0x4d5979, 0x8a8390].map(color =>
    new THREE.MeshLambertMaterial({color, flatShading: true, dithering: true}));
  const accent = new THREE.MeshLambertMaterial({color: 0x9dbfe6});
  const gold = new THREE.MeshBasicMaterial({color: 0xe7c777});
  const block = new THREE.BoxGeometry();
  function buildBlock(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(block, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 27; i++) {
      const site = new THREE.Group();
      site.position.set((i - 13) * 4.9 + (rnd() - .5) * 3, -.12, -31 - row * 29 - rnd() * 9);
      site.rotation.y = (rnd() - .5) * .4;
      ruins.add(site);
      const height = 1.8 + rnd() ** 1.75 * (row ? 18 : 12);
      const width = 1.4 + rnd() * 2.7;
      buildBlock(site, stone[i % 4], 0, .38, .2, width + 1.5, .8, 4);
      buildBlock(site, stone[(i + 1) % 4], 0, height / 2, 0, width, height, 2.8);
      buildBlock(site, stone[i % 4], 0, height, 0, width + .32, .46, 3);
      for (const s of [-1, 1]) buildBlock(site, stone[(i + 2) % 4], s * width * .35, height * .49, 1.45, .21, height * .98, .27);
      if (i % 3 === 0) {
        buildBlock(site, accent, 0, height * .61, 1.46, width * .39, height * .64, .04);
        buildBlock(site, gold, 0, height * .6, 1.51, .19, .29, .06);
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    buildBlock(scene, stone[i % 4], (i - 3.5) * 1.07 + 8.2, .02 + rnd() * .07, 2, 1.06, .37, 5.4);
  }

  // Fine droplets and square sparks share one GPU buffer per effect.
  function particles(count, baseColor, size) {
    const geometry = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const material = new THREE.PointsMaterial({
      color: baseColor, size, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    });
    const obj = new THREE.Points(geometry, material);
    obj.frustumCulled = false;
    scene.add(obj);
    const initial = Array.from({length: count}, () => [rnd(), rnd(), rnd(), rnd()]);
    return {
      draw(opacity, position) {
        obj.visible = opacity > 0.005;
        if (!obj.visible) return;
        material.opacity = opacity;
        initial.forEach((params, index) => position(params, pos, index * 3));
        geometry.attributes.position.needsUpdate = true;
      }
    };
  }
  const mist = particles(178, 0x97c5ff, .25);
  const foam = particles(625, 0xbdedff, .14);
  const spark = particles(460, 0xa3c8ff, .16);
  const goldSpark = particles(157, 0xffcf84, .14);
  const debris = particles(300, 0xb0c3ff, .28);

  const sun = new THREE.Group();
  const innerSun = new THREE.Group();
  sun.add(innerSun);
  scene.add(sun);
  function additive(color, opacity = 1) {
    return new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending
    });
  }
  const sunGold = additive(0xffd994);
  const sunBlue = additive(0x8baeff, .6);
  const sunWhite = additive(0xf8eece);
  for (const [radius, thick, material, n] of [[.82,.034,sunWhite,48],[1.58,.035,sunGold,56],[2.05,.022,sunBlue,48],[2.56,.024,sunBlue,48]]) {
    innerSun.add(new THREE.Mesh(new THREE.RingGeometry(radius - thick, radius + thick, n), material));
  }
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * tau;
    const length = [0.40,0.64,0.30,0.53][i % 4];
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(.025 + (i % 4 === 1 ? .042 : 0), length), sunGold);
    ray.position.set(Math.sin(a) * (0.87 + length / 2), Math.cos(a) * (0.87 + length / 2), .015);
    ray.rotation.z = -a;
    innerSun.add(ray);
  }
  for (let i = 0; i < 24; i++) {
    const angle = i * tau / 24;
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(i % 3 === 0 ? .11 : .042, .12), sunWhite);
    tick.position.set(Math.sin(angle) * 2.34, Math.cos(angle) * 2.34, .02);
    tick.rotation.z = -angle;
    sun.add(tick);
  }

  const ribbons = [];
  for (let i = 0; i < 6; i++) {
    const geometry = new THREE.PlaneGeometry(1, 1, 54, 1);
    const material = additive(i % 3 === 1 ? 0xcacaff : 0x639cfa, .55);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    ribbons.push(mesh);
  }

  const beam = new THREE.Group();
  const beamMaterial = [0xb9ccff, 0x69a1ff, 0x364fc8].map(color => additive(color));
  beamMaterial[0].blending = THREE.NormalBlending;
  const cylinder = new THREE.CylinderGeometry(1, .73, 1, 12, 1, true);
  beamMaterial.forEach((material, i) => {
    const shell = new THREE.Mesh(cylinder, material);
    shell.scale.setScalar([.16, .51, 1.15][i]);
    shell.scale.y = 1;
    beam.add(shell);
  });
  scene.add(beam);

  const shock = new THREE.Group();
  const shockMaterials = [additive(0xd7e6ff), additive(0x9a8dfa)];
  shockMaterials.forEach((mat, i) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(.94 - i * .12, 1 - i * .12, 20), mat);
    mesh.rotation.x = -Math.PI / 2;
    shock.add(mesh);
  });
  scene.add(shock);

  const up = new THREE.Vector3(0, 1, 0);
  const mid = new THREE.Vector3();
  const vector = new THREE.Vector3();
  function update(t, camera, start, target, charge, erupt, appearance, impact) {
    sky.material.uniforms.t.value = t;
    sky.material.uniforms.energy.value = charge;
    waterUniforms.t.value = t;
    waterUniforms.power.value = charge + impact;
    waterUniforms.reveal.value = erupt;
    waterUniforms.center.value.set(start.x, start.z);
    fog.color.copy(colors.night).lerp(colors.sky, appearance * .75).lerp(colors.storm, charge * .18);
    chargeLight.position.copy(start);
    chargeLight.intensity = charge * 81;
    mist.draw(.29 + erupt * .26, ([a,b,c,d], pos, i) => {
      pos[i] = (a -.5) * 103 + Math.sin(t*.44 + d*7.) * 2;
      pos[i+1] = .08 + b * 1.35;
      pos[i+2] = c * 49 - 39 + Math.cos(t*.25 + d*6.) * 1.7;
    });
    foam.draw(erupt * .84, ([a,b,c,d], pos, i) => {
      const age = (t * (.52 + d * .34) + b) % 1;
      const radius = 2.3 + c * 4.5 + age * (3 + d * 7);
      pos[i] = start.x + Math.cos(a * tau) * radius;
      pos[i+1] = .04 + Math.sin(age * Math.PI) * c * (1 + erupt * 4);
      pos[i+2] = start.z + Math.sin(a * tau) * radius;
    });
    function orbit([a,b,c,d], pos, i) {
      const angle = a * tau + t * (1 + d) * .85;
      const radius = .4 + (1 - charge * .67) * 5 * ((b + t * d * .38) % 1);
      pos[i] = start.x + Math.cos(angle) * radius;
      pos[i+1] = start.y + Math.sin(angle) * radius;
      pos[i+2] = start.z + (c - .5) * radius * 2.7;
    }
    spark.draw(charge * .9, orbit);
    goldSpark.draw(charge * .96, orbit);
    debris.draw(impact * .94, ([a,b,c,d], pos, i) => {
      const age = Math.min(1, Math.max(0, (t - 30) / 1.9));
      const distance = age * (4 + c * 12) + .15;
      pos[i] = target.x + Math.cos(a * tau) * distance;
      pos[i+1] = Math.max(.06, target.y + b * .5 + (d * 5 + .7) * age - 4 * age * age);
      pos[i+2] = target.z + Math.sin(a * tau) * distance;
    });
    sun.visible = charge > .07;
    sun.position.copy(start);
    sun.quaternion.copy(camera.quaternion);
    sun.scale.setScalar(.65 + charge * 1.56);
    innerSun.rotation.z = .19 * Math.sin(t * .67);
    sunGold.opacity = .9 * charge;
    sunBlue.opacity = .66 * charge;
    sunWhite.opacity = charge;

    const fire = t >= 26.4 && t < 31.2 ? Math.min(1, (t-26.4)*3, (31.2-t)*1.7) : 0;
    beam.visible = fire > 0;
    vector.subVectors(target, start);
    if (beam.visible) {
      const reach = Math.min(1, (t - 26.4) * 2.5);
      mid.copy(start).addScaledVector(vector, reach / 2);
      beam.position.copy(mid);
      beam.quaternion.setFromUnitVectors(up, vector.clone().normalize());
      beam.scale.set(fire * (1 + .23 * Math.sin(t*51)), vector.length() * reach, fire);
      beamMaterial.forEach((mat, i) => { mat.opacity = fire * (i === 0 ? .95 : .56); });
    }
    ribbons.forEach((mesh, i) => {
      mesh.visible = charge > .2;
      mesh.material.opacity = (.18 + fire * .26) * charge;
      if (!mesh.visible) return;
      const attr = mesh.geometry.attributes.position;
      for (let j = 0; j <= 54; j++) {
        const q = j / 54;
        const a = q * 7 + i * tau / 6 + t * .78;
        const radius = (1.3 + q * 14) * (.44 + charge * .62);
        const x = start.x + (q-.22) * 25 + Math.cos(a) * radius * .34;
        const y = start.y + Math.sin(a) * radius * .75;
        const z = start.z + Math.cos(a) * radius * .66;
        attr.setXYZ(j, x, y+.12 + .63*q, z);
        attr.setXYZ(j+55, x, y-.12 - .62*q, z);
      }
      attr.needsUpdate = true;
    });
    shock.visible = impact > .005;
    shock.position.set(target.x, .14, target.z);
    shock.scale.setScalar(.9 + Math.max(0,t-30) * 12);
    shockMaterials.forEach((mat,i) => { mat.opacity = impact * (1-i*.26); });
  }
  return { update, resume() { sky.material.needsUpdate = true; } };
}
