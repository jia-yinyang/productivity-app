import React from 'react';
import { TaskProvider } from './context/TaskContext';
import { PomodoroProvider } from './context/PomodoroContext';
import { AudioProvider } from './context/AudioContext';
import AppShell from './components/layout/AppShell';
import PopoutPlayer from './components/audio/PopoutPlayer';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');

  if (view === 'popout') {
    return <PopoutPlayer />;
  }

  return (
    <TaskProvider>
      <PomodoroProvider>
        <AudioProvider>
          <AppShell />
        </AudioProvider>
      </PomodoroProvider>
    </TaskProvider>
  );
}
