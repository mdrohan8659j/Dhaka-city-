import { User as FirebaseUser } from 'firebase/auth';
import {
  Play,
  Users,
  Car,
  Settings,
  ArrowLeft,
  Volume2,
  VolumeX,
  RotateCcw,
  LogIn,
  LogOut,
  Check,
} from 'lucide-react';
import {
  CharacterId,
  GameSettings,
  GraphicsPreset,
  LobbyPanel,
  VehicleType,
  WeatherType,
} from '../game/types';
import { CHARACTER_PROFILES, VEHICLE_SPECS } from '../game/worldData';

interface LobbyOverlayProps {
  panel: LobbyPanel;
  hasExistingSave: boolean;
  cinematicCompleted: boolean;
  selectedCharacter: CharacterId;
  selectedVehicle: VehicleType;
  settings: GameSettings;
  timeHours: number;
  user: FirebaseUser | null;
  authBusy: boolean;
  authError: string | null;
  onSetPanel: (p: LobbyPanel) => void;
  onStart: () => void;
  onNewGame: () => void;
  onReplayIntro: () => void;
  onSelectCharacter: (c: CharacterId) => void;
  onSelectVehicle: (v: VehicleType) => void;
  onUpdateSettings: (s: GameSettings) => void;
  onSetTime: (h: number) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const VEHICLE_LIST: VehicleType[] = [
  'sedan',
  'cng',
  'rickshaw',
  'bus',
  'motorbike',
  'taxi',
  'police',
  'ambulance',
  'truck',
];

const WEATHER_OPTIONS: { id: WeatherType; en: string; bn: string }[] = [
  { id: 'sunny', en: 'Sunny', bn: 'রোদেলা' },
  { id: 'cloudy', en: 'Cloudy', bn: 'মেঘলা' },
  { id: 'light_rain', en: 'Light Rain', bn: 'হালকা বৃষ্টি' },
  { id: 'heavy_rain', en: 'Heavy Rain', bn: 'ভারী বৃষ্টি' },
  { id: 'thunderstorm', en: 'Thunderstorm', bn: 'ঝড় ও বজ্রপাত' },
  { id: 'fog', en: 'Fog', bn: 'কুয়াশা' },
];

export function LobbyOverlay({
  panel,
  hasExistingSave,
  cinematicCompleted,
  selectedCharacter,
  selectedVehicle,
  settings,
  timeHours,
  user,
  authBusy,
  authError,
  onSetPanel,
  onStart,
  onNewGame,
  onReplayIntro,
  onSelectCharacter,
  onSelectVehicle,
  onUpdateSettings,
  onSetTime,
  onSignIn,
  onSignOut,
}: LobbyOverlayProps) {
  const bn = settings.language === 'bn';

  // Main 3D Lobby Screen — asymmetric left composition leaving the right/center 3D Dhaka vista clear
  if (panel === 'main') {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
        {/* Subtle dark gradient scrim ONLY on the left edge for crisp contrast */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(8,12,18,0.84) 0%, rgba(8,12,18,0.45) 38%, rgba(8,12,18,0.0) 68%)',
          }}
        />

