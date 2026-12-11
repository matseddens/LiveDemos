import {createSynth} from './aqua-synth.js';

const synthesizers = {aqua: createSynth};

export class Transport extends EventTarget {
  score = null;
  playing = false;
  offset = 0;
  volume = .8;
  synth = null;
  revision = 0;
  timer = null;
  origin = 0;

  get position() {
    if (!this.playing) return this.offset;
    return Math.max(0, Math.min(this.score.duration, this.synth.context.currentTime - this.origin));
  }

  load(track, score) {
    this.stop();
    this.score = score;
    this.makeSynth = synthesizers[track.synth];
    if (!this.makeSynth) throw new Error('Sintetizador del catálogo desconocido.');
    this.synth?.context.close().catch(() => {});
    this.synth = null;
    this.muted = new Set();
  }

  async play() {
    if (!this.score || this.playing || this.starting) return;
    const revision = ++this.revision;
    this.starting = true;
    try {
      this.synth ??= this.makeSynth();
      const {context} = this.synth;
      this.synth.volume(this.volume);
      for (const i of this.muted) this.synth.channel(i, 0);
      await context.resume();
      if (revision !== this.revision) return;
      if (this.offset >= this.score.duration) this.offset = 0;
      this.startAt(this.offset);
      this.dispatchEvent(new Event('play'));
    } catch (error) {
      if (revision === this.revision) throw error;
    } finally {
      if (revision === this.revision) this.starting = false;
    }
  }

  startAt(offset) {
    const {context, voice} = this.synth;
    this.origin = context.currentTime + .055 - offset;
    this.index = 0;
    const {notes} = this.score;
    while (this.index < notes.length && notes[this.index][0] < offset) {
      const note = notes[this.index++];
      const remaining = note[0] + note[1] - offset;
      if (remaining > 0) voice(note, this.origin + offset, remaining);
    }
    this.playing = true;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 28);
  }

  schedule() {
    const now = this.synth.context.currentTime;
    const {notes, duration} = this.score;
    while (this.index < notes.length && this.origin + notes[this.index][0] <= now + .15) {
      const note = notes[this.index++];
      const start = this.origin + note[0];
      const elapsed = Math.max(0, now - start);
      if (elapsed < note[1]) this.synth.voice(note, Math.max(now + .002, start), note[1] - elapsed);
    }
    if (now >= this.origin + duration) {
      this.cut(duration);
      this.dispatchEvent(new Event('finished'));
    }
  }

  cut(offset) {
    ++this.revision;
    this.starting = false;
    clearInterval(this.timer);
    this.synth?.cut();
    this.offset = offset;
    this.playing = false;
  }

  pause() {
    this.cut(this.position);
    this.dispatchEvent(new Event('pause'));
  }

  stop() {
    this.cut(0);
    this.dispatchEvent(new Event('stop'));
  }

  seek(seconds) {
    const wasPlaying = this.playing;
    const offset = Math.min(this.score.duration, Math.max(0, seconds));
    this.cut(offset);
    if (wasPlaying && offset < this.score.duration) this.startAt(offset);
    if (wasPlaying && offset === this.score.duration) this.dispatchEvent(new Event('finished'));
  }

  setVolume(value) {
    this.volume = value;
    this.synth?.volume(value);
  }

  setMuted(channel, muted) {
    if (muted) this.muted.add(channel);
    else this.muted.delete(channel);
    this.synth?.channel(channel, muted ? 0 : 1);
  }
}
