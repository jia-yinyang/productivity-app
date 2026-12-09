import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { audioSettingsStore } from '../db/store';
import { usePomodoro } from './PomodoroContext';
import { useTasks } from './TaskContext';

const AudioContext = createContext(null);

const MEDIA_ARTWORK_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="#161920"/><rect x="24" y="28" width="12" height="40" rx="4" fill="#e08a3c"/><rect x="42" y="20" width="12" height="48" rx="4" fill="#e08a3c"/><rect x="60" y="34" width="12" height="34" rx="4" fill="#e08a3c"/></svg>'
  );

// ─── Web Audio Soundscape Engine ──────────────────────────

class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.channels = {};
    this.bufferCache = {};
    this.initialized = false;

    this.noiseType = 'pink';
    this.noiseTone = 800;
    this.noiseFilter = null;

    this.lofiActive = false;
    this.lofiInterval = null;
    this.lofiBpm = 60;
    this.lofiGain = null;
    this.vinylSource = null;
    this.vinylGain = null;
    this.lastScheduledTime = 0;
  }

  async init() {
    if (this.initialized) {
      this.resume();
      return;
    }
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.value = 0.7;

    this.lofiGain = this.ctx.createGain();
    this.lofiGain.connect(this.masterGain);
    this.lofiGain.gain.value = 0;

    this.vinylGain = this.ctx.createGain();
    this.vinylGain.connect(this.masterGain);
    this.vinylGain.gain.value = 0;

    this.initialized = true;
  }

  _getCachedBuffer(key, buildFn) {
    if (this.bufferCache[key]) {
      return this.bufferCache[key];
    }
    const bufferSize = 2 * this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    buildFn(buffer.getChannelData(0), bufferSize);
    this.bufferCache[key] = buffer;
    return buffer;
  }

  _makeLoopSource(buffer) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    return source;
  }

  createNoise(type = 'pink') {
    const buffer = this._getCachedBuffer(`noise:${type}`, (data, bufferSize) => {
      if (type === 'white') {
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.12;
        }
      } else if (type === 'brown') {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.5 * 0.12;
        }
      } else {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11 * 0.7;
          b6 = white * 0.115926;
        }
      }
    });
    return this._makeLoopSource(buffer);
  }

  createRainBuffer() {
    const buffer = this._getCachedBuffer('rain', (data, bufferSize) => {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        const lp = lastOut + 0.12 * (white - lastOut);
        lastOut = lp;

        if (Math.random() < 0.001) {
          const burstLen = Math.floor(Math.random() * 60) + 15;
          for (let j = 0; j < burstLen && i + j < bufferSize; j++) {
            const env = Math.exp(-j / 12);
            data[i + j] += (Math.random() * 2 - 1) * env * 0.15;
          }
        }
        data[i] += lp * 0.45;
      }
    });
    return this._makeLoopSource(buffer);
  }

  createFireplaceBuffer() {
    const buffer = this._getCachedBuffer('fireplace', (data, bufferSize) => {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        const lp = lastOut + 0.02 * (white - lastOut);
        lastOut = lp;

        if (Math.random() < 0.0003) {
          const popLen = Math.floor(Math.random() * 250) + 40;
          for (let j = 0; j < popLen && i + j < bufferSize; j++) {
            const env = Math.exp(-j / 30);
            data[i + j] += (Math.random() * 2 - 1) * env * 0.4;
          }
        }

        if (Math.random() < 0.00007) {
          const thudLen = Math.floor(Math.random() * 800) + 150;
          for (let j = 0; j < thudLen && i + j < bufferSize; j++) {
            const env = Math.exp(-j / 150);
            data[i + j] += Math.sin(j * 0.04) * env * 0.3;
          }
        }
        data[i] += lp * 0.7;
      }
    });
    return this._makeLoopSource(buffer);
  }

  startWindNode(gainNode) {
    const noise = this.createNoise('white');
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.5;
    filter.frequency.value = 400;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 250;

    const lfoGainMod = this.ctx.createGain();
    lfoGainMod.gain.value = 0.12;

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.connect(lfoGainMod);

    const windModGain = this.ctx.createGain();
    windModGain.gain.value = 0.35;
    lfoGainMod.connect(windModGain.gain);

    noise.connect(filter);
    filter.connect(windModGain);
    windModGain.connect(gainNode);

    noise.start(0);
    lfo.start(0);

    return {
      stop: () => {
        try { noise.stop(); noise.disconnect(); } catch {}
        try { lfo.stop(); lfo.disconnect(); } catch {}
        try { lfoGain.disconnect(); lfoGainMod.disconnect(); filter.disconnect(); windModGain.disconnect(); } catch {}
      },
    };
  }

  createCafeHumBuffer() {
    const buffer = this._getCachedBuffer('cafe', (data, bufferSize) => {
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        const lp = lastOut + 0.05 * (white - lastOut);
        lastOut = lp;

        let hum = 0;
        for (let f = 1; f <= 3; f++) {
          hum += Math.sin(i * 0.001 * f) * Math.sin(i * 0.00015 * f) * 0.06;
        }

        if (Math.random() < 0.00008) {
          const clinkLen = Math.floor(Math.random() * 300) + 50;
          const clinkFreq = 2000 + Math.random() * 1500;
          for (let j = 0; j < clinkLen && i + j < bufferSize; j++) {
            const env = Math.exp(-j / 25);
            data[i + j] += Math.sin(j * (clinkFreq / this.ctx.sampleRate) * 2 * Math.PI) * env * 0.08;
          }
        }
        data[i] += lp * 0.6 + hum * 0.15;
      }
    });
    return this._makeLoopSource(buffer);
  }

  createVinylCrackle() {
    const buffer = this._getCachedBuffer('vinyl', (data, bufferSize) => {
      let prev = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        const hp = i > 0 ? white - prev : white;
        prev = white;
        const pop = Math.random() < 0.00018 ? (Math.random() * 2 - 1) * 0.75 : 0;
        data[i] = hp * 0.015 + pop * 0.06;
      }
    });
    return this._makeLoopSource(buffer);
  }

  startChannel(name, volume = 0.5) {
    if (!this.initialized) return;
    this.resume();
    this.stopChannel(name);

    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.masterGain);

    let source = null;
    let customNode = null;
    let extraFilter = null;

    if (name === 'noise') {
      source = this.createNoise(this.noiseType);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.noiseTone;
      source.connect(filter);
      filter.connect(gain);
      this.noiseFilter = filter;
      extraFilter = filter;
    } else if (name === 'rain') {
      source = this.createRainBuffer();
      source.connect(gain);
    } else if (name === 'fireplace') {
      source = this.createFireplaceBuffer();
      source.connect(gain);
    } else if (name === 'wind') {
      customNode = this.startWindNode(gain);
    } else if (name === 'coffeeShop') {
      source = this.createCafeHumBuffer();
      source.connect(gain);
    } else {
      source = this.createNoise('pink');
      source.connect(gain);
    }

    if (source) {
      source.start(0);
    }

    gain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.4);
    this.channels[name] = { source, gain, customNode, extraFilter };
  }

  setChannelVolume(name, volume) {
    if (this.channels[name]) {
      this.resume();
      this.channels[name].gain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.15);
    } else if (volume > 0) {
      this.startChannel(name, volume);
    }
  }

  stopChannel(name) {
    if (this.channels[name]) {
      const { source, gain, customNode, extraFilter } = this.channels[name];
      delete this.channels[name];
      if (name === 'noise') {
        this.noiseFilter = null;
      }
      try {
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.25);
      } catch {}

      setTimeout(() => {
        try { source?.stop(); source?.disconnect(); } catch {}
        try { customNode?.stop(); } catch {}
        try { extraFilter?.disconnect(); } catch {}
        try { gain?.disconnect(); } catch {}
        this._suspendIfIdle();
      }, 300);
    }
  }

  stopAll() {
    Object.keys(this.channels).forEach((name) => this.stopChannel(name));
  }

  setMasterVolume(volume) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.1);
    }
  }

  resume() {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _suspendIfIdle() {
    if (
      this.ctx &&
      this.ctx.state === 'running' &&
      !this.lofiActive &&
      Object.keys(this.channels).length === 0
    ) {
      this.ctx.suspend().catch(() => {});
    }
  }

  setNoiseParameters(type, toneFreq) {
    this.noiseType = type;
    this.noiseTone = toneFreq;

    if (this.noiseFilter && this.ctx) {
      this.noiseFilter.frequency.setValueAtTime(toneFreq, this.ctx.currentTime);
    }

    if (this.channels['noise']) {
      const vol = this.channels['noise'].gain.gain.value;
      this.startChannel('noise', vol);
    }
  }

  // ─── Lofi Keys Chord Sequencer ─────────────────────

  startLofi(bpm = 60, volume = 0.4, vinylVolume = 0.15) {
    this.resume();
    if (this.lofiInterval) {
      clearInterval(this.lofiInterval);
      this.lofiInterval = null;
    }

    this.lofiBpm = bpm;
    this.lofiActive = true;

    this.lofiGain.gain.setValueAtTime(volume, this.ctx.currentTime);
    this.vinylGain.gain.setValueAtTime(vinylVolume, this.ctx.currentTime);

    if (!this.vinylSource) {
      this.vinylSource = this.createVinylCrackle();
      this.vinylSource.connect(this.vinylGain);
      this.vinylSource.start(0);
    }

    this.lastScheduledTime = 0;
    this.scheduleChords();

    this.lofiInterval = setInterval(() => {
      this.scheduleChords();
    }, 1500);
  }

  stopLofi() {
    this.lofiActive = false;
    if (this.lofiInterval) {
      clearInterval(this.lofiInterval);
      this.lofiInterval = null;
    }

    if (this.ctx && this.lofiGain && this.vinylGain) {
      this.lofiGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
      this.vinylGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
    }

    setTimeout(() => {
      if (this.vinylSource) {
        try { this.vinylSource.stop(); this.vinylSource.disconnect(); } catch {}
        this.vinylSource = null;
      }
      this._suspendIfIdle();
    }, 600);
  }

  setLofiVolume(volume) {
    if (this.lofiGain && this.ctx) {
      this.lofiGain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.1);
    }
  }

  setVinylVolume(volume) {
    if (this.vinylGain && this.ctx) {
      this.vinylGain.gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.1);
    }
  }

  setLofiBpm(bpm) {
    this.lofiBpm = bpm;
  }

  scheduleChords() {
    if (!this.initialized || !this.lofiActive) return;

    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [196.0, 246.94, 293.66, 349.23],
    ];

    const now = this.ctx.currentTime;
    const beatDuration = 60 / this.lofiBpm;
    const chordDuration = beatDuration * 4;

    const playChord = (freqs, startTime) => {
      const noteGain = this.ctx.createGain();
      noteGain.gain.setValueAtTime(0, startTime);
      noteGain.gain.linearRampToValueAtTime(0.2, startTime + 0.4);
      noteGain.gain.setValueAtTime(0.2, startTime + chordDuration - 0.5);
      noteGain.gain.linearRampToValueAtTime(0, startTime + chordDuration);

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(450, startTime);

      noteGain.connect(lowpass);
      lowpass.connect(this.lofiGain);

      let remaining = freqs.length;
      freqs.forEach((freq) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 4.2 + Math.random() * 1.5;

        const lfoGainNode = this.ctx.createGain();
        lfoGainNode.gain.value = 1.3;

        lfo.connect(lfoGainNode);
        lfoGainNode.connect(osc.frequency);

        lfo.start(startTime);
        osc.connect(noteGain);
        osc.start(startTime);

        const stopTime = startTime + chordDuration;
        osc.stop(stopTime);
        lfo.stop(stopTime + 0.05);

        osc.onended = () => {
          try { osc.disconnect(); } catch {}
          try { lfo.disconnect(); } catch {}
          try { lfoGainNode.disconnect(); } catch {}
          remaining -= 1;
          if (remaining === 0) {
            try { noteGain.disconnect(); } catch {}
            try { lowpass.disconnect(); } catch {}
          }
        };
      });
    };

    const currentChordIdx = Math.floor(now / chordDuration) % chords.length;
    const nextChordTime = (Math.floor(now / chordDuration) + 1) * chordDuration;

    if (!this.lastScheduledTime || this.lastScheduledTime < nextChordTime) {
      const nextChordIdx = (currentChordIdx + 1) % chords.length;
      playChord(chords[nextChordIdx], nextChordTime);
      this.lastScheduledTime = nextChordTime;
    }
  }

  playDropSFX() {
    if (!this.initialized) return;
    this.resume();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, this.ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.16, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.onended = () => {
      try { osc.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
      this._suspendIfIdle();
    };

    osc.start(0);
    osc.stop(this.ctx.currentTime + 0.16);
  }

  playAlarmSFX() {
    if (!this.initialized) return;
    this.resume();
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);

      gain.gain.setValueAtTime(0, now + idx * 0.16);
      gain.gain.linearRampToValueAtTime(0.24, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.85);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.onended = () => {
        try { osc.disconnect(); } catch {}
        try { gain.disconnect(); } catch {}
        if (idx === notes.length - 1) this._suspendIfIdle();
      };

      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.9);
    });
  }
}

