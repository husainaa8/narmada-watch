import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  Download,
  Droplets,
  MapPin,
  Users,
} from 'lucide-react';
import {
  classifyWaterQuality,
  type CleanupDrive,
  type LeaderboardEntry,
  type MonitoringStation,
  type PollutionHotspot,
  type RiverStretch,
  type WasteOrder,
  type WasteProduct,
} from '../types/narmada';
import {
  NARMADA_BATHING_GHATS,
  buildSeasonalComparisons,
} from '../data/narmadaBaseline';

interface WebsiteHomeProps {
  stations: MonitoringStation[];
  hotspots: PollutionHotspot[];
  drives: CleanupDrive[];
  leaderboard: LeaderboardEntry[];
  wasteProducts: WasteProduct[];
  wasteOrders: WasteOrder[];
  onNavigateTab: (
    tab: 'map' | 'hotspots' | 'drives' | 'waste' | 'leaderboard' | 'progress'
  ) => void;
  onOpenMapSubView: (subView: 'observatory' | 'stations' | 'ghats') => void;
  onOpenReportModal: () => void;
  onOpenGuide: () => void;
  onStartPointers: () => void;
  onExportFullReport: () => void;
}

const STRETCH_META: {
  stretch: RiverStretch;
  kmSpan: string;
  landmarks: string;
}[] = [
  {
    stretch: 'Upper Basin',
    kmSpan: '0 – 300 km',
    landmarks: 'Amarkantak, Dindori, Mandla',
  },
  {
    stretch: 'Central MP',
    kmSpan: '301 – 700 km',
    landmarks: 'Jabalpur, Bhedaghat, Narmadapuram',
  },
  {
    stretch: 'Nimar & Malwa',
    kmSpan: '701 – 1,050 km',
    landmarks: 'Omkareshwar, Maheshwar, Barwani',
  },
  {
    stretch: 'Lower Estuary',
    kmSpan: '1,051 – 1,312 km',
    landmarks: 'Kevadia, Bharuch, Arabian Sea',
  },
];

