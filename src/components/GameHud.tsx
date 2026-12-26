import { User as FirebaseUser } from 'firebase/auth';
import {
  Pause,
  Volume2,
  VolumeX,
  CloudRain,
  Users,
  Video,
  Car,
  FastForward,
  Save,
  LogIn,
} from 'lucide-react';
import { GameSettings, HudSnapshot } from '../game/types';
import { CHARACTER_PROFILES, VEHICLE_SPECS } from '../game/worldData';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  user: FirebaseUser | null;
  onPause: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onNewGame: () => void;
  onSaveNow: () => void;
  onToggleMute: () => void;
  onCycleWeather: () => void;
  onSwitchCharacter: () => void;
  onCycleCamera: () => void;
  onToggleVehicle: () => void;
  onSkipCinematic: () => void;
  onFastTravel: (x: number, z: number) => void;
  onSignIn: () => void;
  onContinueAfterMission: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  settings,
  user,
  onPause,
  onResume,
  onReturnTitle,
  onNewGame,
  onSaveNow,
  onToggleMute,
  onCycleWeather,
  onSwitchCharacter,
  onCycleCamera,
  onToggleVehicle,
  onSkipCinematic,
  onFastTravel,
  onSignIn,
  onContinueAfterMission,
}: GameHudProps) {
  const bn = settings.language === 'bn';

  // REAL-TIME 3D ENTRY CINEMATIC LETTERBOX
  if (hud.phase === 'cinematic') {
    return (
      <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between">
        {/* Top widescreen letterbox bar */}
        <div className="w-full h-14 md:h-16 bg-black flex items-center justify-between px-6">
          <div className="text-xs font-display tracking-[0.2em] text-amber-400">
            {hud.subtitle?.sceneTitle || 'REAL DHAKA CITY'}
          </div>
          <button
            type="button"
            onClick={onSkipCinematic}
            className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1.5 bg-white/10 hover:bg-amber-500 hover:text-stone-950 border border-white/20 text-xs font-semibold tracking-wider rounded-sm cursor-pointer transition-colors"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{bn ? 'স্কিপ [Esc]' : 'SKIP [Esc]'}</span>
          </button>
        </div>

        {/* Dramatic Hero Entry Card */}
        {hud.cinematicHeroBanner && (
          <div className="flex flex-col items-center justify-center text-center px-4">
            <h1 className="font-display text-5xl md:text-7xl font-bold tracking-[0.14em] text-white hud-text-shadow">
              {hud.cinematicHeroBanner.title}
            </h1>
            <p className="mt-2 font-bn text-lg md:text-xl tracking-wider text-amber-400 hud-text-shadow">
              {hud.cinematicHeroBanner.subtitle}
            </p>
          </div>
        )}

        {/* Bottom widescreen letterbox bar with Bengali + English subtitles & timeline */}
        <div className="w-full bg-black px-6 pt-3 pb-4 flex flex-col items-center gap-2">
          {hud.subtitle && hud.subtitle.textBn && (
            <div className="text-center max-w-3xl">
              {hud.subtitle.speaker && (
                <div className="text-[11px] font-semibold tracking-widest text-amber-400 mb-0.5">
                  {hud.subtitle.speaker}
                </div>
              )}
              <p className="font-bn text-base md:text-lg text-white leading-snug">
                {bn ? hud.subtitle.textBn : hud.subtitle.textEn}
              </p>
              {bn && (
                <p className="text-xs text-stone-400 mt-0.5">{hud.subtitle.textEn}</p>
              )}
            </div>
          )}
          <div className="w-full max-w-2xl h-1 bg-white/15 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-all duration-100"
              style={{ width: `${Math.round(hud.cinematicProgress * 100)}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  // PAUSE MODAL
  if (hud.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4 pointer-events-auto">
        <div className="w-full max-w-sm bg-[#0e1620] border border-white/15 rounded-sm p-6 space-y-5">
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold tracking-widest text-white">
              {bn ? 'বিরতি' : 'PAUSED'}
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              {bn ? hud.districtBn : hud.districtEn} · {formatClock(hud.timeHours)}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center border-y border-white/10 py-3 font-mono-num">
            <div>
              <div className="text-base font-bold text-amber-400">৳{hud.money.toLocaleString()}</div>
              <div className="text-[10px] text-stone-400">{bn ? 'টাকা' : 'CASH'}</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">
                {hud.completedCount}/{hud.totalMissions}
              </div>
              <div className="text-[10px] text-stone-400">{bn ? 'মিশন' : 'STORY'}</div>
            </div>
            <div>
              <div className="text-base font-bold text-emerald-400">{hud.health}%</div>
              <div className="text-[10px] text-stone-400">HP</div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-lg font-bold tracking-wider rounded-sm cursor-pointer"
            >
              {bn ? 'চালিয়ে যান' : 'RESUME'}
            </button>
            <button
              type="button"
              onClick={onSaveNow}
              className="w-full py-2 bg-white/10 hover:bg-white/15 text-stone-100 text-xs font-semibold rounded-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {user
                  ? bn
                    ? 'সেভ ও ক্লাউড সিঙ্ক করুন'
                    : 'Save & Sync to Cloud'
                  : bn
                  ? 'লোকাল সেভ করুন'
                  : 'Save Progress Locally'}
              </span>
            </button>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full py-2 bg-white/5 hover:bg-white/10 border border-white/15 text-stone-200 text-xs rounded-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>{bn ? 'গুগল সাইন ইন (ক্লাউড সেভ)' : 'Sign in with Google'}</span>
              </button>
            )}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onNewGame}
                className="py-2 bg-white/5 hover:bg-white/10 text-xs text-stone-300 rounded-sm cursor-pointer"
              >
                {bn ? 'নতুন গেম' : 'New Game'}
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="py-2 bg-white/5 hover:bg-white/10 text-xs text-stone-300 rounded-sm cursor-pointer"
              >
                {bn ? 'লবি' : 'Title'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MISSION COMPLETE / STORY VICTORY MODAL
  if (hud.phase === 'mission_complete' || hud.phase === 'victory') {
    const isWin = hud.phase === 'victory';
    const m = hud.lastCompletedMission;
    return (
      <div className="fixed inset-0 z-40 bg-black/72 flex items-center justify-center p-4 pointer-events-auto">
        <div className="w-full max-w-md bg-[#0e1620] border border-amber-500/40 rounded-sm p-6 text-center space-y-4">
          <div className="text-xs font-semibold tracking-widest text-amber-400">
            {isWin ? (bn ? 'গল্প সমাপ্ত' : 'STORY COMPLETE') : bn ? 'মিশন সম্পন্ন' : 'MISSION COMPLETE'}
          </div>
          <h2 className="font-display text-3xl font-bold text-white">
            {isWin
              ? bn
                ? 'রিয়েল ঢাকা সিটি বিজয়!'
                : 'DHAKA STANDS WITH YOU'
              : m
              ? bn
                ? m.titleBn
                : m.titleEn
              : 'Mission Done'}
          </h2>
          {m && (
            <p className="font-bn text-sm text-stone-300 leading-relaxed">
              {bn ? m.dialogueBn[0] : m.dialogueEn[0]}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 border-y border-white/10 py-3 font-mono-num">
            <div>
              <div className="text-xl font-bold text-emerald-400">+৳{hud.lastRewardCash.toLocaleString()}</div>
              <div className="text-[10px] text-stone-400">{bn ? 'পুরস্কার' : 'REWARD'}</div>
            </div>
            <div>
              <div className="text-xl font-bold text-amber-400">৳{hud.money.toLocaleString()}</div>
              <div className="text-[10px] text-stone-400">{bn ? 'মোট টাকা' : 'TOTAL CASH'}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={isWin ? onReturnTitle : onContinueAfterMission}
            className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-lg font-bold tracking-wider rounded-sm cursor-pointer"
          >
            {isWin ? (bn ? 'ফ্রি রোম / লবি' : 'RETURN TO LOBBY') : bn ? 'পরবর্তী মিশন' : 'CONTINUE'}
          </button>
        </div>
      </div>
    );
  }

  // PLAYING HUD — >= 85% unobstructed center, zero backdrop-filter!
  const charName = bn ? CHARACTER_PROFILES[hud.character].nameBn : CHARACTER_PROFILES[hud.character].nameEn;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3.5 md:p-5">
      {/* TOP BAR: Minimap (Left) | Active Mission Strip (Center) | Compact Utility Buttons (Right) */}
      <div className="flex items-start justify-between gap-4">
        <Minimap hud={hud} lang={settings.language} onFastTravel={onFastTravel} />

        {/* Mission objective & clock */}
        <div className="hidden sm:flex flex-col items-center text-center max-w-md bg-[#0a1017]/80 border border-white/10 px-4 py-1.5 rounded-sm">
          {hud.activeMission && (
            <>
              <div className="text-[11px] font-semibold tracking-wider text-amber-400">
                {bn ? hud.activeMission.titleBn : hud.activeMission.titleEn}
              </div>
              <div className="text-xs text-stone-100 mt-0.5">
                {bn ? hud.activeMission.objectiveBn : hud.activeMission.objectiveEn}
              </div>
            </>
          )}
          <div className="text-[10px] font-mono-num text-stone-300/90 mt-0.5">
            {formatClock(hud.timeHours)} · {hud.weather.replace('_', ' ')} ·{' '}
            {hud.saveStatus === 'synced' ? 'CLOUD' : hud.saveStatus === 'saved' ? 'SAVED' : 'LOCAL'}
          </div>
        </div>

        {/* Right utility buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSwitchCharacter();
            }}
            aria-label="Switch character [C]"
            className="w-9 h-9 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm flex items-center justify-center text-stone-100 cursor-pointer"
          >
            <Users className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleCamera();
            }}
            aria-label="Cycle camera [V]"
            className="w-9 h-9 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm flex items-center justify-center text-stone-100 cursor-pointer"
          >
            <Video className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onCycleWeather();
            }}
            aria-label="Cycle weather"
            className="w-9 h-9 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm flex items-center justify-center text-stone-100 cursor-pointer"
          >
            <CloudRain className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label="Mute or unmute audio [M]"
            className="w-9 h-9 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm flex items-center justify-center text-stone-100 cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause game [P]"
            className="w-9 h-9 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm flex items-center justify-center text-stone-100 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Dialogue Subtitle */}
      {hud.subtitle && hud.subtitle.textBn && (
        <div className="self-center max-w-xl bg-[#0b1219]/88 border border-amber-500/35 px-4 py-2 rounded-sm text-center">
          <div className="text-[10px] font-semibold tracking-wider text-amber-400">{hud.subtitle.speaker}</div>
          <div className="font-bn text-sm text-white">{bn ? hud.subtitle.textBn : hud.subtitle.textEn}</div>
        </div>
      )}

      {/* BOTTOM BAR: Status Cluster (Left) | Prompt (Center) | Speedometer / Vehicle Action (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Vitality & Cash cluster */}
        <div className="w-44 md:w-52 space-y-1.5">
          <div className="flex items-baseline justify-between hud-text-shadow">
            <span className="text-xs font-semibold text-stone-100">{charName}</span>
            <span className="font-mono-num text-sm font-bold text-amber-400">৳{hud.money.toLocaleString()}</span>
          </div>
          <div className="h-2 bg-[#0b1219]/85 border border-white/15 overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all duration-150" style={{ width: `${hud.health}%` }} />
          </div>
          <div className="h-1.5 bg-[#0b1219]/85 border border-white/15 overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${hud.stamina}%` }} />
          </div>
        </div>

        {/* Context Prompt */}
        {hud.interactionPrompt && (
          <div className="pointer-events-auto flex items-center gap-2 bg-[#0d151e]/92 border border-amber-500/50 px-3.5 py-2 rounded-sm text-xs text-stone-100">
            <span className="px-1.5 py-0.5 bg-amber-500 text-stone-950 font-mono-num font-bold text-[11px] rounded-sm">
              {hud.interactionPrompt.key}
            </span>
            <span>{bn ? hud.interactionPrompt.labelBn : hud.interactionPrompt.labelEn}</span>
          </div>
        )}

        {/* Vehicle Dashboard OR Quick Drive Button */}
        <div className="flex items-end gap-2">
          {hud.inVehicle ? (
            <div className="text-right hud-text-shadow pr-1">
              <div className="flex items-baseline justify-end gap-1.5 font-mono-num">
                <span className="font-display text-4xl font-bold text-white leading-none hud-stroke">
                  {hud.speedKmh}
                </span>
                <span className="text-xs text-amber-400 font-semibold">KM/H</span>
              </div>
              <div className="text-[11px] text-stone-300 mt-0.5">
                {bn ? VEHICLE_SPECS[hud.inVehicle].nameBn : VEHICLE_SPECS[hud.inVehicle].nameEn} · G{hud.gearLabel}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleVehicle}
              className="pointer-events-auto hidden md:flex items-center gap-2 px-3 py-2 bg-[#0d151e]/85 hover:bg-[#192636] border border-white/15 rounded-sm text-xs text-stone-100 cursor-pointer"
            >
              <Car className="w-4 h-4 text-amber-400" />
              <span>{bn ? 'গাড়ি [F]' : 'Drive [F]'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