// ─── Audio Context Provider ───────────────────────────────

export function AudioProvider({ children }) {
  const engineRef = useRef(new SoundscapeEngine());
  const [isInitialized, setIsInitialized] = useState(false);

  const [soundLevels, setSoundLevels] = useState({
    noise: 0,
    rain: 0,
    wind: 0,
    fireplace: 0,
    coffeeShop: 0,
  });

  const [noiseType, setNoiseTypeState] = useState('pink');
  const [noiseTone, setNoiseToneState] = useState(800);
  const [lofiActive, setLofiActiveState] = useState(false);
  const [lofiBpm, setLofiBpmState] = useState(60);
  const [lofiVolume, setLofiVolumeState] = useState(0.3);
  const [vinylVolume, setVinylVolumeState] = useState(0.12);

  const [masterVolume, setMasterVolume] = useState(0.7);
  const [isPlaying, setIsPlaying] = useState(false);

  const pomodoro = usePomodoro();
  const { tasks } = useTasks();

  useEffect(() => {
    const saved = audioSettingsStore.get();
    if (saved.soundscapePreset) {
      setSoundLevels(saved.soundscapePreset);
    }
    if (saved.masterVolume !== undefined) {
      setMasterVolume(saved.masterVolume);
    }
    if (saved.noiseType) setNoiseTypeState(saved.noiseType);
    if (saved.noiseTone) setNoiseToneState(saved.noiseTone);
    if (saved.lofiBpm) setLofiBpmState(saved.lofiBpm);
  }, []);

  const initAudio = useCallback(async () => {
    await engineRef.current.init();
    if (!isInitialized) {
      setIsInitialized(true);
    }
  }, [isInitialized]);

  const setSoundLevel = useCallback(
    async (channel, level) => {
      await initAudio();

      setSoundLevels((prev) => {
        const next = { ...prev, [channel]: level };
        audioSettingsStore.save({
          ...audioSettingsStore.get(),
          soundscapePreset: next,
        });
        return next;
      });

      if (level > 0) {
        engineRef.current.setChannelVolume(channel, level);
        setIsPlaying(true);
      } else {
        engineRef.current.stopChannel(channel);
        const remaining = { ...soundLevels, [channel]: level };
        const anyActive = Object.values(remaining).some((v) => v > 0);
        if (!anyActive && !lofiActive) setIsPlaying(false);
      }
    },
    [initAudio, soundLevels, lofiActive]
  );

  const setMasterVolumeLevel = useCallback((vol) => {
    setMasterVolume(vol);
    engineRef.current.setMasterVolume(vol);
    audioSettingsStore.save({
      ...audioSettingsStore.get(),
      masterVolume: vol,
    });
  }, []);

  const setNoiseType = useCallback(
    async (type) => {
      await initAudio();
      setNoiseTypeState(type);
      engineRef.current.setNoiseParameters(type, noiseTone);
      audioSettingsStore.save({
        ...audioSettingsStore.get(),
        noiseType: type,
      });
    },
    [initAudio, noiseTone]
  );

  const setNoiseTone = useCallback(
    async (freq) => {
      await initAudio();
      setNoiseToneState(freq);
      engineRef.current.setNoiseParameters(noiseType, freq);
      audioSettingsStore.save({
        ...audioSettingsStore.get(),
        noiseTone: freq,
      });
    },
    [initAudio, noiseType]
  );

  const setLofiActive = useCallback(
    async (active) => {
      await initAudio();
      setLofiActiveState(active);

      if (active) {
        engineRef.current.startLofi(lofiBpm, lofiVolume, vinylVolume);
        setIsPlaying(true);
      } else {
        engineRef.current.stopLofi();
        const anyActive = Object.values(soundLevels).some((v) => v > 0);
        if (!anyActive) setIsPlaying(false);
      }
    },
    [initAudio, lofiBpm, lofiVolume, vinylVolume, soundLevels]
  );

  const setLofiBpm = useCallback(
    async (bpm) => {
      await initAudio();
      setLofiBpmState(bpm);
      engineRef.current.setLofiBpm(bpm);
      audioSettingsStore.save({
        ...audioSettingsStore.get(),
        lofiBpm: bpm,
      });
    },
    [initAudio]
  );

  const setLofiVolume = useCallback(
    async (vol) => {
      await initAudio();
      setLofiVolumeState(vol);
      engineRef.current.setLofiVolume(vol);
    },
    [initAudio]
  );

  const setVinylVolume = useCallback(
    async (vol) => {
      await initAudio();
      setVinylVolumeState(vol);
      engineRef.current.setVinylVolume(vol);
    },
    [initAudio]
  );

  const stopAllAudio = useCallback(() => {
    engineRef.current.stopAll();
    engineRef.current.stopLofi();
    setIsPlaying(false);
    setLofiActiveState(false);
    setSoundLevels({ noise: 0, rain: 0, wind: 0, fireplace: 0, coffeeShop: 0 });
  }, []);

  const startSoundscape = useCallback(
    async (preset) => {
      await initAudio();
      const levels = preset || soundLevels;
      Object.entries(levels).forEach(([channel, level]) => {
        if (level > 0) {
          engineRef.current.setChannelVolume(channel, level);
        }
      });
      setIsPlaying(true);
    },
    [initAudio, soundLevels]
  );

  const presets = {
    deepFocus: { noise: 0.35, rain: 0.5, wind: 0.25, fireplace: 0, coffeeShop: 0 },
    rainyDay: { noise: 0, rain: 0.8, wind: 0.35, fireplace: 0.55, coffeeShop: 0 },
    cafe: { noise: 0.1, rain: 0, wind: 0, fireplace: 0, coffeeShop: 0.65 },
    silence: { noise: 0, rain: 0, wind: 0, fireplace: 0, coffeeShop: 0 },
  };

  const applyPreset = useCallback(
    async (presetName) => {
      const preset = presets[presetName];
      if (!preset) return;

      await initAudio();
      engineRef.current.stopAll();
      setSoundLevels(preset);
      Object.entries(preset).forEach(([channel, level]) => {
        if (level > 0) {
          engineRef.current.startChannel(channel, level);
        }
      });

      engineRef.current.stopLofi();
      setLofiActiveState(false);
      setIsPlaying(Object.values(preset).some((v) => v > 0));

      audioSettingsStore.save({
        ...audioSettingsStore.get(),
        soundscapePreset: preset,
      });
    },
    [initAudio]
  );

  const playDropSFX = useCallback(async () => {
    await initAudio();
    engineRef.current.playDropSFX();
  }, [initAudio]);

  const playAlarmSFX = useCallback(async () => {
    await initAudio();
    engineRef.current.playAlarmSFX();
  }, [initAudio]);

  const value = {
    isInitialized,
    soundLevels,
    masterVolume,
    isPlaying,
    noiseType,
    noiseTone,
    lofiActive,
    lofiBpm,
    lofiVolume,
    vinylVolume,
    initAudio,
    setSoundLevel,
    setMasterVolume: setMasterVolumeLevel,
    setNoiseType,
    setNoiseTone,
    setLofiActive,
    setLofiBpm,
    setLofiVolume,
    setVinylVolume,
    stopAllAudio,
    startSoundscape,
    applyPreset,
    playDropSFX,
    playAlarmSFX,
    presets,
  };

  useEffect(() => {
    if (!isInitialized || !('mediaSession' in navigator)) return;

    let title = 'Ambient Soundscapes';
    let artist = 'FlowState';
    const activeTask = tasks.find((t) => t.id === pomodoro?.activeTaskId);

    if (pomodoro?.isActive && activeTask) {
      title = `${pomodoro.timerState === 'work' ? 'Focusing' : 'Break'}: ${activeTask.title}`;
      artist = 'FlowState Session';
    } else if (lofiActive) {
      title = `Lofi Chords (${lofiBpm} BPM)`;
      artist = 'Ambient Sequencer';
    } else {
      const activeKeys = Object.entries(soundLevels)
        .filter(([, vol]) => vol > 0)
        .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1));
      if (activeKeys.length > 0) {
        title = `Ambience: ${activeKeys.join(' + ')}`;
      }
    }

    navigator.mediaSession.metadata = new window.MediaMetadata({
      title,
      artist,
      album: 'FlowState Workspace',
      artwork: [{ src: MEDIA_ARTWORK_SVG, sizes: '96x96', type: 'image/svg+xml' }],
    });

    const isMusicRunning =
      lofiActive || pomodoro?.isActive || Object.values(soundLevels).some((v) => v > 0);
    navigator.mediaSession.playbackState = isMusicRunning ? 'playing' : 'paused';
  }, [
    isInitialized,
    pomodoro?.isActive,
    pomodoro?.timerState,
    pomodoro?.activeTaskId,
    tasks,
    lofiActive,
    lofiBpm,
    soundLevels,
  ]);

  useEffect(() => {
    if (!isInitialized || !('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        if (pomodoro?.isActive) {
          pomodoro.resume();
        } else {
          setLofiActive(true);
        }
      });

      navigator.mediaSession.setActionHandler('pause', () => {
        if (pomodoro?.isActive) {
          pomodoro.pause();
        } else {
          setLofiActive(false);
        }
      });

      navigator.mediaSession.setActionHandler('stop', () => {
        stopAllAudio();
        if (pomodoro?.isActive) {
          pomodoro.stopFocus();
        }
      });
    } catch (e) {
      console.warn('System Media Session handler failed:', e);
    }
  }, [isInitialized, pomodoro, setLofiActive, stopAllAudio]);

  const prevTimerStateRef = useRef(pomodoro?.timerState);
  useEffect(() => {
    if (!isInitialized || !pomodoro) return;

    const prev = prevTimerStateRef.current;
    const current = pomodoro.timerState;

    if (prev !== current) {
      const workFinished = prev === 'work' && current === 'break';
      const breakFinished = prev === 'break' && current === 'work';
      if (workFinished || breakFinished) {
        engineRef.current.playAlarmSFX();
      }
      prevTimerStateRef.current = current;
    }
  }, [isInitialized, pomodoro?.timerState]);

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used within AudioProvider');
  return ctx;
}

export default AudioContext;