export const WebsiteHome: React.FC<WebsiteHomeProps> = ({
  stations,
  hotspots,
  drives,
  leaderboard,
  wasteProducts,
  wasteOrders,
  onNavigateTab,
  onOpenMapSubView,
  onOpenReportModal,
  onOpenGuide,
  onStartPointers,
  onExportFullReport,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [opsImgError, setOpsImgError] = useState<{
    ghat: boolean;
    sampling: boolean;
  }>({ ghat: false, sampling: false });

  // Partner / Local Chapter Inquiry Form State
  const [orgName, setOrgName] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [stretch, setStretch] = useState<RiverStretch>('Central MP');
  const [focus, setFocus] = useState('Ghat Cleanup Drives');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingForm, setSubmittingForm] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<{
    id: string;
    organization: string;
    stretch: string;
  } | null>(null);

  const criticalCount = hotspots.filter(
    (h) => h.severity === 'Critical' && h.status !== 'Remediated'
  ).length;

  const meanDo =
    stations.length > 0
      ? stations.reduce((acc, s) => acc + s.dissolvedOxygen, 0) / stations.length
      : 0;

  const totalWasteRecovered = drives.reduce(
    (acc, d) => acc + d.collectedWasteKg,
    0
  );

  const totalVolunteers = drives.reduce((acc, d) => acc + d.volunteerCount, 0);

  const topHotspots = useMemo(
    () => [...hotspots].sort((a, b) => b.riskScore - a.riskScore).slice(0, 3),
    [hotspots]
  );

  const nextDrive = useMemo(
    () => drives.find((d) => d.status !== 'Completed') || drives[0],
    [drives]
  );

  const topStewards = useMemo(
    () =>
      [...leaderboard]
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 3),
    [leaderboard]
  );

  const stretchStats = useMemo(() => {
    return STRETCH_META.map((meta) => {
      const stretchStations = stations.filter((s) => s.stretch === meta.stretch);
      const stretchHotspots = hotspots.filter(
        (h) => h.stretch === meta.stretch && h.status !== 'Remediated'
      );
      const stretchDrives = drives.filter(
        (d) => d.stretch === meta.stretch && d.status !== 'Completed'
      );
      const avgDo =
        stretchStations.length > 0
          ? stretchStations.reduce((acc, s) => acc + s.dissolvedOxygen, 0) /
            stretchStations.length
          : 0;
      return {
        ...meta,
        stationCount: stretchStations.length,
        avgDo,
        activeHotspots: stretchHotspots.length,
        activeDrives: stretchDrives.length,
      };
    });
  }, [stations, hotspots, drives]);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const org = orgName.trim();
    const em = email.trim();
    const ct = city.trim();
    const msg = message.trim();

    if (org.length < 2) {
      setFormError('Enter your chapter, college, or organization name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      setFormError('Enter a valid coordinator email address.');
      return;
    }
    if (ct.length < 2) {
      setFormError('Enter your city or ghat town.');
      return;
    }
    if (msg.length < 10) {
      setFormError('Include a short note on the ghat stretch or activity planned.');
      return;
    }

    setSubmittingForm(true);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization: org,
          email: em,
          city: ct,
          stretch,
          focus,
          message: msg,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Could not submit chapter inquiry.');
      }
      setSubmittedRef({ id: data.id, organization: org, stretch });
      setOrgName('');
      setEmail('');
      setCity('');
      setMessage('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to send inquiry.'
      );
    } finally {
      setSubmittingForm(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* 1. Hero Statement + 4-Column Live Basin KPI Strip */}
      <div className="space-y-4">
        <section className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[420px] lg:min-h-[460px] flex items-end">
          {!heroImgError ? (
            <img
              src="/src/assets/images/narmada_bhedaghat_aerial_1796707786804.jpg"
              alt="Aerial view of the Narmada River flowing through marble gorges at Bhedaghat"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-teal-900 via-slate-900 to-slate-800" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-900/75 to-slate-900/35" />

          <div className="relative z-10 p-6 sm:p-10 lg:p-12 max-w-3xl space-y-5 text-white">
            <div className="text-xs font-mono text-teal-200 tracking-wide">
              Amarkantak to Bharuch · 1,312 km Public River Observatory
            </div>

            <h1 className="font-display text-[clamp(2.15rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-balance">
              Protect the Narmada from source to estuary
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
              Track water quality across ten monitoring stations, document pollution hotspots with field photos and automatic GPS coordinates, and organize weighed ghat cleanup drives.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenReportModal}
                className="min-h-[44px] px-5 py-2.5 text-sm font-medium bg-teal-600 hover:bg-teal-500 text-white rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Camera className="w-4 h-4" />
                Report Pollution Incident
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('map')}
                className="min-h-[44px] px-4 py-2.5 text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/25 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                Explore Basin Map
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenGuide}
                className="min-h-[44px] px-3 py-2 text-sm font-medium text-teal-100 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4" />
                Usage Guide
              </button>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Live KPI Strip */}
        <section
          aria-label="Live basin metrics"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">Monitored Corridor</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              1,312{' '}
              <span className="text-xs font-sans font-normal text-slate-500">
                km · {stations.length} stations
              </span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">Critical Hotspots</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-rose-700 mt-1">
              {criticalCount}{' '}
              <span className="text-xs font-sans font-normal text-slate-500">
                of {hotspots.length} active flags
              </span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">Mean Basin Dissolved O₂</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {meanDo.toFixed(2)}{' '}
              <span className="text-xs font-mono text-slate-400">mg/L</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs text-slate-500">Weighed Waste Diverted</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-teal-800 mt-1">
              {totalWasteRecovered.toLocaleString()}{' '}
              <span className="text-xs font-sans font-normal text-slate-500">
                kg · {totalVolunteers} volunteers
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 2. Core Platform Capabilities — Asymmetric Bento */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              How citizen river monitoring works
            </h2>
            <p className="text-sm text-slate-600">
              Every field report, water sample, and ghat cleanup feeds directly into a shared public record across Madhya Pradesh, Maharashtra, and Gujarat.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartPointers}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            Launch Interactive Pointers
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Capability 01 (Wide Marquee) */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="text-xs font-mono text-teal-800">
                01. Photo &amp; GPS Incident Reporting
              </div>
              <h3 className="text-xl font-semibold text-slate-900">
                Document discharge pipes, foam, and riverbank dumping
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Mobile reporting captures your GPS coordinates and meter accuracy automatically, compresses field photography before upload, and calculates a risk index from dissolved oxygen, pH, and turbidity.
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {topHotspots.map((hs) => (
                <div
                  key={hs.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      {hs.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {hs.locationName} · km{' '}
                      <span className="font-mono tabular-nums">
                        {hs.riverKm}
                      </span>{' '}
                      · {hs.sourceType}
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-700 shrink-0">
                    <span
                      className={
                        hs.severity === 'Critical'
                          ? 'text-rose-700 font-semibold'
                          : hs.severity === 'High'
                          ? 'text-amber-700 font-semibold'
                          : 'text-sky-700 font-semibold'
                      }
                    >
                      {hs.severity}
                    </span>{' '}
                    · Risk {hs.riskScore}/100
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('hotspots')}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Inspect All Hotspots
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                +25 pts per report · +10 pts to corroborate
              </span>
            </div>
          </div>

          {/* Capability 02 */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="text-xs font-mono text-teal-800">
                02. Basin Map &amp; CPCB Water Telemetry
              </div>
              <h3 className="text-xl font-semibold text-slate-900">
                Track river health across ten stations
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compare clean headwaters at Amarkantak against urban sewage zones in Jabalpur and industrial stretches near Bharuch using Class A–D benchmarks.
              </p>
            </div>

            <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
              {stations.slice(0, 4).map((st) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-3 py-1 border-b border-slate-100 last:border-b-0"
                >
                  <div>
                    <div className="font-medium text-slate-900">{st.name}</div>
                    <div className="text-slate-500">
                      {st.city} · km {st.riverKm}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-semibold text-slate-900">
                      DO {st.dissolvedOxygen.toFixed(1)} mg/L
                    </div>
                    <div className="text-slate-500">
                      BOD {st.bod.toFixed(1)} · pH {st.ph.toFixed(1)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigateTab('map')}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Droplets className="w-3.5 h-3.5" />
                Open Interactive Map
              </button>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                +15 pts per reading
              </span>
            </div>
          </div>

          {/* Capability 03 */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <div className="text-xs font-mono text-teal-800">
                03. Coordinated Ghat Cleanup Drives
              </div>
              <h3 className="text-xl font-semibold text-slate-900">
                Turn flagged hotspots into measurable cleanups
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Volunteers select dedicated roles—shoreline sweep, water sampling, or waste weigh-in—and log kilograms weighed on site via hanging scales or municipal slips.
              </p>
            </div>

            {nextDrive && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2">
                <div className="text-xs text-slate-500">
                  Next Basin Action · {nextDrive.stretch}
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  {nextDrive.title}
                </div>
                <div className="text-xs text-slate-600">
                  {nextDrive.ghatName} · {nextDrive.scheduledDate}
                </div>
                <div className="text-xs font-mono tabular-nums text-teal-800 pt-1">
                  Target {nextDrive.targetWasteKg} kg ·{' '}
                  {nextDrive.volunteerCount}/{nextDrive.maxVolunteers}{' '}
                  volunteers joined
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('drives')}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                Browse Cleanup Drives
              </button>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                +10 pts signup · +2 pts/kg
              </span>
            </div>
          </div>

          {/* Documentary Field Photography Split */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 items-stretch min-h-[280px]">
            <div className="relative overflow-hidden border-b sm:border-b-0 sm:border-r border-slate-200 min-h-[220px]">
              {!opsImgError.ghat ? (
                <img
                  src="/src/assets/images/narmada_ghat_cleanup_1796707787640.jpg"
                  alt="Citizen volunteers clearing plastic waste along sandstone ghat steps beside the Narmada River"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setOpsImgError((s) => ({ ...s, ghat: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex items-center justify-center p-6 text-xs text-slate-500">
                  Shoreline Ghat Cleanup Operations
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white space-y-0.5">
                <div className="text-xs font-mono text-teal-200">
                  Field Cleanups
                </div>
                <div className="text-sm font-medium">
                  Sorted plastic &amp; floral waste recovery at river ghats
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden min-h-[220px]">
              {!opsImgError.sampling ? (
                <img
                  src="/src/assets/images/narmada_water_sampling_1796707789291.jpg"
                  alt="Field hydrologist measuring dissolved oxygen in a Narmada River water sample"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setOpsImgError((s) => ({ ...s, sampling: true }))
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex items-center justify-center p-6 text-xs text-slate-500">
                  Citizen Water Quality Sampling
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 text-white space-y-0.5">
                <div className="text-xs font-mono text-teal-200">
                  Citizen Water Audits
                </div>
                <div className="text-sm font-medium">
                  Upstream and downstream DO, BOD &amp; turbidity logging
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Basin Stretches Coverage */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-slate-900">
              Four river stretches under active observation
            </h2>
            <p className="text-sm text-slate-600">
              Live station dissolved oxygen, open pollution alerts, and scheduled cleanups grouped from headwaters to estuary.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('map')}
            className="text-xs font-medium text-teal-800 hover:text-teal-950 inline-flex items-center gap-1 whitespace-nowrap"
          >
            View full corridor map
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border border-slate-200 rounded-xl">
          {stretchStats.map((st) => (
            <div key={st.stretch} className="p-4 space-y-3">
              <div className="space-y-0.5">
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  {st.kmSpan}
                </div>
                <div className="text-base font-semibold text-slate-900">
                  {st.stretch}
                </div>
                <div className="text-xs text-slate-500">{st.landmarks}</div>
              </div>

              <div className="space-y-1 pt-2 border-t border-slate-100 text-xs font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Mean DO</span>
                  <span className="font-semibold text-slate-900">
                    {st.avgDo.toFixed(1)} mg/L
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Open Hotspots</span>
                  <span className="font-semibold text-rose-700">
                    {st.activeHotspots}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-500">Active Drives</span>
                  <span className="font-semibold text-teal-800">
                    {st.activeDrives}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3B. Seasonal Comparisons, Bathing Ghats & Open Data Export */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs font-mono text-teal-800">
              Seasonal Hydrological Shifts
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Pre-Monsoon, Monsoon &amp; Post-Monsoon trends
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Summer low-flow elevates organic BOD concentration, monsoon discharge spikes turbidity from runoff, and winter stabilization restores dissolved oxygen along bathing corridors.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-b border-slate-200 py-3.5 text-xs font-mono tabular-nums">
            {(() => {
              const rows = buildSeasonalComparisons(stations);
              const n = Math.max(1, rows.length);
              const preDo =
                rows.reduce((a, r) => a + r.preMonsoon.dissolvedOxygen, 0) / n;
              const monTurb =
                rows.reduce((a, r) => a + r.monsoon.turbidityNtu, 0) / n;
              const postDo =
                rows.reduce((a, r) => a + r.postMonsoon.dissolvedOxygen, 0) / n;
              return (
                <>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">
                      Summer DO
                    </div>
                    <div className="text-base font-semibold text-amber-800">
                      {preDo.toFixed(1)} mg/L
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">
                      Monsoon Turbidity
                    </div>
                    <div className="text-base font-semibold text-sky-800">
                      {Math.round(monTurb)} NTU
                    </div>
                  </div>
                  <div>
                    <div className="font-sans text-[11px] text-slate-500">
                      Winter DO
                    </div>
                    <div className="text-base font-semibold text-teal-800">
                      {postDo.toFixed(1)} mg/L
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenMapSubView('stations')}
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Compare Seasonal Metrics
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onExportFullReport}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Full Basin JSON
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs font-mono text-teal-800">
              Bathing Ghats Directory
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Live safety advisories for major river ghats
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Check CPCB bathing water suitability, step access conditions, safety chains, and on-site amenities before pilgrimage gatherings or cleanups.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200 text-xs">
            {[
              NARMADA_BATHING_GHATS[0],
              NARMADA_BATHING_GHATS[2],
              NARMADA_BATHING_GHATS[4],
            ]
              .filter(Boolean)
              .map((g) => {
                const st = stations.find((s) => s.id === g.linkedStationId);
                const q = st
                  ? classifyWaterQuality(
                      st.dissolvedOxygen,
                      st.bod,
                      st.fecalColiform
                    )
                  : null;
                return (
                  <div
                    key={g.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{g.name}</div>
                      <div className="text-slate-500">
                        {g.city} · km {g.riverKm}
                      </div>
                    </div>
                    {q && (
                      <span className={`font-medium shrink-0 ${q.toneClass}`}>
                        {q.statusGlyph} {q.waterClass}
                      </span>
                    )}
                  </div>
                );
              })}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onOpenMapSubView('ghats')}
              className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Explore All {NARMADA_BATHING_GHATS.length} Bathing Ghats
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-slate-500 font-mono">
              CSV export ready
            </span>
          </div>
        </div>
      </section>

      {/* 3C. Best from Waste Circular Storefront & Revenue Split */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs font-mono text-teal-800">
              Best from Waste · Circular Ghat Economy
            </div>
            <h2 className="text-xl font-semibold text-slate-900">
              Upcycled river crafts sharing 75% to citizens &amp; 25% to platform builders
            </h2>
            <p className="text-sm text-slate-600">
              Recovered shoreline plastics, temple flowers, river silt, and driftwood are crafted into sellable goods—rewarding cleanup teams while sustaining Narmada Watch operations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('waste')}
            className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            Open Waste Market
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {wasteProducts.slice(0, 3).map((item) => {
            const citizenCut = Math.round((item.priceInr * 75) / 100);
            const devCut = item.priceInr - citizenCut;
            return (
              <div
                key={item.id}
                className="border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between bg-slate-50/40"
              >
                <div className="aspect-[4/3] bg-stone-100 border-b border-slate-200 overflow-hidden">
                  {item.photoUrl ? (
                    <img
                      src={item.photoUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-4 text-xs text-slate-500">
                      {item.materialSource}
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] text-slate-500 truncate">
                    {item.materialSource} · {item.ghatOrigin}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.title}
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1">
                    <span className="font-semibold text-slate-900">
                      ₹{item.priceInr.toLocaleString()}
                    </span>
                    <span className="text-slate-500">
                      ₹{citizenCut} User · ₹{devCut} Dev
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums text-slate-600">
          <span>
            Gross Market Sales: ₹
            {wasteOrders
              .reduce((a, o) => a + o.totalAmountInr, 0)
              .toLocaleString()}
          </span>
          <span>
            75% Citizen Share: ₹
            {wasteOrders
              .reduce((a, o) => a + o.userShareInr, 0)
              .toLocaleString()}{' '}
            · 25% Developer Share: ₹
            {wasteOrders
              .reduce((a, o) => a + o.developerShareInr, 0)
              .toLocaleString()}
          </span>
        </div>
      </section>

      {/* 4. Community Proof & Regional Stewards */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                Top Basin Stewards
              </h2>
              <p className="text-xs text-slate-500">
                Verified citizens ranked by incident reports, field readings, and weighed river waste
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('leaderboard')}
              className="min-h-[36px] px-3.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
            >
              Full Leaderboards
            </button>
          </div>

          <div className="divide-y divide-slate-200 border-t border-slate-200">
            {topStewards.map((entry, idx) => (
              <div
                key={entry.uid}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-sm font-semibold tabular-nums text-teal-800 w-7 shrink-0">
                    0{idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {entry.displayName}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span>
                        {entry.city} · {entry.stretch}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-sm font-semibold text-slate-900">
                    {entry.totalScore.toLocaleString()} pts
                  </div>
                  <div className="text-xs text-slate-500">
                    {entry.wasteKg} kg · {entry.incidentsReported} reports
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-slate-900">
              Start tracking your personal stewardship
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in with Google to keep a verified history of your pollution reports, drive signups, weighed kilograms recovered, and water quality logs.
            </p>
          </div>

          <div className="divide-y divide-slate-200 border-t border-b border-slate-200 text-xs">
            <div className="py-2 flex justify-between">
              <span className="text-slate-600">Photo + GPS pollution report</span>
              <span className="font-mono font-semibold tabular-nums text-teal-800">
                +25 pts
              </span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-600">Station field water reading</span>
              <span className="font-mono font-semibold tabular-nums text-teal-800">
                +15 pts
              </span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-600">Verify neighbor report / join drive</span>
              <span className="font-mono font-semibold tabular-nums text-teal-800">
                +10 pts
              </span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-600">Weighed waste removed on site</span>
              <span className="font-mono font-semibold tabular-nums text-teal-800">
                +2 pts/kg
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('progress')}
            className="min-h-[44px] px-4 py-2.5 text-xs font-medium text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            Open My Progress
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 5. Start a Local Ghat Chapter / Partnership Inquiry */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-3">
          <div className="text-xs font-mono text-teal-800">
            Local Chapters &amp; Civic Partnerships
          </div>
          <h2 className="text-2xl font-semibold text-slate-900 leading-tight">
            Coordinate a ghat drive or water testing team
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Universities, resident welfare associations, fishing cooperatives, and municipal sanitation teams can register a local Narmada Watch chapter to organize recurring cleanups and field sampling.
          </p>
        </div>

        <div className="lg:col-span-7">
          {submittedRef ? (
            <div className="border border-emerald-200 bg-emerald-50 rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-base">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                <span>Chapter inquiry received</span>
              </div>
              <p className="text-sm text-emerald-900/90 leading-relaxed">
                Thank you for registering{' '}
                <strong>{submittedRef.organization}</strong> for the{' '}
                <strong>{submittedRef.stretch}</strong> corridor. Reference ID:{' '}
                <span className="font-mono text-xs">{submittedRef.id}</span>.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-emerald-900 bg-white border border-emerald-200 rounded-lg hover:bg-emerald-100/50 transition-colors"
              >
                Submit Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleInquirySubmit} className="space-y-4">
              {formError && (
                <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chapter or Organization Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g., Jabalpur Youth River Watch"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Coordinator Email
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coordinator@example.org"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    City / Ghat Town
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Omkareshwar"
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Narmada Stretch
                  </label>
                  <select
                    value={stretch}
                    onChange={(e) => setStretch(e.target.value as RiverStretch)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="Upper Basin">Upper Basin</option>
                    <option value="Central MP">Central MP</option>
                    <option value="Nimar & Malwa">Nimar &amp; Malwa</option>
                    <option value="Lower Estuary">Lower Estuary</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Focus
                </label>
                <select
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="Ghat Cleanup Drives">
                    Ghat Cleanup Drives &amp; Waste Weighing
                  </option>
                  <option value="Citizen Water Sampling">
                    Citizen Water Quality Sampling
                  </option>
                  <option value="Hotspot Monitoring">
                    Outfall &amp; Hotspot Photo Documentation
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ghat Stretch &amp; Coordination Notes
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={600}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share estimated volunteer count, target ghats, or equipment needs..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="submit"
                  disabled={submittingForm}
                  className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {submittingForm ? 'Submitting...' : 'Submit Chapter Inquiry'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
