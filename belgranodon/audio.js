const midi = note => 440 * 2 ** ((note - 69) / 12)

const score = [
  [38, 45, 53, 57], [34, 41, 50, 57], [43, 50, 58, 62], [45, 52, 55, 61],
  [38, 45, 53, 62], [41, 48, 57, 64], [36, 43, 55, 62], [45, 52, 57, 61],
  [38, 45, 53, 65], [46, 53, 57, 65], [43, 50, 58, 69], [45, 52, 61, 67],
  [38, 45, 54, 69], [34, 46, 53, 65], [36, 48, 55, 64], [38, 45, 54, 62],
]
const themes = [
  [74,0,77,79,81,0,77,76,74,0,72,74,77,0,0,69],
  [70,0,74,77,81,0,77,74,72,0,74,0,70,0,0,72],
  [74,0,79,81,82,0,81,79,77,0,74,77,79,0,0,82],
  [81,0,79,77,76,0,73,76,81,0,85,0,84,81,79,76],
  [86,0,0,81,84,0,81,77,79,0,81,0,77,0,76,74],
  [81,0,84,0,86,0,84,81,84,0,88,0,86,0,81,77],
  [79,0,82,84,86,0,82,79,81,0,79,77,74,0,77,79],
  [81,0,0,76,79,0,77,76,73,0,76,0,81,0,85,0]
]
const rhythm = [0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 1, 0, 2, 0, 1, 3]
const subdivision = 0.1063829787 // Sixteenth notes at 141 BPM.

