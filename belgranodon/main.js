import { createAudio } from './audio.js?v=4';
import { buildGuardian, buildBoss } from './models.js?v=5';
import { Combat, statuses } from './combat.js';
import { discharge, makeStage } from './stage.js?v=4';

const byId = (id) => document.getElementById(id);
const ui = Object.fromEntries([
  'stage','view','bossHp','hpBar','boostMeter','boostValue','boostSignal','boostBar','statuses','damage',
  'shot','pulse','gate','gateText','start','boost','attack','magic','replay','mute','full','combat','vitals'
].map(id => [id, byId(id)]));


try {
  const THREE = await import('./vendor/three.module.min.js');
  run(THREE);
} catch (error) {
  ui.gateText.textContent = 'No se pudo abrir la escena';
  ui.start.textContent = 'Reintentar';
  ui.start.disabled = false;
  ui.start.addEventListener('click', () => location.reload(), {once: true});
  ui.combat.textContent = 'Revisá que el navegador tenga WebGL habilitado.';
  console.error(error);
}

function run(THREE) {
  const W = 426;
  const H = 240;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(43, W / H, .14, 290);
  const renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x121e3c);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .95;
  ui.view.append(renderer.domElement);

  const scenery = makeStage(THREE, scene);
  const guardian = buildGuardian(THREE);
  const boss = buildBoss(THREE);
  scene.add(guardian.root, boss.root);
  const audio = createAudio();
  const locationG = new THREE.Vector3(-7, 0, -.8);
  const locationB = new THREE.Vector3(8.3,.2,2.1);
  const source = new THREE.Vector3();
  const target = new THREE.Vector3();
  const look = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Quantize projected model vertices to a subpixel grid while the river stays fluid.
  const quantized = new Set();
  guardian.root.traverse(node => {
    if (!node.isMesh) return;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (quantized.has(mat)) continue;
      quantized.add(mat);
      const compile = mat.onBeforeCompile.bind(mat);
      mat.onBeforeCompile = (shader, webgl) => {
        compile(shader, webgl);
        shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          vec2 psGrid = vec2(532.5, 300.0);
          vec2 psPos = gl_Position.xy / gl_Position.w;
          gl_Position.xy = (floor(psPos * psGrid + 0.5) / psGrid) * gl_Position.w;
        `);
      };
      mat.customProgramCacheKey = () => 'belgranodon-subpixel-grid';
    }
  });

  const shots = [
    {t:0, end:4, a:[5.2,3.15,8.3], b:[6.6,3.15,5.68], c:[8.1,2.27,2.04], d:[8.18,2.74,2.04]},
    {t:4, end:7, a:[2.9,1.38,10.1], b:[-2,1.03,7.9], c:[-1,.60,-1], d:[-7,.54,-.5]},
    {t:7, end:14, a:[-16,.9,13], b:[-12,4.3,17], c:[-6,.8,-.8], d:[-6,6.1,-.8]},
    {t:14, end:20, a:[-19,5.5,17], b:[3,7.3,19], c:[-7,6.8,0], d:[-7,6.5,.1]},
    {t:20, end:discharge.start, a:[-.7,5.8,7.2], b:[-1.3,6.1,4.7], c:[-6,5.8,1.65], d:[-6,5.45,1.95]},
    {t:discharge.start, end:discharge.hit, a:[1.4,4.8,24.5], b:[3.5,4.9,21], c:[.3,4.25,.8], d:[.8,4.05,1.45]},
    {t:discharge.hit, end:29.0, a:[5.5,2.8,8.3], b:[6.0,3.0,8.7], c:[8.8,2.23,2], d:[8.55,2.16,1.95]},
    {t:29.0, end:34, a:[1.2,4.85,22.5], b:[4.7,4.2,20.4], c:[.8,4.35,.6], d:[2.4,3.5,.7]},
    {t:34, end:40, a:[4.2,3.5,10.8], b:[4.4,3.45,10.6], c:[8.4,2.08,2], d:[7.9,2.2,2.0]}
  ];

  const events = [
    [4,'summon','Juramento a la Bandera','La invocación absorbe el daño dirigido al invocador.'],
    [7,'emerge','El Paraná se agita','El guardián emerge de las ruinas sumergidas.'],
    [10.2,'counter',null,'The Iron Lady golpea el escudo. El invocador queda expuesto.'],
    [14,'reveal','Belgranodon','Pulsá Boost cuando el medidor indique «BOOST».'],
    [18.4,'counter',null,'Belgranodon absorbe el segundo golpe.'],
    [20,'charge','Sol de Mayo','La energía sagrada se concentra en el Sol de Mayo.'],
    [discharge.start,'fire','Aurora Celestial','Belgranodon descarga la energía acumulada.'],
    [discharge.hit,'impact',null],
    [34.05,'status',null,'Slow reduce la frecuencia de las acciones de la jefa.'],
    [34.65,'status',null,'DEF Down reduce su defensa física.'],
    [35.25,'status',null,'Spirit Down reduce su resistencia mágica.'],
    [35.85,'status',null,'Inflación encarece cada intento de habilidad de la jefa.'],
    [40,null,null,'El combate continúa. Usá Golpe o Hechizo.']
  ];
  let combat = new Combat();
  let mode = 'ready';
  let sequence = 0;
  let age = 0;
  let eventIndex = 0;
  let last = performance.now();
  let feedback = 0;
  let feedbackKind = '';
  let floatDamage = 0;
  let muted = false;
  let showShot = '';
  let shotEnd = 0;
  let runningId = 0;

  ui.statuses.replaceChildren(...statuses.map(status => {
    const li = document.createElement('li');
    li.textContent = status.name;
    li.style.setProperty('--accent', status.color);
    li.hidden = true;
    return li;
  }));
  ui.start.textContent = 'Invocar';
  ui.start.disabled = false;
  ui.full.hidden = !document.fullscreenEnabled;

  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => { n = clamp(n); return n*n*(3-2*n); };
  const lerp = (a,b,t) => a+(b-a)*t;
  const fmt = (n) => n.toLocaleString('es-AR');
  const title = (value, duration = 2.5) => { showShot = value; shotEnd = age + duration; };
  const message = (value) => { ui.combat.textContent = value; };

  function setCamera(t) {
    const shot = shots.find(s => t < s.end) ?? shots.at(-1);
    const mix = ease((t-shot.t)/(shot.end-shot.t));
    camera.position.set(...shot.a.map((n,i) => lerp(n,shot.b[i],mix)));
    look.set(...shot.c.map((n,i) => lerp(n,shot.d[i],mix)));
    camera.lookAt(look);
    if (!reduceMotion.matches && mode === 'cinematic') {
      const amplitude = t >= discharge.hit ? .068 * Math.exp(-(t-discharge.hit)*2.8) :
        (t > 7 && t < 14 ? .028 * Math.sin((t-7)*Math.PI/7) : 0);
      camera.position.x += Math.sin(t * 63) * amplitude;
      camera.position.y += Math.cos(t * 59) * amplitude;
    }
    camera.updateMatrixWorld();
  }

  function begin() {
    combat = new Combat();
    mode = 'cinematic';
    sequence = 0;
    age = 0;
    eventIndex = 0;
    feedback = 0;
    floatDamage = 0;
    ui.gate.hidden = true;
    ui.replay.disabled = false;
    ui.replay.focus({ preventScroll: true });
    audio.reset();
    const id = ++runningId;
    audio.unlock().then(() => { if (id === runningId) audio.cue('begin'); }).catch(() => {});
    title('The Iron Lady', 3.1);
    message('The Iron Lady aguarda en el puerto.');
  }

  function handleEvent(event) {
    const [t,cue,caption,text] = event;
    if (cue) audio.cue(cue);
    if (caption) title(caption, cue === 'fire' ? discharge.hit - discharge.start : 2.45);
    if (text) message(text);
    if (cue === 'counter') {
      combat.counter();
      if (combat.cancelled) {
        mode = 'battle';
        audio.cue('cancel');
        title('Invocación cancelada');
        message('Belgranodon cayó. El combate continúa sin la invocación.');
      }
    }
    if (cue === 'impact') {
      combat.impact();
      feedbackKind = 'hit';
      feedback = 1.48;
      floatDamage = combat.damage;
      message('Aurora Celestial inflige ' + fmt(combat.damage) + ' PV de daño sagrado.');
    }
    if (cue === 'status') combat.active++;
    if (t === 40) mode = 'battle';
  }

  function tap() {
    if (mode !== 'cinematic') return;
    const cue = combat.tap(sequence);
    if (cue) {
      audio.cue(cue);
      if (cue === 'penalty') message('Pulsación bloqueada. El Boost vuelve a 75%.');
    }
  }

  function action(kind) {
    if (mode !== 'battle') return;
    const damage = combat.action(kind);
    if (!damage) return;
    feedback = .9;
    feedbackKind = 'hit';
    floatDamage = damage;
    audio.cue('action');
    message(combat.hp === 0 ? 'Victoria. The Iron Lady se retira.' :
      (kind === 'magic' ? 'Hechizo: ' : 'Golpe: ') + fmt(damage) + ' PV de daño.');
    if (combat.hp === 0) {
      mode = 'ended';
      title('Victoria', 30);
    }
  }

  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
    ui.mute.setAttribute('aria-pressed', String(muted));
    ui.mute.firstChild.nodeValue = muted ? 'Activar sonido ' : 'Silenciar ';
  }

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.fullscreenEnabled) document.querySelector('main').requestFullscreen().catch(() => {});
  }

  ui.start.addEventListener('click', begin);
  ui.replay.addEventListener('click', begin);
  ui.boost.addEventListener('click', tap);
  ui.attack.addEventListener('click', () => action('physical'));
  ui.magic.addEventListener('click', () => action('magic'));
  ui.mute.addEventListener('click', toggleMute);
  ui.full.addEventListener('click', toggleFull);
  window.addEventListener('keydown', event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const key = event.key.toLowerCase();
    if (key === ' ' && mode === 'cinematic') { event.preventDefault(); tap(); }
    if (key === 'r' && mode !== 'ready') begin();
    if (key === 'm') toggleMute();
    if (key === 'f') toggleFull();
    if (key === '1') action('physical');
    if (key === '2') action('magic');
  });

  function draw(t) {
    const film = mode === 'cinematic';
    setCamera(film ? t : mode === 'ready' ? 0 : 39.999);
    const rise = ease((t-7)/7);
    const withdrawal = ease((t-34)/4);
    guardian.root.position.copy(locationG);
    guardian.root.position.y = lerp(-15,0,rise) - withdrawal * 16;
    guardian.root.rotation.y = .38 + .16 * ease((t-19)/7);
    guardian.root.visible = film && t >= 7.4 && t < 38;
    const charge = film ? ease((t-19.6)/6.1) * (1-ease((t-discharge.hit)/1.45)) : 0;
    const impact = film && t >= discharge.hit ? Math.exp(-(t-discharge.hit)*1.67) : 0;
    const eruption = film ? Math.sin(Math.PI * clamp((t-6.8)/11.3)) * .94 : 0;
    guardian.update(age, rise, charge);
    guardian.root.updateMatrixWorld(true);
    guardian.core.getWorldPosition(source);
    if (!guardian.root.visible) source.copy(locationG);

    boss.root.position.copy(locationB);
    if (film) {
      boss.root.position.x += 1.23 * Math.sin(Math.PI * clamp((t-discharge.hit)/3.8));
      boss.root.position.y += .68 * Math.sin(Math.PI * clamp((t-discharge.hit)/1.7));
    }
    boss.root.rotation.y = Math.atan2(camera.position.x-boss.root.position.x, camera.position.z-boss.root.position.z);
    const pose = film && t >= 25 && t < discharge.hit ? 'brace' :
      feedback > .53 && feedbackKind === 'hit' ? 'hit' :
      film && t >= discharge.hit && t < 34 ? 'recover' : 'idle';
    boss.update(age, pose, Math.max(impact, feedbackKind === 'hit' ? feedback * .46 : 0));
    target.copy(boss.root.position);
    target.y += 1.84;
    scenery.update(film ? t : 0, camera, source, target, charge, eruption, rise, impact);

    const liveBoost = film && combat.isBoosting(t);
    const blocked = liveBoost && combat.isBlocked(t);
    ui.boostMeter.hidden = !(film && t >= 14 && t < discharge.hit);
    ui.boostMeter.classList.toggle('blocked', blocked);
    ui.boostSignal.textContent = blocked ? '× ESPERÁ' : 'BOOST';
    ui.boostValue.textContent = combat.boost + '%';
    ui.boostBar.style.width = (combat.boost / 2.5) + '%';
    ui.boost.disabled = !liveBoost;
    ui.bossHp.textContent = fmt(combat.hp);
    ui.hpBar.style.width = (combat.hp / 150) + '%';
    ui.statuses.hidden = combat.active === 0;
    Array.from(ui.statuses.children).forEach((li,i) => { li.hidden = i >= combat.active; });
    ui.damage.hidden = feedback <= 0 || feedbackKind !== 'hit';
    if (!ui.damage.hidden) {
      projected.copy(target);
      projected.y += 1.37 + .39 * (1.5 - feedback);
      projected.project(camera);
      ui.damage.textContent = fmt(floatDamage);
      ui.damage.style.left = (lerp(29, 81, clamp((projected.x + 1) / 2)) - (film && t < 29 ? 13 : 0)) + '%';
      ui.damage.style.top = Math.max(15,(1 - projected.y) * 50) + '%';
      ui.damage.style.opacity = Math.min(1, feedback * 2.5);
    }
    ui.shot.hidden = shotEnd <= age || !showShot;
    ui.shot.textContent = showShot;
    ui.pulse.style.opacity = reduceMotion.matches ? 0 : .25 * impact + (film ? .12 * Math.max(0, 1 - Math.abs(t - discharge.start - .05) * 3) : 0);
    ui.attack.hidden = ui.magic.hidden = !['battle','ended'].includes(mode);
    ui.attack.disabled = ui.magic.disabled = mode !== 'battle' || combat.actionClock > 0;
    ui.vitals.textContent = 'Invocador ' + fmt(combat.player) + ' PV · Belgranodon ' + fmt(combat.guardian) +
      ' PV' + (combat.active >= 4 ? ' · Coste enemigo ' + (22+combat.inflation*12) : '');
    scenery.reflect(renderer, camera);
    renderer.render(scene, camera);
    const audioPhase = t < 4 ? 'battle' : t < 7 ? 'summon' : t < 14 ? 'emerge' :
      t < 20 ? 'reveal' : t < discharge.start ? 'charge' : t < discharge.hit ? 'fire' : t < 34 ? 'impact' : 'aftermath';
    audio.update(age, film ? audioPhase : mode === 'battle' ? 'duel' : 'idle', charge);
  }

  function frame(now) {
    const elapsed = Math.max(0, (now-last)/1000);
    const dt = Math.min(.2, elapsed);
    last = now;
    age += dt;
    feedback = Math.max(0, feedback-dt);
    if (mode === 'cinematic') {
      sequence = Math.min(40,sequence+dt);
      while (events[eventIndex] && events[eventIndex][0] <= sequence && mode === 'cinematic') {
        handleEvent(events[eventIndex++]);
      }
    } else if (mode === 'battle') {
      const turn = combat.tick(dt);
      if (turn) {
        if (turn.damage) audio.cue('counter');
        message(turn.damage ? 'The Iron Lady usa Decreto (' + turn.cost + ' de coste) e inflige ' + turn.damage + ' PV.' :
          'Decreto cuesta ' + turn.cost + '. The Iron Lady se queda sin recursos.');
        if (combat.player === 0) {
          mode = 'ended';
          title('Derrota', 30);
          message('El invocador cayó. Podés repetir el combate.');
        }
      }
    }
    draw(sequence);
    requestAnimationFrame(frame);
  }

  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    message('Se interrumpió el renderizado. El navegador intentará recuperar WebGL.');
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    scenery.resume();
    message('Se recuperó WebGL.');
  });
  requestAnimationFrame(frame);
}






