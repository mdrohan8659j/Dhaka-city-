import { useEffect, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { Smartphone } from 'lucide-react';
import { DhakaGameEngine } from './game/engine';
import {
  clearLocalSave,
  createDefaultSave,
  loadLocalSave,
  persistLocalSave,
  recommendGraphicsPreset,
} from './game/saveSystem';
import { CharacterId, GamePhase, GameSettings, HudSnapshot, LobbyPanel, SaveState, VehicleType } from './game/types';
import {
  loadCloudSave,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  syncCloudSave,
} from './firebase';
import { LobbyOverlay } from './components/LobbyOverlay';
import { GameHud } from './components/GameHud';
import { TouchControls } from './components/TouchControls';
import { ErrorBoundary } from './components/ErrorBoundary';

function GameShell() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DhakaGameEngine | null>(null);
  const userRef = useRef<FirebaseUser | null>(null);

  const initialSaveRef = useRef<SaveState>(
    (() => {
      const existing = loadLocalSave();
      if (existing) return existing;
      const fresh = createDefaultSave(recommendGraphicsPreset());
      const isTouch =
        typeof window !== 'undefined' &&
        ('ontouchstart' in window || navigator.maxTouchPoints > 0);
      fresh.settings.touchEnabled = isTouch;
      return fresh;
    })()
  );

  const [phase, setPhase] = useState<GamePhase>('title');
  const [lobbyPanel, setLobbyPanel] = useState<LobbyPanel>('main');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settings, setSettings] = useState<GameSettings>(initialSaveRef.current.settings);
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>(
    initialSaveRef.current.selectedCharacter
  );
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleType>(
    initialSaveRef.current.selectedVehicle
  );
  const [cinematicCompleted, setCinematicCompleted] = useState<boolean>(
    initialSaveRef.current.cinematicCompleted
  );
  const [hasExistingSave, setHasExistingSave] = useState<boolean>(Boolean(loadLocalSave()));
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Mount Three.js engine once inside isolated container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    document.body.dataset.state = 'title';

    const engine = new DhakaGameEngine(el, initialSaveRef.current, {
      onHudUpdate: (snap) => setHud(snap),
      onPhaseChange: (p) => setPhase(p),
      onAutoSave: (state) => {
        const clean = persistLocalSave(state);
        setHasExistingSave(true);
        setCinematicCompleted(clean.cinematicCompleted);
        const activeUser = userRef.current;
        if (activeUser && activeUser.emailVerified) {
          syncCloudSave(activeUser, clean)
            .then(() => engineRef.current?.setSaveStatus('synced'))
            .catch(() => engineRef.current?.setSaveStatus('offline'));
        }
      },
    });
    engineRef.current = engine;

    // Support ?autostart=1 to jump directly into playable Dhaka City
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.handleStartPress(true);
    }

    const handleUnload = () => {
      engine.triggerSave();
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Subscribe to Google Auth state & merge cloud save if available
  useEffect(() => {
    const unsub = subscribeAuth(async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const cloud = await loadCloudSave(nextUser);
          if (cloud && engineRef.current) {
            const local = loadLocalSave();
            if (!local || cloud.completedMissions.length >= local.completedMissions.length) {
              engineRef.current.loadSaveIntoRuntime(cloud);
              persistLocalSave(cloud);
              setSelectedCharacter(cloud.selectedCharacter);
              setSelectedVehicle(cloud.selectedVehicle);
              setCinematicCompleted(cloud.cinematicCompleted);
              setSettings(cloud.settings);
              setHasExistingSave(true);
            }
          }
        } catch {
          // Stay playable on offline/local save
        }
      }
    });
    return unsub;
  }, []);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const signedIn = await signInWithGoogle();
      setUser(signedIn);
      if (engineRef.current) {
        await syncCloudSave(signedIn, engineRef.current.getCurrentSaveState());
        engineRef.current.setSaveStatus('synced');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setUser(null);
  };

  const handleNewGame = () => {
    clearLocalSave();
    const fresh = createDefaultSave(settings.graphics);
    fresh.settings = { ...settings };
    fresh.selectedCharacter = selectedCharacter;
    fresh.selectedVehicle = selectedVehicle;
    persistLocalSave(fresh);
    setHasExistingSave(true);
    setCinematicCompleted(false);
    setLobbyPanel('main');
    engineRef.current?.startNewGame(fresh);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
  };

  const handleSetPanel = (p: LobbyPanel) => {
    setLobbyPanel(p);
    engineRef.current?.setLobbyPanel(p);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b1016]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* 3D Interactive Lobby Overlay */}
      {phase === 'title' && (
        <LobbyOverlay
          panel={lobbyPanel}
          hasExistingSave={hasExistingSave}
          cinematicCompleted={cinematicCompleted}
          selectedCharacter={selectedCharacter}
          selectedVehicle={selectedVehicle}
          settings={settings}
          timeHours={hud?.timeHours ?? 16.4}
          user={user}
          authBusy={authBusy}
          authError={authError}
          onSetPanel={handleSetPanel}
          onStart={() => {
            try {
              const orientation = screen.orientation as ScreenOrientation & {
                lock?: (type: string) => Promise<void>;
              };
              orientation?.lock?.('landscape')?.catch(() => {});
            } catch {
              // Handled natively on Android via AndroidManifest sensorLandscape
            }
            engineRef.current?.handleStartPress(false);
          }}
          onNewGame={handleNewGame}
          onReplayIntro={() => engineRef.current?.replayCinematic()}
          onSelectCharacter={(c) => {
            setSelectedCharacter(c);
            engineRef.current?.selectCharacter(c);
          }}
          onSelectVehicle={(v) => {
            setSelectedVehicle(v);
            engineRef.current?.selectGarageVehicle(v);
          }}
          onUpdateSettings={handleUpdateSettings}
          onSetTime={(h) => engineRef.current?.setTimeOfDay(h)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />
      )}

      {/* Playing, Cinematic, Pause, and Mission Outcome HUD */}
      {phase !== 'title' && hud && (
        <GameHud
          hud={hud}
          settings={settings}
          user={user}
          onPause={() => {
            engineRef.current?.setPhase('paused');
            engineRef.current?.triggerSave();
          }}
          onResume={() => engineRef.current?.resumeGame()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onNewGame={handleNewGame}
          onSaveNow={() => engineRef.current?.triggerSave()}
          onToggleMute={() => {
            engineRef.current?.toggleMute();
            setSettings((prev) => ({ ...prev, muted: !prev.muted }));
          }}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          onSwitchCharacter={() => engineRef.current?.switchCharacter()}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onToggleVehicle={() => engineRef.current?.tryToggleVehicle()}
          onSkipCinematic={() => engineRef.current?.skipCinematic()}
          onFastTravel={(x, z) => engineRef.current?.fastTravelToLandmark(x, z)}
          onSignIn={handleSignIn}
          onContinueAfterMission={() => engineRef.current?.resumeGame()}
        />
      )}

      {/* Landscape Mobile Touch Controls (auto-shown on touch or toggled in Settings) */}
      {phase === 'playing' && settings.touchEnabled && hud && (
        <TouchControls
          inVehicle={Boolean(hud.inVehicle)}
          scale={settings.touchScale}
          onInput={(p) => engineRef.current?.setMobileInput(p)}
          onCamDrag={(dx, dy) => engineRef.current?.adjustCameraByTouch(dx, dy)}
          onJump={() => engineRef.current?.triggerJump()}
          onInteract={() => engineRef.current?.tryInteract()}
          onToggleVehicle={() => engineRef.current?.tryToggleVehicle()}
          onHorn={() => engineRef.current?.honkHorn()}
          onCameraCycle={() => engineRef.current?.cycleCameraMode()}
        />
      )}

      {/* Forced Landscape Hint for narrow portrait phones */}
      <div className="portrait-guard fixed inset-0 z-50 bg-[#0b1016] text-stone-100 flex-col items-center justify-center p-6 text-center gap-4">
        <Smartphone className="w-12 h-12 text-amber-400 rotate-90" />
        <h2 className="font-display text-2xl tracking-wider text-white">ROTATE TO LANDSCAPE</h2>
        <p className="text-sm text-stone-300 max-w-xs">
          Real Dhaka City is built for full widescreen horizontal gameplay. Please rotate your device.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameShell />
    </ErrorBoundary>
  );
}