export function createAudio() {
  let context, master, bus, ambience, wind, current, chargeVoice, noiseBuffer
  let muted = false
  let lastStep = -1
  const active = new Set()

  function unlock() {
    if (!context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!AudioContext) return Promise.resolve()
      try {
        context = new AudioContext()
      } catch {
        return Promise.resolve()
      }
      const limiter = context.createDynamicsCompressor()
      limiter.threshold.value = -17
      limiter.knee.value = 16
      limiter.ratio.value = 8
      limiter.attack.value = 0.005
      limiter.release.value = 0.26
      master = context.createGain()
      master.gain.value = muted ? 0 : 0.64
      limiter.connect(master).connect(context.destination)
      ambience = limiter
      noiseBuffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      let seed = 52699
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        data[i] = seed / 2147483648 - 1
      }
    }
    return context.state === 'running' ? Promise.resolve() : context.resume().catch(() => {})
  }

  function setMuted(value) {
    muted = value
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.64, context.currentTime, 0.035)
  }

  function track(source) {
    active.add(source)
    source.onended = () => active.delete(source)
    return source
  }

  function filter(type, frequency, q = 0.72) {
    const node = context.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    return node
  }

  function gain(value) {
    const node = context.createGain()
    node.gain.value = value
    return node
  }

  function startBus() {
    if (bus) return
    bus = gain(1)
    bus.connect(ambience)
    const waterSample = track(context.createBufferSource())
    waterSample.buffer = noiseBuffer
    waterSample.loop = true
    wind = gain(0)
    current = gain(0)
    waterSample.connect(filter('bandpass', 660, 0.46)).connect(wind).connect(bus)
    waterSample.connect(filter('lowpass', 143)).connect(current).connect(bus)
    waterSample.start()
    const chargeOsc = track(context.createOscillator())
    chargeOsc.type = 'triangle'
    chargeOsc.frequency.value = 81
    const chargeGain = gain(0)
    chargeOsc.connect(filter('lowpass', 740)).connect(chargeGain).connect(bus)
    chargeOsc.start()
    chargeVoice = { oscillator: chargeOsc, gain: chargeGain }
  }

  function reset() {
    lastStep = -1
    if (!bus) return
    const oldBus = bus
    const now = context.currentTime
    oldBus.gain.setTargetAtTime(0, now, 0.021)
    for (const source of active) source.stop(now + 0.12)
    active.clear()
    bus = null
    setTimeout(() => oldBus.disconnect(), 150)
  }

  function envelope(now, level, attack, duration, destination = bus) {
    const node = gain(0.0001)
    node.gain.setValueAtTime(0.0001, now)
    node.gain.exponentialRampToValueAtTime(level, now + attack)
    node.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    node.connect(destination)
    return node
  }

  function tone(now, pitch, duration, level, wave = 'sine', endPitch = pitch, attack = 0.014, color = 0) {
    const source = track(context.createOscillator())
    source.type = wave
    source.frequency.setValueAtTime(pitch, now)
    source.frequency.exponentialRampToValueAtTime(endPitch, now + duration * 0.91)
    const voice = color ? source.connect(filter('lowpass', color)) : source
    voice.connect(envelope(now, level, attack, duration))
    source.start(now)
    source.stop(now + duration + 0.04)
  }

  function noise(now, frequency, duration, level, type = 'bandpass', attack = 0.025, endFrequency = frequency) {
    const source = track(context.createBufferSource())
    source.buffer = noiseBuffer
    source.loop = true
    const shaping = filter(type, frequency)
    shaping.frequency.setValueAtTime(frequency, now)
    shaping.frequency.exponentialRampToValueAtTime(endFrequency, now + duration * 0.85)
    source.connect(shaping).connect(envelope(now, level, attack, duration))
    source.start(now, 0.21)
    source.stop(now + duration + 0.04)
  }

  function bell(now, pitch, level = 0.082, duration = 1.6) {
    tone(now, pitch, duration, level)
    tone(now, pitch * 2.008, duration * 0.82, level * 0.38)
    tone(now, pitch * 3.51, duration * 0.47, level * 0.22)
    tone(now + 0.23, pitch, duration * 0.81, level * 0.19)
  }

  function choir(now, notes, level, duration) {
    for (let i = 0; i < notes.length; i++) {
      const pitch = midi(notes[i])
      const start = now + i * 0.05
      const voice = track(context.createOscillator())
      voice.type = 'sawtooth'
      voice.frequency.value = pitch
      voice.detune.value = i % 2 ? -4 : 5
      const mouth = envelope(start, level, 0.28, duration)
      voice.connect(filter('bandpass', 910 + i * 46, 2.8)).connect(gain(0.55)).connect(mouth)
      voice.connect(filter('bandpass', 380 + i * 54, 1.45)).connect(mouth)
      voice.start(start)
      voice.stop(start + duration + 0.04)
      tone(start + 0.033, pitch * 1.003, duration - 0.07, level * 0.55, 'triangle', pitch, 0.33, 700)
    }
  }

  function playBattleStep(now, step, phase) {
    const bar = Math.floor(step / 16) % score.length
    const beat = step % 16
    const chord = score[bar]
    const full = phase === 'charge' || phase === 'fire' || phase === 'duel' || phase === 'reveal'
    const weight = phase === 'impact' ? 0.44 : full ? 1 : .79
    const walking = chord[rhythm[beat]]
    const bass = midi(walking > 47 ? walking - 12 : walking)
    const head = themes[bar % themes.length][beat]
    const downbeat = beat === 0 || beat === 8

    tone(now, bass, .105 + (downbeat ? .035 : 0), (downbeat ? .11 : .07) * weight, 'sawtooth', bass, .008, 430)
    if (beat % 2 === 0) {
      const string = midi(chord[1 + (beat / 2) % 3] + 12)
      tone(now + .012, string, .174, .033 * weight, 'sawtooth', string, .026, 1620)
    }
    if (downbeat || beat === 6 || beat === 11 || (full && beat === 14)) {
      tone(now, 142, .19, .21 * weight, 'sine', 42, .005)
      noise(now, 870, .048, .051 * weight, 'lowpass', .004)
    }
    if (beat === 4 || beat === 12 || (full && beat === 15)) {
      noise(now, 1820, .16, .145 * weight, 'highpass', .006, 1150)
      tone(now, 167, .12, .091 * weight, 'triangle', 106, .005)
    }
    if (beat % 2 === 0 || full) {
      noise(now, beat % 4 === 2 ? 6320 : 8420, beat % 4 === 2 ? .084 : .045,
        (beat % 2 === 0 ? .053 : .028) * weight, 'highpass', .005)
    }

    if (head) {
      const pitch = midi(head + (bar >= 8 && bar < 12 && head < 81 ? 12 : 0))
      const next = themes[bar % themes.length][(beat + 1) % 16]
      const tail = next === 0 && beat !== 15 ? .215 : .112
      tone(now, pitch, tail, .07 * weight, 'sawtooth', pitch * .998, .012, full ? 2850 : 2160)
      tone(now + .009, pitch * .998, tail, .036 * weight, 'triangle', pitch, .022)
      if (beat % 4 === 0) tone(now + .024, pitch / 2, tail + .055, .029 * weight, 'square', pitch / 2, .02, 930)
    }

    if (beat === 0 || (full && beat === 10)) {
      const duration = beat === 0 ? .44 : .23
      for (const note of chord.slice(1)) {
        const pitch = midi(note)
        tone(now, pitch, duration, .045 * weight, 'sawtooth', pitch, .044, 1780)
        tone(now + .018, pitch * 1.003, duration, .017 * weight, 'triangle', pitch, .032)
      }
    }
    if (full && beat === 0 && bar % 2 === 0) choir(now, chord.slice(1), .044, 1.65)
    if (beat === 0 && bar % 4 === 0) noise(now, 7800, .73, .087 * weight, 'highpass', .012, 2800)
  }

  function cue(name) {
    if (!context || context.state !== 'running') return
    startBus()
    const now = context.currentTime + 0.01
    switch (name) {
      case 'begin':
        tone(now, 57, 0.68, 0.13, 'triangle', 37)
        break
      case 'summon':
        choir(now, [42, 50, 57, 64], 0.034, 2.9)
        bell(now + 0.16, midi(62), 0.12, 2.1)
        noise(now, 450, 1.6, 0.12, 'bandpass', 0.25, 1900)
        break
      case 'emerge':
        tone(now, 42, 3.5, 0.28, 'triangle', 32, 0.37, 125)
        noise(now, 118, 2.6, 0.60, 'lowpass', 0.43, 65)
        noise(now + 0.52, 1050, 2.8, 0.29, 'bandpass', 0.36, 412)
        break
      case 'reveal':
        choir(now, [50, 57, 62, 65, 69], 0.052, 3.8)
        bell(now, midi(62))
        bell(now + 0.36, midi(69), 0.073, 2.1)
        break
      case 'charge':
        tone(now, 73, 3.3, 0.115, 'triangle', 218, 0.42, 480)
        noise(now, 380, 2.8, 0.17, 'bandpass', 0.46, 3300)
        break
      case 'fire':
        tone(now, 537, 1.24, 0.18, 'sawtooth', 58, 0.021, 1530)
        tone(now + 0.08, 89, 1.7, 0.32, 'triangle', 35)
        noise(now, 2180, 1.83, 0.44, 'bandpass', 0.036, 249)
        bell(now + 0.18, midi(77), 0.075, 2.3)
        break
      case 'impact':
        tone(now, 84, 1.22, 0.39, 'triangle', 34, 0.026)
        noise(now, 1210, 1.38, 0.49, 'lowpass', 0.028, 150)
        for (const [offset, pitch] of [[.13,74],[.31,78],[.53,81],[.78,86],[1.05,90]]) {
          noise(now + offset, 1900 + pitch * 29, .25, .118, 'bandpass', .006, 1100)
          tone(now + offset, midi(pitch), .34, .056, 'triangle', midi(pitch+3), .008)
        }
        choir(now + .05, [50, 57, 66, 69, 74], .061, 2.0)
        break
      case 'status':
        for (let i = 0; i < 4; i++) bell(now + i * 0.16, midi([77, 74, 69, 66][i]), 0.044, 0.75)
        break
      case 'boost':
        tone(now, 712, 0.115, 0.058, 'triangle', 996, 0.009)
        break
      case 'penalty':
        tone(now, 230, 0.39, 0.108, 'square', 85, 0.012, 560)
        break
      case 'counter':
        noise(now, 420, 0.38, 0.20, 'bandpass', 0.018, 148)
        tone(now, 100, 0.30, 0.17, 'triangle', 56)
        break
      case 'cancel':
        choir(now, [44, 52, 58], 0.038, 2.1)
        tone(now, 180, 0.83, 0.12, 'triangle', 43, 0.06)
        break
      case 'action':
        tone(now, 460, 0.23, 0.072, 'triangle', 242)
        noise(now + 0.03, 669, 0.19, 0.094)
        break
    }
  }

  function update(time, phase, charge = 0) {
    if (!context || context.state !== 'running') return
    startBus()
    const now = context.currentTime
    const playing = phase !== 'idle' && phase !== 'cancelled'
    const swell = playing && time >= 6 && time < 33 ? 1 : 0
    const breeze = 0.20 + 0.057 * Math.sin(time * 2.2)
    wind.gain.setTargetAtTime(playing ? breeze * (0.43 + swell * 0.57) : 0, now, 0.25)
    current.gain.setTargetAtTime(playing ? breeze * (0.48 + swell * 1.33) : 0, now, 0.25)
    chargeVoice.gain.gain.setTargetAtTime(playing ? charge * 0.087 : 0, now, 0.09)
    chargeVoice.oscillator.frequency.setTargetAtTime(81 + charge * 172, now, 0.095)
    if (!playing) return
    const latest = Math.floor((time + .045) / subdivision)
    for (let step = Math.max(lastStep + 1, latest - 1); step <= latest; step++) {
      playBattleStep(now + Math.max(.011, step * subdivision - time), step, phase)
    }
    lastStep = latest
  }

  return { unlock, setMuted, reset, cue, update }
}