        {/* Top row: Account status / Google Sign-In button */}
        <div className="relative flex items-center justify-between">
          <div className="text-xs font-medium tracking-wider text-stone-300/90 hud-text-shadow">
            {bn ? 'বাংলাদেশ · ঢাকা ওপেন-ওয়ার্ল্ড' : 'BANGLADESH · DHAKA OPEN WORLD'}
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            {user ? (
              <div className="flex items-center gap-2 bg-[#0d141d]/88 border border-white/15 px-3 py-1.5 rounded-sm text-xs">
                <span className="text-stone-200 max-w-[140px] truncate">{user.displayName || user.email}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  aria-label="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="flex items-center gap-2 bg-[#0d141d]/88 border border-white/20 hover:border-amber-400/60 px-3 py-1.5 rounded-sm text-xs font-medium text-stone-100 cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>{authBusy ? (bn ? 'অপেক্ষা করুন...' : 'Signing in...') : bn ? 'গুগল সাইন ইন' : 'Google Sign-In'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Center-Left Brand Lockup + Primary Lobby Actions */}
        <div className="relative max-w-md space-y-6">
          {/* Bespoke inline SVG Title Emblem */}
          <svg viewBox="0 0 420 118" className="w-72 md:w-96 drop-shadow-[0_6px_22px_rgba(0,0,0,0.85)]" aria-label="Real Dhaka City">
            <rect x="0" y="10" width="46" height="5" fill="#15803d" />
            <circle cx="58" cy="12.5" r="5" fill="#dc2626" />
            <text
              x="0"
              y="62"
              fill="#f8fafc"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="58"
              letterSpacing="2"
            >
              REAL DHAKA
            </text>
            <text
              x="0"
              y="102"
              fill="#f59e0b"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="40"
              letterSpacing="6"
            >
              CITY
            </text>
            <text
              x="110"
              y="98"
              fill="#e7e5e4"
              fontFamily="Hind Siliguri, sans-serif"
              fontWeight="500"
              fontSize="16"
            >
              তোমার শহর · তোমার জীবন · তোমার গল্প
            </text>
          </svg>

          <div className="pointer-events-auto flex flex-col items-start gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-60 flex items-center justify-center gap-3 px-7 py-3.5 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-display text-xl font-bold tracking-widest rounded-sm shadow-xl cursor-pointer transition-colors"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>
                {cinematicCompleted && hasExistingSave
                  ? bn
                    ? 'চালিয়ে যান'
                    : 'CONTINUE'
                  : bn
                  ? 'শুরু করুন'
                  : 'START'}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onSetPanel('character')}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#0e1620]/90 hover:bg-[#182433] border border-white/15 text-stone-100 text-xs font-semibold tracking-wider rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-amber-400" />
                <span>{bn ? 'চরিত্র' : 'CHARACTER'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetPanel('garage')}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#0e1620]/90 hover:bg-[#182433] border border-white/15 text-stone-100 text-xs font-semibold tracking-wider rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Car className="w-4 h-4 text-amber-400" />
                <span>{bn ? 'গ্যারেজ' : 'GARAGE'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSetPanel('settings')}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#0e1620]/90 hover:bg-[#182433] border border-white/15 text-stone-100 text-xs font-semibold tracking-wider rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-amber-400" />
                <span>{bn ? 'সেটিংস' : 'SETTINGS'}</span>
              </button>
            </div>
            {authError && <p className="text-xs text-red-400">{authError}</p>}
          </div>
        </div>

        {/* Bottom flat control hint line */}
        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300/85 hud-text-shadow">
          <span>
            {bn
              ? 'WASD চলাচল · F গাড়ি চালান · C চরিত্র বদল · H হর্ন · V ক্যামেরা · Esc বিরতি'
              : 'WASD Move · F Drive · C Switch · H Horn · V Camera · Esc Pause'}
          </span>
          <span className="font-mono-num text-stone-400">
            {CHARACTER_PROFILES[selectedCharacter].nameEn} · {VEHICLE_SPECS[selectedVehicle].nameEn}
          </span>
        </div>
      </div>
    );
  }

