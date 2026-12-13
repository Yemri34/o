(() => {
  'use strict';

  // Pitches are MIDI notes; each chord occupies one four-beat bar.
  const tracks = [
    {
      name: 'Midnight Run', artist: 'Neon Palms', frequency: '98.6 FM', bpm: 98,
      chords: [[50, 57, 60, 65], [46, 53, 57, 62], [53, 60, 64, 69], [48, 55, 62, 64]],
      lead: [[69, 0, 0, 72, 0, 69, 67, 0], [65, 0, 0, 69, 0, 0, 67, 65],
        [69, 0, 72, 0, 76, 0, 74, 72], [67, 0, 0, 64, 0, 67, 0, 0]],
      bass: [0, 3, 6, 8, 11, 14], filter: 1850, leadWave: 'triangle'
    },
    {
      name: 'Chrome Horizon', artist: 'Afterimage', frequency: '103.2 FM', bpm: 112,
      chords: [[45, 52, 55, 60], [41, 48, 52, 57], [48, 55, 59, 64], [43, 50, 57, 59]],
      lead: [[76, 72, 0, 71, 72, 0, 67, 0], [69, 72, 76, 0, 77, 76, 72, 0],
        [67, 71, 0, 72, 76, 0, 79, 0], [74, 71, 67, 0, 69, 0, 71, 74]],
      bass: [0, 2, 4, 7, 8, 10, 12, 15], filter: 2400, leadWave: 'sawtooth'
    },
    {
      name: 'Last Light', artist: 'Pacific Avenue', frequency: '87.9 FM', bpm: 84,
      chords: [[47, 54, 57, 62], [43, 50, 54, 59], [50, 57, 61, 66], [45, 52, 59, 61]],
      lead: [[66, 0, 0, 0, 69, 0, 71, 0], [74, 0, 0, 71, 69, 0, 66, 0],
        [69, 0, 73, 74, 0, 0, 73, 0], [71, 69, 0, 0, 64, 0, 0, 0]],
      bass: [0, 6, 8, 14], filter: 1450, leadWave: 'sine'
    }
  ];

  let audio = null;
  let trackIndex = 0;
  let radio = null;
  let wantsRadio = false;
  let engine = null;
  let driving = false;
  let speed = 0;

  const hertz = midi => 440 * 2 ** ((midi - 69) / 12);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const getTrack = () => {
    const { name, artist, frequency } = tracks[trackIndex];
    return { name, artist, frequency };
  };
  const getState = () => ({ enabled: !!audio, playing: !!audio && wantsRadio });

  function createMix() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return null;
    let ctx;
    try {
      ctx = new Context();
      const master = ctx.createGain();
      master.gain.value = 0.52;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 9;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.2;
      master.connect(compressor);
      compressor.connect(ctx.destination);

      const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.6), ctx.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      return { ctx, master, noise };
    } catch {
      if (ctx) ctx.close().catch(() => {});
      return null;
    }
  }

  function resumeContext() {
    if (audio && audio.ctx.state !== 'running' && !document.hidden) {
      audio.ctx.resume().catch(() => {});
    }
  }

  function stereo(ctx, input, output, pan) {
    if (!pan || !ctx.createStereoPanner) {
      input.connect(output);
      return null;
    }
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    input.connect(position);
    position.connect(output);
    return position;
  }

  function scheduleNote(bus, options) {
    const { ctx } = audio;
    const { when, duration, pitch, level } = options;
    const voice = ctx.createOscillator();
    voice.type = options.wave || 'sine';
    voice.frequency.setValueAtTime(pitch, when);
    if (options.endPitch) {
      voice.frequency.exponentialRampToValueAtTime(options.endPitch, when + (options.glide || duration));
    }
    if (options.detune) voice.detune.value = options.detune;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0.00008, when);
    envelope.gain.exponentialRampToValueAtTime(level, when + (options.attack || 0.008));
    envelope.gain.exponentialRampToValueAtTime(0.00008, when + duration);
    let filter = null;
    if (options.cutoff) {
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = options.cutoff;
      filter.Q.value = 0.65;
      voice.connect(filter);
      filter.connect(envelope);
    } else {
      voice.connect(envelope);
    }
    const panner = stereo(ctx, envelope, bus, options.pan);
    if (options.echo) envelope.connect(options.echo);
    voice.onended = () => {
      voice.disconnect();
      envelope.disconnect();
      if (filter) filter.disconnect();
      if (panner) panner.disconnect();
    };
    voice.start(when);
    voice.stop(when + duration + 0.02);
  }

  function hiss(bus, when, duration, level, cutoff, type = 'highpass') {
    const { ctx, noise } = audio;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = Math.min(ctx.sampleRate * 0.44, cutoff);
    filter.Q.value = 0.72;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(level, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start(when, Math.random() * 0.1);
    source.stop(when + duration + 0.01);
  }

  function beat(session, when, index) {
    const t = tracks[trackIndex];
    const step = index % 16;
    const bar = Math.floor(index / 16);
    const chord = t.chords[bar % 4];
    const sixteenth = 15 / t.bpm;
    const bus = session.bus;
    const shifted = when + (step % 2 ? sixteenth * 0.07 : 0);

    if (step === 0) {
      chord.forEach((midi, voice) => scheduleNote(bus, {
        when, duration: sixteenth * 18, attack: sixteenth * 1.1, pitch: hertz(midi + 12),
        level: 0.036, wave: 'sawtooth', cutoff: t.filter / 1.8,
        detune: [-4, 3, -2, 5][voice], pan: [-0.55, 0.35, -0.22, 0.55][voice]
      }));
    }
    if (step === 0 || step === 8 || (step === 10 && (bar % 4 === 3 || trackIndex === 1))) {
      scheduleNote(bus, { when, duration: 0.25, pitch: 145, endPitch: 42, glide: 0.095, level: 0.57 });
    }
    if (step === 4 || step === 12) {
      hiss(bus, when, 0.16, 0.21, 1800, 'bandpass');
      hiss(bus, when + 0.016, 0.21, 0.095, 3500);
      scheduleNote(bus, { when, duration: 0.1, pitch: 181, endPitch: 132, level: 0.10 });
    }
    if (step % 2 === 0 || (bar % 4 === 3 && step === 15)) {
      hiss(bus, shifted, step % 4 === 2 ? 0.095 : 0.045, step % 4 === 2 ? 0.095 : 0.05, 6600);
    }
    if (t.bass.includes(step)) {
      const midi = chord[0] - 12 + (step === 14 || step === 7 ? 12 : 0);
      scheduleNote(bus, { when: shifted, duration: sixteenth * 2.65, pitch: hertz(midi),
        level: 0.19, wave: 'sawtooth', cutoff: 470 });
      scheduleNote(bus, { when: shifted, duration: sixteenth * 2.2, pitch: hertz(midi), level: 0.2 });
    }
    if (step % 2 === 0) {
      const melody = t.lead[bar % 4][step / 2];
      if (melody) {
        scheduleNote(bus, {
          when, duration: sixteenth * (trackIndex === 2 ? 5.4 : 3.6), attack: 0.016,
          pitch: hertz(melody), level: trackIndex === 1 ? 0.065 : 0.14,
          wave: t.leadWave, cutoff: t.filter, echo: session.echo, pan: -0.14
        });
      }
      if (bar % 8 >= 4) {
        scheduleNote(bus, {
          when: shifted, duration: sixteenth * 1.6, pitch: hertz(chord[(step / 2 + bar) % 4] + 24),
          level: 0.044, wave: 'triangle', cutoff: t.filter * 1.6, pan: 0.45
        });
      }
    }
  }

  function startRadio() {
    if (!audio || radio || document.hidden) return;
    const { ctx, master } = audio;
    const bus = ctx.createGain();
    bus.gain.value = 0.72;
    bus.connect(master);
    // One filtered stereo repeat keeps space around the lead without a feedback loop.
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 45 / tracks[trackIndex].bpm;
    const echoGain = ctx.createGain();
    echoGain.gain.value = 0.27;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.frequency.value = 1800;
    echo.connect(echoFilter);
    echoFilter.connect(echoGain);
    const echoPan = stereo(ctx, echoGain, bus, 0.45);
    const session = { bus, echo, echoGain, echoFilter, echoPan, timer: null, index: 0, next: ctx.currentTime + 0.04 };
    const schedule = () => {
      if (radio !== session || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      if (session.next < now) session.next = now + 0.018;
      while (session.next < now + 0.17) {
        beat(session, session.next, session.index++);
        session.next += 15 / tracks[trackIndex].bpm;
      }
    };
    radio = session;
    schedule();
    session.timer = window.setInterval(schedule, 40);
  }

  function stopRadio() {
    if (!radio) return;
    const { timer, bus, echo, echoFilter, echoGain, echoPan } = radio;
    window.clearInterval(timer);
    bus.disconnect();
    echo.disconnect();
    echoFilter.disconnect();
    echoGain.disconnect();
    if (echoPan) echoPan.disconnect();
    radio = null;
  }

  function updateEngine() {
    if (!audio || !engine) return;
    const now = audio.ctx.currentTime;
    const gear = Math.min(4, Math.floor(speed / 32));
    const rpm = 34 + Math.min(speed, 160) * 0.55 - gear * 9;
    engine.voices[0].frequency.setTargetAtTime(rpm, now, 0.09);
    engine.voices[1].frequency.setTargetAtTime(rpm * 2.015, now, 0.11);
    engine.filter.frequency.setTargetAtTime(135 + Math.min(speed, 180) * 2.8, now, 0.13);
    engine.level.gain.setTargetAtTime(0.023 + Math.min(speed, 120) * 0.00018, now, 0.09);
  }

  function stopEngine() {
    if (!engine) return;
    engine.voices.forEach(voice => { voice.stop(); voice.disconnect(); });
    engine.level.disconnect();
    engine.filter.disconnect();
    engine = null;
  }

  function startEngine() {
    if (!audio || !driving || engine || document.hidden) return;
    const { ctx, master } = audio;
    const filter = ctx.createBiquadFilter();
    filter.frequency.value = 135;
    filter.Q.value = 0.55;
    const level = ctx.createGain();
    level.gain.value = 0;
    filter.connect(level);
    level.connect(master);
    const voices = ['sawtooth', 'triangle'].map((type, i) => {
      const voice = ctx.createOscillator();
      voice.type = type;
      voice.frequency.value = i ? 68 : 34;
      voice.connect(filter);
      voice.start();
      return voice;
    });
    engine = { voices, level, filter };
    updateEngine();
  }

  function enable(enabled) {
    if (enabled) {
      if (!audio) audio = createMix();
      resumeContext();
      startEngine();
    } else {
      stopRadio();
      stopEngine();
      wantsRadio = false;
      if (audio) {
        audio.ctx.close().catch(() => {});
        audio = null;
      }
    }
    return getState();
  }

  function playRadio(play) {
    if (play && !audio) enable(true);
    wantsRadio = !!play && !!audio;
    if (wantsRadio) {
      resumeContext();
      startRadio();
    } else {
      stopRadio();
    }
    return getState();
  }

  function nextTrack() {
    stopRadio();
    trackIndex = (trackIndex + 1) % tracks.length;
    if (wantsRadio) startRadio();
    return getTrack();
  }

  function setDriving(value) {
    driving = !!value;
    if (driving) startEngine();
    else {
      speed = 0;
      stopEngine();
    }
  }

  function event(name, value = 0) {
    if (name === 'speed' || name === 'engine') {
      speed = clamp(Math.abs(Number(value) || 0), 0, 240);
      updateEngine();
      return;
    }
    if (!audio || audio.ctx.state !== 'running' || document.hidden) return;
    const { ctx, master } = audio;
    const now = ctx.currentTime;
    const note = (midi, time, duration, level, wave, cutoff) => scheduleNote(master, {
      when: now + time, pitch: hertz(midi), duration, level, wave, cutoff
    });
    switch (name) {
      case 'horn':
        [55, 59].forEach(midi => note(midi, 0, 0.32, 0.13, 'sawtooth', 1240));
        break;
      case 'impact':
      case 'crash':
        hiss(master, now, 0.2, 0.34, 860, 'lowpass');
        scheduleNote(master, { when: now, duration: 0.22, pitch: 135, endPitch: 34, level: 0.33 });
        break;
      case 'boost':
        hiss(master, now, 0.35, 0.105, 3000, 'bandpass');
        scheduleNote(master, { when: now, duration: 0.45, pitch: 93, endPitch: 252,
          level: 0.08, wave: 'triangle' });
        break;
      case 'reward':
      case 'complete':
        [62, 65, 69, 74].forEach((midi, i) => note(midi, i * 0.085, 0.36, 0.12, 'triangle', 3800));
        break;
      case 'pickup':
        [74, 81].forEach((midi, i) => note(midi, i * 0.095, 0.27, 0.11, 'sine'));
        break;
      case 'siren':
        scheduleNote(master, { when: now, duration: 0.65, pitch: 440, endPitch: 690, level: 0.07, wave: 'triangle' });
        break;
      case 'shot':
      case 'fire':
        scheduleNote(master, { when: now, duration: 0.14, pitch: 710, endPitch: 126, level: 0.12, wave: 'triangle' });
        break;
      case 'select':
        note(74, 0, 0.095, 0.07, 'sine');
        break;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) {
      stopRadio();
      stopEngine();
      audio.ctx.suspend().catch(() => {});
    } else {
      resumeContext();
      if (wantsRadio) startRadio();
      startEngine();
    }
  });
  window.ViceAudio = Object.freeze({ enable, playRadio, nextTrack, getTrack, event, setDriving, getState });
})();
