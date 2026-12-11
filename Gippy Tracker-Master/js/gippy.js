const STATES = {
  IDLE: {frames:[0,1,0,2,0], text:'La próxima melodía empieza en el atril.'},
  WELCOME: {frames:[3,0,3], text:'Pasá. Hay una pieza en el atril.'},
  BROWSING: {frames:[4,11], text:'A ver… la tenía entre estas partituras.'},
  PLAYING: {frames:[5,1], text:'Escuchá cómo se contestan los canales.'},
  PAUSED: {frames:[6], text:'La dejamos justo en esa nota.'},
  COMPOSING: {frames:[7,11], text:'Probá un canal por vez. Yo ajusto la mezcla.'},
  FINISHED: {frames:[10,0], text:'Listo. Dejemos que se apague el eco.'},
  FAVORITED: {frames:[8,3], text:'Te la guardo entre tus favoritas.'},
  DOWNLOAD: {frames:[11,4], text:'Acá tenés tu copia.'},
  SLEEPING: {frames:[9], text:'Gippy está descansando.'}
};

export function setupGippy(canvas, line, transport, reducedMotion) {
  const image = new Image();
  image.src = new URL('../assets/gippy.png?v=2', import.meta.url);
  const ctx = canvas.getContext('2d');
  let state = 'WELCOME';
  let episodeUntil = performance.now() + 2400;
  let lastActivity = performance.now();
  let stateSince = lastActivity;
  let renderedFrame = -1;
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
    const {frames} = STATES[state];
    const step = state === 'PLAYING' ? Math.floor(transport.position * transport.score.bpm / 60 * 2)
      : Math.floor((now - stateSince) / (state === 'IDLE' ? 780 : 390));
    const frame = frames[reducedMotion.matches ? 0 : step % frames.length];
    if (frame !== renderedFrame && image.complete && image.naturalWidth) {
      ctx.clearRect(0, 0, 112, 144);
      ctx.drawImage(image, frame % 6 * 112, Math.floor(frame / 6) * 144, 112, 144, 0, 0, 112, 144);
      renderedFrame = frame;
    }
  }
  return {react, draw};
}