  // CHARACTER SELECT PANEL
  if (panel === 'character') {
    const activeProfile = CHARACTER_PROFILES[selectedCharacter];
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-8">
        <div className="pointer-events-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSetPanel('main')}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#0d141d]/90 border border-white/15 text-stone-100 text-xs font-semibold rounded-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{bn ? 'লবিতে ফিরুন' : 'BACK'}</span>
          </button>
          <div className="font-display text-2xl tracking-wider text-amber-400 hud-text-shadow">
            {bn ? 'প্রধান চরিত্র নির্বাচন' : 'PROTAGONISTS'}
          </div>
        </div>

        <div className="pointer-events-auto max-w-md bg-[#0d141d]/92 border border-white/15 rounded-sm p-5 space-y-4">
          <div className="flex gap-2">
            {(['arafat', 'rafi'] as CharacterId[]).map((cid) => (
              <button
                key={cid}
                type="button"
                onClick={() => onSelectCharacter(cid)}
                className={`flex-1 py-2.5 text-xs font-semibold tracking-wider rounded-sm cursor-pointer border ${
                  selectedCharacter === cid
                    ? 'bg-amber-500 text-stone-950 border-amber-400'
                    : 'bg-white/5 text-stone-200 border-white/15 hover:bg-white/10'
                }`}
              >
                {bn ? CHARACTER_PROFILES[cid].nameBn : CHARACTER_PROFILES[cid].nameEn}
              </button>
            ))}
          </div>
          <div>
            <h2 className="font-display text-2xl text-white">
              {bn ? activeProfile.nameBn : activeProfile.nameEn}
            </h2>
            <p className="text-xs text-amber-400 mt-0.5">
              {bn ? activeProfile.roleBn : activeProfile.roleEn}
            </p>
            <p className="text-xs text-stone-300 mt-2 leading-relaxed">
              {bn ? activeProfile.bioBn : activeProfile.bioEn}
            </p>
          </div>
          <div className="space-y-2 pt-1">
            {[
              { label: bn ? 'শক্তি (Stamina)' : 'Stamina', val: activeProfile.stats.stamina },
              { label: bn ? 'ড্রাইভিং (Driving)' : 'Driving', val: activeProfile.stats.driving },
              { label: bn ? 'সাহস (Strength)' : 'Strength', val: activeProfile.stats.strength },
            ].map((st) => (
              <div key={st.label} className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-300">
                  <span>{st.label}</span>
                  <span className="font-mono-num">{st.val}</span>
                </div>
                <div className="h-1.5 bg-white/10 overflow-hidden">
                  <div className="h-full bg-amber-500" style={{ width: `${st.val}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-stone-400">
            {bn ? 'ঘোরাতে মাউস/আঙুল টেনে ড্র্যাগ করুন।' : 'Drag across screen to rotate character preview.'}
          </p>
        </div>
      </div>
    );
  }

  // GARAGE VEHICLE SELECT PANEL
  if (panel === 'garage') {
    const vSpec = VEHICLE_SPECS[selectedVehicle];
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-8">
        <div className="pointer-events-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSetPanel('main')}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#0d141d]/90 border border-white/15 text-stone-100 text-xs font-semibold rounded-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{bn ? 'লবিতে ফিরুন' : 'BACK'}</span>
          </button>
          <div className="font-display text-2xl tracking-wider text-amber-400 hud-text-shadow">
            {bn ? 'ঢাকা গ্যারেজ' : 'DHAKA GARAGE'}
          </div>
        </div>

        <div className="pointer-events-auto w-full max-w-2xl bg-[#0d141d]/92 border border-white/15 rounded-sm p-4 space-y-3">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-white">
                {bn ? vSpec.nameBn : vSpec.nameEn}
              </h2>
              <p className="text-xs text-stone-300 mt-0.5">{bn ? vSpec.descBn : vSpec.descEn}</p>
            </div>
            <div className="text-right font-mono-num shrink-0">
              <div className="text-lg font-bold text-amber-400">{Math.round(vSpec.maxSpeed * 3.1)} km/h</div>
              <div className="text-[10px] text-stone-400">{bn ? 'সর্বোচ্চ গতি' : 'TOP SPEED'}</div>
            </div>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-1.5">
            {VEHICLE_LIST.map((vid) => {
              const s = VEHICLE_SPECS[vid];
              const active = selectedVehicle === vid;
              return (
                <button
                  key={vid}
                  type="button"
                  onClick={() => onSelectVehicle(vid)}
                  className={`px-2 py-2 text-[11px] font-medium rounded-sm border cursor-pointer truncate ${
                    active
                      ? 'bg-amber-500 text-stone-950 border-amber-400 font-semibold'
                      : 'bg-white/5 text-stone-200 border-white/10 hover:bg-white/10'
                  }`}
                >
                  {vid.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // SETTINGS PANEL
  return (
    <div className="fixed inset-0 z-30 bg-black/70 flex items-center justify-center p-4 pointer-events-auto">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#0e1620] border border-white/15 rounded-sm p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="font-display text-2xl tracking-wider text-amber-400">
            {bn ? 'সেটিংস ও গ্রাফিক্স' : 'SETTINGS & GRAPHICS'}
          </h2>
          <button
            type="button"
            onClick={() => onSetPanel('main')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/15 text-xs rounded-sm cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{bn ? 'ঠিক আছে' : 'Done'}</span>
          </button>
        </div>

        {/* Language */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-stone-200">{bn ? 'ভাষা (Language)' : 'Language'}</span>
          <div className="flex gap-1.5">
            {(['bn', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, language: l })}
                className={`px-3 py-1.5 text-xs rounded-sm cursor-pointer border ${
                  settings.language === l
                    ? 'bg-amber-500 text-stone-950 border-amber-400 font-semibold'
                    : 'bg-white/5 text-stone-200 border-white/10'
                }`}
              >
                {l === 'bn' ? 'বাংলা' : 'English'}
              </button>
            ))}
          </div>
        </div>

        {/* Graphics Presets */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-stone-200">
            {bn ? 'গ্রাফিক্স কোয়ালিটি' : 'Graphics Quality'}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, graphics: g })}
                className={`py-2 text-xs uppercase font-semibold rounded-sm cursor-pointer border ${
                  settings.graphics === g
                    ? 'bg-amber-500 text-stone-950 border-amber-400'
                    : 'bg-white/5 text-stone-200 border-white/10'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Time of Day */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-stone-200">
            <span>{bn ? 'দিনের সময় (24 ঘণ্টা)' : 'Time of Day (24h)'}</span>
            <span className="font-mono-num text-amber-400">
              {String(Math.floor(timeHours)).padStart(2, '0')}:
              {String(Math.floor((timeHours % 1) * 60)).padStart(2, '0')}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={23.9}
            step={0.2}
            value={timeHours}
            onChange={(e) => onSetTime(Number(e.target.value))}
            className="w-full dhaka-slider"
          />
        </div>

        {/* Weather */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-stone-200">{bn ? 'আবহাওয়া' : 'Weather'}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {WEATHER_OPTIONS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, weather: w.id })}
                className={`py-1.5 px-2 text-xs rounded-sm cursor-pointer border ${
                  settings.weather === w.id
                    ? 'bg-amber-500 text-stone-950 border-amber-400 font-semibold'
                    : 'bg-white/5 text-stone-200 border-white/10'
                }`}
              >
                {bn ? w.bn : w.en}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Touch + Audio + Sensitivity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
            className="flex items-center justify-center gap-2 py-2 bg-white/5 hover:bg-white/10 border border-white/15 rounded-sm text-xs cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            <span>{settings.muted ? (bn ? 'শব্দ বন্ধ' : 'Audio Muted') : bn ? 'শব্দ চালু' : 'Audio On'}</span>
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ ...settings, touchEnabled: !settings.touchEnabled })}
            className={`py-2 rounded-sm text-xs border cursor-pointer ${
              settings.touchEnabled
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-white/5 border-white/15 text-stone-200'
            }`}
          >
            {bn ? 'মোবাইল টাচ কন্ট্রোল: ' : 'Touch Controls: '}
            {settings.touchEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-stone-300">
            <span>{bn ? 'ক্যামেরা সেনসিটিভিটি' : 'Camera Sensitivity'}</span>
            <span className="font-mono-num">{settings.cameraSensitivity.toFixed(1)}x</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.0}
            step={0.1}
            value={settings.cameraSensitivity}
            onChange={(e) => onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })}
            className="w-full dhaka-slider"
          />
        </div>

        {/* Intro Replay & New Game */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onReplayIntro}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/15 text-xs font-medium rounded-sm cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-amber-400" />
            <span>{bn ? 'ইন্ট্রো সিনেম্যাটিক দেখুন' : 'Replay Intro Cinematic'}</span>
          </button>
          <button
            type="button"
            onClick={onNewGame}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-red-900/50 hover:bg-red-800/60 border border-red-500/40 text-xs font-medium rounded-sm cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন গেম (New Game)' : 'New Game'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
