const STATES = {
  IDLE: {lean:0, rise:.7, text:'La próxima melodía empieza en el atril.'},
  WELCOME: {lean:1.1, rise:1.6, text:'Pasá. Hay una pieza en el atril.'},
  BROWSING: {lean:1.2, rise:-1.3, text:'A ver… la tenía entre estas partituras.'},
  PLAYING: {lean:0, rise:1.1, text:'Escuchá cómo se contestan los canales.'},
  PAUSED: {lean:0, rise:0, text:'La dejamos justo en esa nota.'},
  COMPOSING: {lean:1.5, rise:-1.1, text:'Probá un canal por vez. Yo ajusto la mezcla.'},
  FINISHED: {lean:-1, rise:.8, text:'Listo. Dejemos que se apague el eco.'},
  FAVORITED: {lean:-1.5, rise:1.8, text:'Te la guardo entre tus favoritas.'},
  DOWNLOAD: {lean:1, rise:-.8, text:'Acá tenés tu copia.'},
  SLEEPING: {lean:-1.5, rise:-1.6, text:'Gippy está descansando.'}
};

export function setupGippy(canvas, line, transport, reducedMotion) {
  const image = new Image();
  image.src = new URL('../assets/gippy-portrait.webp', import.meta.url);
  const ctx = canvas.getContext('2d');
  let state = 'WELCOME';
  let episodeUntil = performance.now() + 2400;
  let lastActivity = performance.now();
  let stateSince = lastActivity;
  let lastDraw = -Infinity;
  let renderedState;
  let renderedStill;
  let lean = 0;
  let lift = 0;
  let base = 'IDLE';

  function setState(next, now) {
    if (next === state) return;
    state = next;
    stateSince = now;
    canvas.dataset.state = state;
    line.textContent = STATES[state].text;
  }

  function react(next, milliseconds = 1800) {
    lastActivity = performance.now();
    episodeUntil = lastActivity + milliseconds;
    setState(next, lastActivity);
  }

  function changeBase(next) {
    base = next;
    episodeUntil = 0;
    lastActivity = performance.now();
    setState(next, lastActivity);
  }

  transport.addEventListener('play', () => changeBase('PLAYING'));
  transport.addEventListener('pause', () => changeBase('PAUSED'));
  transport.addEventListener('stop', () => changeBase('IDLE'));
  transport.addEventListener('finished', () => { base = 'IDLE'; react('FINISHED', 2800); });
  function wake() {
    lastActivity = performance.now();
    if (state === 'SLEEPING') changeBase(base);
  }
  document.addEventListener('pointerdown', wake, {passive:true});
  document.addEventListener('keydown', wake);
  canvas.dataset.state = state;
  line.textContent = STATES[state].text;

  function draw(now) {
    if (now >= episodeUntil) {
      setState(!transport.playing && now - lastActivity >= 45_000 ? 'SLEEPING' : base, now);
    }
    if (!image.complete || !image.naturalWidth || now - lastDraw < 32) return;
    const still = reducedMotion.matches;
    if (still && renderedStill && renderedState === state) return;
    const {lean: posture, rise} = STATES[state];
    const breathPeriod = state === 'SLEEPING' ? 900 : state === 'IDLE' ? 550 : 310;
    const phase = state === 'PLAYING' ? transport.position * transport.score.bpm / 60 * Math.PI * 2
      : (now - stateSince) / breathPeriod;
    const sway = still ? 0 : posture + (state === 'PLAYING' ? Math.sin(phase) * .85 : 0);
    lean = still ? 0 : lean + (sway - lean) * .22;
    lift = still ? 0 : lift + (Math.sin(phase) * rise - lift) * .22;
    const height = 246 - lift * 2;
    const width = height * image.naturalWidth / image.naturalHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#17151b98';
    ctx.beginPath();
    ctx.ellipse(112, 266, 41, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(112, 264);
    ctx.rotate(lean * .009);
    ctx.drawImage(image, -width / 2, -height, width, height);
    ctx.restore();
    renderedState = state;
    renderedStill = still;
    lastDraw = now;
  }
  return {react, draw};
}
