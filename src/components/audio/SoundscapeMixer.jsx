import React, { useState } from 'react';
import { useAudio } from '../../context/AudioContext';
import {
  Volume2,
  VolumeX,
  CloudRain,
  Wind,
  Flame,
  Coffee,
  Waves,
  Music,
  Play,
  Pause,
  ExternalLink,
} from 'lucide-react';

const AMBIENT_CHANNELS = [
  { id: 'rain', label: 'Rain', icon: CloudRain, color: '#60a5fa' },
  { id: 'wind', label: 'Wind', icon: Wind, color: '#94a3b8' },
  { id: 'fireplace', label: 'Fireplace', icon: Flame, color: '#f87171' },
  { id: 'coffeeShop', label: 'Coffee Shop', icon: Coffee, color: '#e08a3c' },
];

const PRESETS = [
  { id: 'deepFocus', label: 'Deep Focus' },
  { id: 'rainyDay', label: 'Rainy Day' },
  { id: 'cafe', label: 'Cafe' },
  { id: 'silence', label: 'Silence' },
];

export default function SoundscapeMixer({ compact = false }) {
  const {
    soundLevels,
    masterVolume,
    noiseType,
    noiseTone,
    lofiActive,
    lofiBpm,
    lofiVolume,
    vinylVolume,
    setSoundLevel,
    setMasterVolume,
    setNoiseType,
    setNoiseTone,
    setLofiActive,
    setLofiBpm,
    setLofiVolume,
    setVinylVolume,
    stopAllAudio,
    applyPreset,
    initAudio,
  } = useAudio();

  const [activeTab, setActiveTab] = useState('ambience');

  const handleSliderChange = async (channel, value) => {
    await initAudio();
    setSoundLevel(channel, value / 100);
  };

  const handleNoiseVolumeChange = async (value) => {
    await initAudio();
    setSoundLevel('noise', value / 100);
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderRadius: 'var(--radius-xl)',
        padding: compact ? 'var(--space-4)' : 'var(--space-6)',
        border: '1px solid var(--border-default)',
        boxShadow: compact ? 'none' : 'var(--shadow-md)',
      }}
    >
      {!compact && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 'var(--space-4)',
          }}
        >
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: '700', letterSpacing: '-0.01em' }}>
            Ambience & Audio Suite
          </h2>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {window.flowstateEnv?.isElectron && (
              <button
                onClick={() => window.flowstateEnv.popout.open()}
                className="btn-icon tooltip"
                data-tooltip="Pop-Out Player"
                aria-label="Pop-out audio player"
                style={{ width: '28px', height: '28px', color: 'var(--text-secondary)' }}
              >
                <ExternalLink size={14} />
              </button>
            )}
            <button
              onClick={stopAllAudio}
              className="btn-icon tooltip"
              data-tooltip="Mute All"
              aria-label="Mute all audio"
              style={{ width: '28px', height: '28px', color: 'var(--text-secondary)' }}
            >
              <VolumeX size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Tabs Header */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: 'var(--space-4)',
          gap: 'var(--space-2)',
        }}
      >
        {[
          { id: 'ambience', label: 'Soundscapes', icon: CloudRain },
          { id: 'noise', label: 'Noise Gen', icon: Waves },
          { id: 'lofi', label: 'Lofi Chords', icon: Music },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '8px 12px',
              backgroundColor: 'transparent',
              border: 'none',
              borderBottom:
                activeTab === tab.id
                  ? '2px solid var(--accent-primary)'
                  : '2px solid transparent',
              color: activeTab === tab.id ? 'var(--text-primary)' : 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: 'var(--text-xs)',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'color var(--transition-fast)',
            }}
          >
            <tab.icon size={12} />
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ minHeight: '164px', marginBottom: 'var(--space-4)' }}>
        {activeTab === 'ambience' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-2)', flexWrap: 'wrap' }}>
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyPreset(preset.id)}
                  className="btn btn-secondary"
                  style={{
                    fontSize: '0.72rem',
                    padding: '6px 12px',
                    flex: compact ? '1' : 'none',
                    justifyContent: 'center',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {AMBIENT_CHANNELS.map((channel) => {
              const level = Math.round((soundLevels[channel.id] || 0) * 100);
              const Icon = channel.icon;

              return (
                <div key={channel.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: level > 0 ? 'var(--bg-card-hover)' : 'var(--bg-card)',
                      border: `1px solid ${level > 0 ? channel.color : 'var(--border-subtle)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={13} style={{ color: level > 0 ? channel.color : 'var(--text-muted)' }} />
                  </div>

                  <span
                    style={{
                      fontSize: 'var(--text-xs)',
                      fontWeight: '600',
                      color: level > 0 ? 'var(--text-primary)' : 'var(--text-secondary)',
                      width: '84px',
                      flexShrink: 0,
                      textAlign: 'left',
                    }}
                  >
                    {channel.label}
                  </span>

                  <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      aria-label={`${channel.label} volume`}
                      value={level}
                      onChange={(e) => handleSliderChange(channel.id, Number(e.target.value))}
                      style={{ width: '100%', cursor: 'pointer' }}
                    />
                  </div>

                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: '600',
                      color: 'var(--text-secondary)',
                      width: '28px',
                      textAlign: 'right',
                      flexShrink: 0,
                    }}
                  >
                    {level}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'noise' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', textAlign: 'left' }}>
            <div>
              <label style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>
                Noise Spectrum
              </label>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                {[
                  { id: 'pink', label: 'Pink Noise' },
                  { id: 'white', label: 'White Noise' },
                  { id: 'brown', label: 'Brown Noise' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setNoiseType(item.id)}
                    className="btn"
                    style={{
                      flex: 1,
                      fontSize: 'var(--text-xs)',
                      padding: '8px 4px',
                      backgroundColor: noiseType === item.id ? 'var(--accent-tint)' : 'var(--bg-card)',
                      border:
                        noiseType === item.id
                          ? '1px solid var(--accent-primary)'
                          : '1px solid var(--border-default)',
                      color: noiseType === item.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                  Tone Cutoff Filter
                </label>
                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-primary-light)' }}>
                  {noiseTone} Hz
                </span>
              </div>
              <input
                type="range"
                min="150"
                max="3000"
                step="50"
                value={noiseTone}
                onChange={(e) => setNoiseTone(Number(e.target.value))}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                  Generator Volume
                </label>
                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                  {Math.round((soundLevels['noise'] || 0) * 100)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round((soundLevels['noise'] || 0) * 100)}
                onChange={(e) => handleNoiseVolumeChange(Number(e.target.value))}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>
          </div>
        )}

        {activeTab === 'lofi' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', textAlign: 'left' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-lg)',
                padding: '12px 16px',
              }}
            >
              <div>
                <span style={{ fontSize: 'var(--text-xs)', fontWeight: '700', color: 'var(--text-primary)' }}>
                  Procedural Ambient Chords
                </span>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', margin: 0 }}>
                  Warm synthesized electric keys loop.
                </p>
              </div>

              <button
                onClick={() => setLofiActive(!lofiActive)}
                aria-label={lofiActive ? 'Pause lofi chords' : 'Play lofi chords'}
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid var(--border-default)',
                  backgroundColor: lofiActive ? 'var(--accent-primary)' : 'var(--bg-surface)',
                  color: lofiActive ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {lofiActive ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" style={{ marginLeft: '2px' }} />}
              </button>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <label style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                  Lofi Tempo (BPM)
                </label>
                <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-primary-light)' }}>
                  {lofiBpm} BPM
                </span>
              </div>
              <input
                type="range"
                min="45"
                max="85"
                value={lofiBpm}
                onChange={(e) => setLofiBpm(Number(e.target.value))}
                style={{ width: '100%', cursor: 'pointer' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    Piano Vol
                  </label>
                  <span style={{ fontSize: '0.65rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                    {Math.round(lofiVolume * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(lofiVolume * 100)}
                  onChange={(e) => setLofiVolume(Number(e.target.value) / 100)}
                  style={{ width: '100%', cursor: 'pointer' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.65rem', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    Vinyl Crackle
                  </label>
                  <span style={{ fontSize: '0.65rem', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                    {Math.round(vinylVolume * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(vinylVolume * 100)}
                  onChange={(e) => setVinylVolume(Number(e.target.value) / 100)}
                  style={{ width: '100%', cursor: 'pointer' }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Master Toolbar */}
      <div
        style={{
          marginTop: 'var(--space-4)',
          paddingTop: 'var(--space-3)',
          borderTop: '1px solid var(--border-subtle)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <Volume2 size={13} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: '700', color: 'var(--text-secondary)', width: '60px', flexShrink: 0, textAlign: 'left' }}>
            Master
          </span>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Master volume"
              value={Math.round(masterVolume * 100)}
              onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
              style={{ width: '100%', cursor: 'pointer' }}
            />
          </div>
          <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', fontWeight: '600', color: 'var(--text-secondary)', width: '28px', textAlign: 'right', flexShrink: 0 }}>
            {Math.round(masterVolume * 100)}
          </span>
        </div>

        {compact && (
          <button
            onClick={stopAllAudio}
            className="btn btn-secondary"
            style={{ fontSize: '0.72rem', width: '100%', padding: '8px 0', marginTop: '4px' }}
          >
            <VolumeX size={12} />
            Mute Suite
          </button>
        )}
      </div>
    </div>
  );
}
