import {Transport} from './audio.js';
import {setupGippy} from './gippy.js?v=2';
import {setupCinema} from './cinema.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const audio = new Transport();
const gippy = setupGippy($('gippy'), $('gippy-line'), audio, reduced);
const drawCinema = setupCinema($('visual'), audio, reduced);
const clock = seconds => Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
const fold = value => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
let catalog;
let selected;
let genre = '';
let favoritesOnly = false;
let loadRevision = 0;
let ready = false;
let lastPosition = -1;
let lastPlaying;
const favoriteKey = 'gtm.favorites.v1';
const volumeKey = 'gtm.volume.v1';

function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Keep the current session usable when storage is disabled. */ }
}

const saved = read(favoriteKey, []);
const favorites = new Set(Array.isArray(saved) ? saved : []);
const volume = Number(read(volumeKey, .8));
audio.setVolume(Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : .8);
$('volume').value = audio.volume;

function node(tag, name, value) {
  const element = document.createElement(tag);
  if (name) element.className = name;
  if (value) element.textContent = value;
  return element;
}

function button(label, type, action) {
  const element = node('button', type, label);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

async function json(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('El archivo no está disponible (' + response.status + ').');
  return response.json();
}

function renderGenres() {
  const options = [{id:'', label:'Todos'}, ...catalog.genres.map(id => ({id,label:id}))];
  $('genres').replaceChildren(...options.map(({id,label}) => {
    const chip = button(label, 'genre', () => {
      genre = id;
      for (const option of $('genres').children) option.setAttribute('aria-pressed', String(option.dataset.genre === genre));
      gippy.react('BROWSING');
      renderTracks();
    });
    chip.dataset.genre = id;
    chip.setAttribute('aria-pressed', String(id === genre));
    return chip;
  }));
}

function renderTracks() {
  const words = fold($('search').value.trim()).split(/\s+/).filter(Boolean);
  const matches = catalog.tracks.filter(track => {
    const haystack = fold([track.title, track.subtitle, track.composer, ...track.tags, ...track.genres].join(' '));
    return (!genre || track.genres.includes(genre)) && (!favoritesOnly || favorites.has(track.id))
      && words.every(word => haystack.includes(word));
  });
  $('results').textContent = matches.length === 1 ? '1 composición' : matches.length + ' composiciones';
  $('tracks').replaceChildren(...matches.map(trackCard));
  if (!matches.length) $('tracks').append(node('p', 'subtitle', 'No hay composiciones que coincidan con esta búsqueda.'));
  transportLabels();
}

function trackCard(track) {
  const card = node('article', 'track');
  const art = node('img','cover');
  art.src = track.cover;
  art.alt = '';
  art.width = 156;
  art.height = 128;
  const copy = node('div');
  const tags = node('div','track-tags');
  tags.append(...track.genres.map(entry => node('span','tag',entry)));
  const meta = node('p','meta');
  for (const value of [clock(track.duration), track.bpm + ' BPM', track.channels + ' canales']) {
    meta.append(node('span','',value));
  }
  copy.append(node('h3','',track.title),node('p','subtitle',track.subtitle),tags,meta);
  const actions = node('div','actions');
  const play = button('Escuchar', 'button gold small', () => playTrack(track));
  play.dataset.trackPlay = track.id;
  const favorite = button('', 'button small heart', () => {
    if (favorites.has(track.id)) favorites.delete(track.id);
    else { favorites.add(track.id); gippy.react('FAVORITED'); }
    save(favoriteKey, [...favorites]);
    updateHeart();
    if (favoritesOnly) {
      renderTracks();
      $('only-favorites').focus();
    }
  });
  function updateHeart() {
    const active = favorites.has(track.id);
    favorite.textContent = active ? '♥' : '♡';
    favorite.setAttribute('aria-pressed', String(active));
    favorite.setAttribute('aria-label', (active ? 'Quitar de favoritos: ' : 'Agregar a favoritos: ') + track.title);
  }
  updateHeart();
  actions.append(play, button('Ver ficha', 'button small', () => showDetails(track)), favorite);
  card.append(art,copy,actions);
  return card;
}

function showDetails(track) {
  $('detail-title').textContent = track.title;
  const actions = node('div','detail-actions');
  for (const [name, href] of [['Descargar HTML',track.html],['Descargar MIDI',track.midi]]) {
    const link = node('a','button small',name);
    link.href = href;
    link.download = '';
    link.addEventListener('click', () => gippy.react('DOWNLOAD'));
    actions.append(link);
  }
  $('detail-body').replaceChildren(
    node('p','subtitle',track.subtitle + ' · ' + track.composer),
    node('p','',track.description),
    node('p','meta',[clock(track.duration),track.bpm + ' BPM',track.channels + ' canales',track.notes.toLocaleString('es-AR') + ' notas'].join(' · ')),
    node('p','tag',track.tags.join(' · ')),
    actions
  );
  gippy.react('BROWSING');
  $('details').showModal();
}

function mixer() {
  const lanes = audio.score.channels.map((name,index) => {
    const key = button(name, 'lane', () => {
      const muted = key.getAttribute('aria-pressed') === 'true';
      key.setAttribute('aria-pressed', String(!muted));
      audio.setMuted(index, muted);
      gippy.react('COMPOSING');
    });
    key.setAttribute('aria-pressed','true');
    key.setAttribute('aria-label','Canal ' + name);
    return key;
  });
  $('mixer').replaceChildren(...lanes);
}

function controls(enabled) {
  for (const id of ['play','stop','seek','open-cinema','cinema-play']) $(id).disabled = !enabled;
}

async function select(track) {
  const revision = ++loadRevision;
  audio.stop();
  ready = false;
  controls(false);
  selected = track;
  $('audio-status').textContent = '';
  $('now-title').textContent = track.title;
  $('now-subtitle').textContent = 'Cargando partitura…';
  $('deck-cover').src = track.cover;
  $('mixer').replaceChildren(node('p','','Cargando canales…'));
  try {
    const score = await json(track.score);
    if (revision !== loadRevision) return false;
    audio.load(track,score);
    $('seek').max = score.duration;
    $('now-subtitle').textContent = track.subtitle;
    mixer();
    ready = true;
    controls(true);
    return true;
  } catch (error) {
    if (revision === loadRevision) {
      selected = undefined;
      $('now-subtitle').textContent = 'Error al cargar la partitura';
      $('audio-status').textContent = error.message;
      $('mixer').replaceChildren(node('p','','No se pudieron cargar los canales.'));
    }
    return false;
  }
}

async function playTrack(track) {
  if (selected?.id !== track.id && !(await select(track))) return;
  if (ready) await toggle();
}

async function toggle() {
  if (!ready) return;
  if (audio.playing || audio.starting) audio.pause();
  else {
    try { await audio.play(); $('now-subtitle').textContent = selected.subtitle; }
    catch (error) {
      $('audio-status').textContent = error.message;
      $('now-subtitle').textContent = 'El navegador no pudo iniciar el audio';
    }
  }
}

$('play').addEventListener('click', toggle);
$('cinema-play').addEventListener('click', toggle);
$('stop').addEventListener('click', () => audio.stop());
$('seek').addEventListener('input', event => audio.seek(Number(event.target.value)));
$('volume').addEventListener('input', event => {
  audio.setVolume(Number(event.target.value));
  save(volumeKey, audio.volume);
});
$('open-cinema').addEventListener('click', () => {
  $('cinema').showModal();
  drawCinema();
});
$('search').addEventListener('input', () => {
  if (!catalog) return;
  gippy.react('BROWSING');
  renderTracks();
});
$('only-favorites').addEventListener('click', () => {
  if (!catalog) return;
  favoritesOnly = !favoritesOnly;
  $('only-favorites').setAttribute('aria-pressed',String(favoritesOnly));
  gippy.react('BROWSING');
  renderTracks();
});

function transportLabels() {
  $('play').textContent = audio.playing ? 'Ⅱ' : '▶';
  $('play').setAttribute('aria-label',audio.playing ? 'Pausar' : 'Reproducir');
  $('cinema-play').textContent = audio.playing ? 'Pausar' : 'Reproducir';
  for (const cardButton of document.querySelectorAll('[data-track-play]')) {
    cardButton.textContent = audio.playing && selected?.id === cardButton.dataset.trackPlay ? 'Pausar' : 'Escuchar';
  }
}

function frame(now) {
  const position = ready ? audio.position : 0;
  if (audio.playing !== lastPlaying) {
    transportLabels();
    lastPlaying = audio.playing;
  }
  if (Math.floor(position) !== Math.floor(lastPosition) || $('clock').dataset.duration !== String(ready ? audio.score.duration : 0)) {
    const time = clock(position);
    const duration = ready ? audio.score.duration : 0;
    $('clock').dataset.duration = duration;
    $('clock').textContent = time + ' / ' + clock(duration);
    $('cinema-time').textContent = time;
    $('seek').setAttribute('aria-valuetext',time + ' de ' + clock(duration));
  }
  if (position !== lastPosition) $('seek').value = position;
  lastPosition = position;
  gippy.draw(now);
  if ($('cinema').open) drawCinema();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
try {
  catalog = await json('./catalog.json');
  renderGenres();
  renderTracks();
  if (catalog.tracks.length) await select(catalog.tracks[0]);
} catch (error) {
  $('results').textContent = 'No se pudo abrir el catálogo. ' + error.message;
}
