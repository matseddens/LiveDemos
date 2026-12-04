export const discharge = { start: 26.4, hit: 28.1, fade: 29.2 };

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
  const sky = new THREE.Mesh(new THREE.SphereGeometry(145, 36, 22), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { t: { value: 0 }, energy: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec3 p;
      uniform float t, energy;
      float hash(vec2 v){return fract(sin(dot(v, vec2(23.1, 71.7)))*4178.21);}
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(p);
        float altitude=max(0., d.y);
        float azimuth=atan(d.x,-d.z);
        vec2 q=vec2(azimuth*3.1-t*.024,altitude*14.-azimuth*.5);
        float cloud=noise(q)*.62+noise(q*2.1+3.7)*.25+noise(q*4.8-2.)*.13;
        float roll=smoothstep(.42,.7,cloud)*smoothstep(.0,.10,altitude);
        float silver=smoothstep(.55,.71,cloud)*(1.-smoothstep(.70,.79,cloud));
        vec3 c=mix(vec3(.28,.37,.53),vec3(.034,.042,.112),smoothstep(0.,.67,altitude));
        c=mix(c,vec3(.088,.12,.24),roll*.73);
        c+=silver*vec3(.11,.13,.20)*(1.14-altitude+energy);
        float band=exp(-abs(altitude-(.075+.033*sin(azimuth*9.+t*.14)))*24.);
        c+=band*vec3(.10,.08,.095)*(.65+cloud*.48);
        float arc=smoothstep(.60,.95,noise(q*.65+vec2(.3,-t*.025)))*sin(altitude*4.7);
        c+=energy*arc*vec3(.21,.16,.45);
        vec2 cell=floor(d.xz/(1.+d.y)*230.);
        c+=smoothstep(.995,1.,hash(cell)) * smoothstep(.09,.42,altitude)*(1.-roll)*.56;
        float horizon=max(0.,1.-length(d-normalize(vec3(-.36,.05,-1.)))*2.2);
        c+=vec3(.75,.56,.50)*horizon*.18;
        gl_FragColor=vec4(floor(c*49.+.5)/49.,1.);
      }`
  }));
  scene.add(sky);

  const waterUniforms = {
    t: { value: 0 }, power: { value: 0 }, reveal: { value: 0 },
    center: { value: new THREE.Vector2() },
    reflected: { value: null },
    reflectionMatrix: { value: new THREE.Matrix4() }
  };
  const river = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 32, 32), new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      varying vec3 p;
      varying vec4 reflectionCoord;
      uniform float t, power, reveal;
      uniform vec2 center;
      uniform mat4 reflectionMatrix;
      void main(){
        vec4 q=modelMatrix*vec4(position,1.);
        float d=length(q.xz-center);
        q.y+=.055*sin(q.x*.38+t*1.75)*sin(q.z*.58-t)+reveal*.16*sin(d*2.-t*4.)*exp(-.061*d);
        p=q.xyz;
        reflectionCoord=reflectionMatrix*vec4(q.x,0.,q.z,1.);
        gl_Position=projectionMatrix*viewMatrix*q;
      }`,
    fragmentShader: `
      varying vec3 p;
      varying vec4 reflectionCoord;
      uniform float t, power, reveal;
      uniform vec2 center;
      uniform sampler2D reflected;
      float hash(vec2 v){return fract(sin(dot(v,vec2(123.1,19.17)))*4351.9);}
      void main(){
        vec2 grid=floor(p.xz*9.)/9.;
        float x=grid.x, z=grid.y, r=length(grid-center);
        float waves=.51+.22*sin(z*2.8+1.2*sin(x*.34+t*.53)-t*1.9)+.15*sin(x*.65-z*1.31+t*1.28);
        float flow=smoothstep(.68,.89,waves)*(.27+.73*hash(floor(vec2(x*1.7,z*3.+t*.57))));
        float sky=mix(.44,.04, exp(-length(p-cameraPosition)*.044));
        float bands=max(0.,1.-abs(x-center.x+.75*sin(z*.78-t*2.))*.23)*flow;
        float swell=exp(-r*.105)*pow(max(0.,sin(r*3.-t*5.5)),8.)*reveal;
        vec2 uv=reflectionCoord.xy/reflectionCoord.w;
        uv+=vec2(cos(z*1.72 + sin(x*.78) + t*2.9)*(.010+power*.009),sin(x*3.8-z*2.2+t)*.005);
        vec3 mirror=pow(max(vec3(0.),texture2D(reflected,clamp(uv,0.002,.998)).rgb),vec3(.68));
        float fresnel=1.-abs(normalize(cameraPosition-p).y);
        vec3 c=vec3(.028,.055,.105)+vec3(.07,.108,.16)*sky+vec3(.18,.25,.39)*flow;
        c=mix(c,mirror*vec3(.64,.76,.97),.21+.49*fresnel);
        c+=vec3(.27,.48,.88)*(bands*(.22+power*.9)+swell*.68);
        c+=vec3(.24,.19,.075)*pow(max(0.,sin(x*.22+.51*sin(z*.83-t))),12.)*flow;
        float fog=smoothstep(34.,100.,length(p-cameraPosition));
        c=mix(c,vec3(.21,.28,.42),fog*.91);
        gl_FragColor=vec4(floor(c*41.+hash(mod(gl_FragCoord.xy,4.)))/41.,1.);
      }`
  }));
  river.rotation.x = -Math.PI / 2;
  scene.add(river);

  // Render the reflected scene at half the pixel buffer resolution.
  const reflected = new THREE.WebGLRenderTarget(213, 120, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
  const mirrorCamera = new THREE.PerspectiveCamera();
  const mirrorDirection = new THREE.Vector3();
  const mirrorLook = new THREE.Vector3();
  const reflectionBias = new THREE.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  const reflectionClip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -.015)];
  waterUniforms.reflected.value = reflected.texture;
  function reflect(renderer, camera) {
    mirrorCamera.position.copy(camera.position);
    mirrorCamera.position.y *= -1;
    camera.getWorldDirection(mirrorDirection);
    mirrorDirection.y *= -1;
    mirrorCamera.up.set(0, -1, 0);
    mirrorCamera.lookAt(mirrorLook.copy(mirrorCamera.position).add(mirrorDirection));
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    waterUniforms.reflectionMatrix.value.copy(reflectionBias)
      .multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    const target = renderer.getRenderTarget();
    const clipping = renderer.clippingPlanes;
    river.visible = false;
    try {
      renderer.clippingPlanes = reflectionClip;
      renderer.setRenderTarget(reflected);
      renderer.render(scene, mirrorCamera);
    } finally {
      renderer.setRenderTarget(target);
      renderer.clippingPlanes = clipping;
      river.visible = true;
    }
  }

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
      const height = 1.2 + rnd() ** 1.75 * (row ? 17 : 8);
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

  function quay(x, z, width, turn, tier) {
    const wall = new THREE.Group();
    wall.position.set(x, -.21, z);
    wall.rotation.y = turn;
    ruins.add(wall);
    const bands = [.55, .33, .23];
    for (let i = 0; i < bands.length; i++) {
      buildBlock(wall, stone[i], 0, bands.slice(0,i).reduce((a,b) => a+b,0) + bands[i]/2, 0,
        width - i * .35, bands[i], 4.6 - i * .36);
    }
    for (let i = 0; i < width; i += 1.8) {
      const xx = i - width / 2 + .72;
      const h = .7 + rnd() * .77 + tier * .29;
      buildBlock(wall, stone[Math.floor(rnd()*4)], xx, .95+h*.5, 1.2, 1.42, h, .72);
      if (rnd() > .37) buildBlock(wall, stone[3], xx, 1.02+h, 1.3, 1.58, .12, .91);
    }
    return wall;
  }

  function arcade(x,z,count,angle,scale) {
    const arcades = quay(x,z,count*3.2+2,angle,1);
    arcades.scale.setScalar(scale);
    const arch = new THREE.Shape();
    arch.moveTo(-1.63, 0);
    arch.lineTo(-.97, 0);
    arch.lineTo(-.97, 2.01);
    arch.lineTo(-.68, 2.67);
    arch.lineTo(0, 2.95);
    arch.lineTo(.68, 2.67);
    arch.lineTo(.97, 2.01);
    arch.lineTo(.97, 0);
    arch.lineTo(1.63, 0);
    arch.lineTo(1.63, 3.43);
    arch.lineTo(-1.63, 3.43);
    arch.closePath();
    const geometry = new THREE.ExtrudeGeometry(arch, {depth:.52,bevelEnabled:false});
    for (let i = 0; i < count; i++) {
      if (i === count - 2) continue;
      const xx = (i-(count-1)/2)*3.24;
      const archway = new THREE.Mesh(geometry, stone[(i+1)%4]);
      archway.position.set(xx,1.1,-.18);
      arcades.add(archway);
      buildBlock(arcades, stone[3], xx,4.57,.09,3.24,.16,1.09);
      buildBlock(arcades, stone[0], xx,4.73,.08,3.18,.17,.83);
      buildBlock(arcades, gold, xx,4.44,.36,.34,.22,.10);
    }
  }

  function tower(x,z,h,turn) {
    const pier = quay(x,z,7,turn,1);
    buildBlock(pier, stone[2], 0,1.46,0,5.66,.59,4.05);
    buildBlock(pier, stone[1], 0,1.94,0,4.66,.45,3.59);
    buildBlock(pier, stone[3], 0,2.3,0,3.92,.3,3.2);
    for (const side of [-1,1]) {
      const buttress = buildBlock(pier, stone[0], side*1.51,2.67+h*.32,.43,.69,h*.68,1.85);
      buttress.rotation.z = side*.078;
    }
    buildBlock(pier, stone[1], 0,2.35+h*.49,0,2.41,h*.98,2.34);
    buildBlock(pier, stone[2], 0,2.35+h*.54,1.18,1.03,h*.68,.05);
    buildBlock(pier, accent, 0,2.35+h*.68,1.21,.62,h*.36,.035);
    buildBlock(pier, stone[3], 0,2.48+h,0,2.79,.24,2.68);
    buildBlock(pier, stone[0], 0,2.75+h,0,1.94,.35,1.79);
    const halo = new THREE.Mesh(new THREE.RingGeometry(.29,.35,16), gold);
    halo.position.set(0,2.35+h*.61,1.25);
    pier.add(halo);
  }

  arcade(-25,-24,7,.19,1.28);
  arcade(25,-28,6,-.21,1.43);
  arcade(1,-51,8,-.06,1.05);
  tower(-38,-34,11.2,.17);
  tower(-18,-29,7.1,.22);
  tower(19,-31,9.5,-.12);
  tower(37,-36,13.4,-.24);
  for (let i = 0; i < 25; i++) {
    const x = (rnd()-.5)*104;
    const z = -18-rnd()*33;
    const size = 1+rnd()*2.6;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), stone[i % stone.length]);
    rock.position.set(x,-.17,z);
    rock.scale.set(1+2*rnd(),.36+rnd()*.28,1+rnd()*.55);
    rock.rotation.y = rnd()*tau;
    ruins.add(rock);
  }
  const lamp = new THREE.MeshBasicMaterial({color:0xf5c79a});
  for (const [x,z] of [[-38,-24],[-31,-22],[-23,-20],[-16,-20],[14,-18],[22,-19],[31,-22],[39,-23]]) {
    buildBlock(ruins, stone[2], x,.41,z,.63,.82,.62);
    buildBlock(ruins, lamp, x,.83,z,.27,.29,.28);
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

  // Each shell sends a crown of colored trails outward on ballistic paths.
  const shells = [
    [0,0,0,0,8.2,0xa6d6ff], [.09,-1.2,.9,-.5,6.1,0xb693ff],
    [.19,1.5,.4,-1.1,5.9,0xffdd9d], [.34,-4.4,3.5,-4.2,5.2,0xa6d6ff],
    [.51,3.1,3.5,-4.8,6.8,0xbf9dff], [.70,-6.3,5.0,-3.5,5.4,0xffce90],
    [.92,.7,6.3,-6.1,5.0,0x9ddcff], [1.12,4.2,2.9,-4.9,6.6,0xffce90],
    [1.34,-2.7,4.1,-6.2,5.7,0xa98dff], [1.50,1.8,5.8,-7.2,4.2,0xfff1c7]
  ].map(([delay,x,y,z,speed,tint], index) => {
    const count = index < 3 ? 72 : 43;
    const position = new Float32Array(count * 6);
    const colors = new Float32Array(count * 6);
    const tips = new Float32Array(count * 3);
    const trailGeometry = new THREE.BufferGeometry();
    trailGeometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
    trailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
    const tipGeometry = new THREE.BufferGeometry();
    tipGeometry.setAttribute('position', new THREE.BufferAttribute(tips, 3).setUsage(THREE.DynamicDrawUsage));
    const trails = new THREE.LineSegments(trailGeometry, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    const heads = new THREE.Points(tipGeometry, new THREE.PointsMaterial({
      color: tint, size: .105, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    trails.frustumCulled = heads.frustumCulled = false;
    scene.add(trails, heads);
    const color = new THREE.Color(tint);
    const rays = Array.from({length: count}, (_, i) => {
      const angle = i / count * tau + (rnd() - .5) * .16;
      const distance = speed * (.49 + rnd() * .51);
      return [Math.cos(angle)*distance, Math.sin(angle)*distance, (rnd()-.5)*distance*.95, .45+rnd()*.47];
    });
    return { delay,x,y,z,trails,heads,position,colors,tips,color,rays };
  });
  const blast = new THREE.PointLight('#b8caff', 0, 23, 1.45);
  scene.add(blast);
  const skySeal = sun.clone(true);
  scene.add(skySeal);

  function fireworks(t, target) {
    const sinceHit = t - discharge.hit;
    blast.position.copy(target);
    blast.intensity = sinceHit >= 0 ? 139 * Math.exp(-sinceHit * 3.5) : 0;
    for (const shell of shells) {
      const age = sinceHit - shell.delay;
      shell.trails.visible = shell.heads.visible = age >= 0 && age < 1.23;
      if (!shell.heads.visible) continue;
      const fade = Math.max(0, 1 - age / 1.23);
      shell.heads.material.opacity = fade * .86;
      const flight = 1.14 * (1 - Math.exp(-age * 2.6));
      const tail = Math.max(0, flight - (.22 + .27 * fade));
      const ox = target.x + shell.x, oy = target.y + shell.y, oz = target.z + shell.z;
      shell.rays.forEach(([vx,vy,vz,brightness], i) => {
        const tx = ox + vx * flight, ty = Math.max(.04,oy + vy * flight - age * age * 2.2), tz = oz + vz * flight;
        shell.tips.set([tx,ty,tz], i*3);
        shell.position.set([ox+vx*tail,Math.max(.04,oy+vy*tail-age*age*1.5),oz+vz*tail,tx,ty,tz], i*6);
        const alpha = fade * brightness;
        const {r,g,b} = shell.color;
        shell.colors.set([r*alpha*.03,g*alpha*.04,b*alpha*.11,r*alpha,g*alpha,b*alpha], i*6);
      });
      shell.trails.geometry.attributes.position.needsUpdate = true;
      shell.trails.geometry.attributes.color.needsUpdate = true;
      shell.heads.geometry.attributes.position.needsUpdate = true;
    }
  }

  const up = new THREE.Vector3(0, 1, 0);
  const mid = new THREE.Vector3();
  const vector = new THREE.Vector3();
  function update(t, camera, start, target, charge, erupt, appearance, impact) {
    fireworks(t, target);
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
      const age = Math.min(1, Math.max(0, (t - discharge.hit) / 1.9));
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
    skySeal.visible = charge > .42;
    if (skySeal.visible) {
      skySeal.position.set(start.x + 5.1, start.y + 8.2, start.z - 9);
      skySeal.quaternion.copy(camera.quaternion);
      skySeal.rotateZ(t * .15);
      skySeal.scale.setScalar(1.58 + charge * .88);
    }

    const fire = t >= discharge.start && t < discharge.fade ? Math.min(1, (t-discharge.start)*4, (discharge.fade-t)*2.7) : 0;
    beam.visible = fire > 0;
    vector.subVectors(target, start);
    if (beam.visible) {
      const progress = Math.min(1, (t - discharge.start) / (discharge.hit - discharge.start));
      const reach = progress * (.66 + .34 * progress);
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
    shock.scale.setScalar(.9 + Math.max(0,t-discharge.hit) * 12);
    shockMaterials.forEach((mat,i) => { mat.opacity = impact * (1-i*.26); });
  }
  return { update, reflect, resume() { sky.material.needsUpdate = true; } };
}

