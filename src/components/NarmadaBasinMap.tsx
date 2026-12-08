import React, { useMemo, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Droplets,
  AlertTriangle,
  Users,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import {
  classifyWaterQuality,
  type CleanupDrive,
  type MonitoringStation,
  type PollutionHotspot,
} from '../types/narmada';
import { projectLatLngToSvg } from '../data/narmadaBaseline';

interface NarmadaBasinMapProps {
  stations: MonitoringStation[];
  hotspots: PollutionHotspot[];
  drives: CleanupDrive[];
  corroboratedIds: Set<string>;
  joinedDriveIds: Set<string>;
  onSelectHotspotForDrive: (hotspot: PollutionHotspot) => void;
  onCorroborateHotspot: (hotspot: PollutionHotspot) => void;
  onJoinDrive: (drive: CleanupDrive) => void;
  onOpenReadingModal: (stationId?: string) => void;
  onOpenReportModal: (preset?: {
    locationName: string;
    riverKm: number;
    lat: number;
    lng: number;
    stretch: MonitoringStation['stretch'];
  }) => void;
}

type LayerMode = 'all' | 'hotspots' | 'stations' | 'drives';
type SelectedTarget =
  | { kind: 'station'; item: MonitoringStation }
  | { kind: 'hotspot'; item: PollutionHotspot }
  | { kind: 'drive'; item: CleanupDrive };

export const NarmadaBasinMap: React.FC<NarmadaBasinMapProps> = ({
  stations,
  hotspots,
  drives,
  corroboratedIds,
  joinedDriveIds,
  onSelectHotspotForDrive,
  onCorroborateHotspot,
  onJoinDrive,
  onOpenReadingModal,
  onOpenReportModal,
}) => {
  const [layerMode, setLayerMode] = useState<LayerMode>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [selected, setSelected] = useState<SelectedTarget>({
    kind: 'station',
    item: stations[3] || stations[0],
  });

  const riverPathD = useMemo(() => {
    return (
      'M 895 168 ' +
      'C 865 150, 845 148, 828 152 ' +
      'C 795 160, 775 188, 748 185 ' +
      'C 715 180, 692 152, 668 158 ' +
      'C 620 169, 578 188, 525 196 ' +
      'C 482 204, 462 216, 438 222 ' +
      'C 398 232, 376 241, 356 245 ' +
      'C 326 251, 308 252, 292 254 ' +
      'C 254 260, 224 270, 194 274 ' +
      'C 156 280, 128 286, 98 292 ' +
      'C 80 296, 62 304, 42 312'
    );
  }, []);

  const currentStation =
    selected.kind === 'station'
      ? stations.find((s) => s.id === selected.item.id) || selected.item
      : null;

  const currentHotspot =
    selected.kind === 'hotspot'
      ? hotspots.find((h) => h.id === selected.item.id) || selected.item
      : null;

  const currentDrive =
    selected.kind === 'drive'
      ? drives.find((d) => d.id === selected.item.id) || selected.item
      : null;

  const linkedDriveForHotspot = currentHotspot
    ? drives.find((d) => d.hotspotId === currentHotspot.id)
    : undefined;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left 8 cols: Interactive Hydrological Basin Canvas */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Narmada River Basin Observatory (0 – 1,312 km)
            </h2>
            <p className="text-xs text-slate-500">
              East-to-west hydrological corridor · Click any monitoring station, hotspot, or drive marker
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {(
              [
                { id: 'all', label: 'All Layers' },
                { id: 'hotspots', label: 'Hotspots' },
                { id: 'stations', label: 'Stations' },
                { id: 'drives', label: 'Drives' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLayerMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  layerMode === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Map Viewport */}
        <div className="relative flex-1 min-h-[390px] bg-slate-50 overflow-hidden select-none">
          {/* Map Controls */}
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.75, +(z + 0.2).toFixed(2)))}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.2).toFixed(2)))}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Reset map view"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Pan & Scale SVG */}
          <svg
            viewBox="0 0 1000 380"
            className="w-full h-full min-h-[390px] cursor-crosshair"
            role="img"
            aria-label="Interactive map of the Narmada River showing water quality stations, pollution hotspots, and cleanup drives"
          >
            <defs>
              <pattern
                id="hydroGrid"
                width="50"
                height="50"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 50 0 L 0 0 0 50"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="0.7"
                />
              </pattern>
              <linearGradient id="estuaryWash" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0f766e" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
              </linearGradient>
            </defs>

            <rect width="1000" height="380" fill="url(#hydroGrid)" />

            <g
              transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
              style={{ transformOrigin: '500px 190px', transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            >
              {/* Gulf of Khambhat Estuary Wash */}
              <path d="M 0 240 L 125 270 L 105 380 L 0 380 Z" fill="url(#estuaryWash)" />
              <text
                x="18"
                y="348"
                className="fill-teal-800/70 text-[10px] font-mono"
              >
                GULF OF KHAMBHAT
              </text>

              {/* State boundaries (subtle dashed hairlines) */}
              <path
                d="M 250 30 L 235 215 L 245 360"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text x="262" y="48" className="fill-slate-400 text-[10px] font-mono">
                MADHYA PRADESH BASIN
              </text>
              <text x="125" y="48" className="fill-slate-400 text-[10px] font-mono">
                GUJARAT ESTUARY
              </text>

              {/* Major Tributaries */}
              <g stroke="#94a3b8" strokeWidth="1.5" fill="none" opacity="0.65">
                {/* Hiran River */}
                <path d="M 692 82 Q 680 120 668 158" />
                {/* Shakkar River */}
                <path d="M 605 268 Q 595 225 588 182" />
                {/* Tawa River */}
                <path d="M 552 292 Q 540 240 525 196" />
                {/* Kolar River */}
                <path d="M 485 112 Q 492 156 490 202" />
              </g>
              <text x="698" y="92" className="fill-slate-400 text-[9px] font-mono">
                Hiran R.
              </text>
              <text x="556" y="286" className="fill-slate-400 text-[9px] font-mono">
                Tawa R.
              </text>
              <text x="488" y="108" className="fill-slate-400 text-[9px] font-mono">
                Kolar R.
              </text>

              {/* Reservoir footprints */}
              <ellipse cx="695" cy="166" rx="18" ry="8" fill="#bae6fd" opacity="0.7" />
              <text x="684" y="148" className="fill-slate-500 text-[8px] font-mono">
                Bargi Dam
              </text>
              <ellipse cx="386" cy="236" rx="22" ry="9" fill="#bae6fd" opacity="0.7" />
              <text x="364" y="220" className="fill-slate-500 text-[8px] font-mono">
                Indira Sagar
              </text>
              <ellipse cx="194" cy="274" rx="20" ry="8" fill="#bae6fd" opacity="0.7" />
              <text x="166" y="297" className="fill-slate-500 text-[8px] font-mono">
                Sardar Sarovar
              </text>

              {/* Narmada River Mainstem Halo + Channel */}
              <path
                d={riverPathD}
                fill="none"
                stroke="#ccfbf1"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d={riverPathD}
                fill="none"
                stroke="#0f766e"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Flow direction arrows (East -> West) */}
              <text x="795" y="140" className="fill-teal-800/70 text-[9px] font-mono">
                ← FLOW WESTWARD (1,312 KM)
              </text>

              {/* Monitoring Stations Layer */}
              {(layerMode === 'all' || layerMode === 'stations') &&
                stations.map((st) => {
                  const quality = classifyWaterQuality(
                    st.dissolvedOxygen,
                    st.bod,
                    st.fecalColiform
                  );
                  const isSelected =
                    selected.kind === 'station' && selected.item.id === st.id;
                  const fillColor =
                    quality.waterClass === 'Class A' || quality.waterClass === 'Class B'
                      ? '#0f766e'
                      : quality.waterClass === 'Class C'
                      ? '#d97706'
                      : '#dc2626';

                  return (
                    <g
                      key={st.id}
                      transform={`translate(${st.mapX}, ${st.mapY})`}
                      onClick={() => setSelected({ kind: 'station', item: st })}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          r="14"
                          fill="none"
                          stroke="#0f172a"
                          strokeWidth="1.5"
                          strokeDasharray="3 2"
                        />
                      )}
                      <circle
                        r="6.5"
                        fill={fillColor}
                        stroke="#ffffff"
                        strokeWidth="2"
                      />
                      <text
                        y={st.riverKm % 2 === 0 ? -12 : 18}
                        textAnchor="middle"
                        className="fill-slate-800 text-[10px] font-medium pointer-events-none"
                      >
                        {st.city}
                      </text>
                      <text
                        y={st.riverKm % 2 === 0 ? -22 : 28}
                        textAnchor="middle"
                        className="fill-slate-400 text-[8.5px] font-mono pointer-events-none"
                      >
                        {st.riverKm} km
                      </text>
                    </g>
                  );
                })}

              {/* Pollution Hotspots Layer */}
              {(layerMode === 'all' || layerMode === 'hotspots') &&
                hotspots.map((hs, idx) => {
                  const inBasin =
                    hs.lat >= 20.5 &&
                    hs.lat <= 24.5 &&
                    hs.lng >= 72.0 &&
                    hs.lng <= 83.0;
                  const nearestStation =
                    stations.reduce((prev, curr) =>
                      Math.abs(curr.riverKm - hs.riverKm) <
                      Math.abs(prev.riverKm - hs.riverKm)
                        ? curr
                        : prev
                    ) || stations[0];
                  const pos = inBasin
                    ? projectLatLngToSvg(hs.lat, hs.lng)
                    : { x: nearestStation.mapX, y: nearestStation.mapY };
                  const offsetY = (idx % 2 === 0 ? -1 : 1) * 14;
                  const isSelected =
                    selected.kind === 'hotspot' && selected.item.id === hs.id;
                  const markerColor =
                    hs.status === 'Remediated'
                      ? '#059669'
                      : hs.severity === 'Critical'
                      ? '#dc2626'
                      : hs.severity === 'High'
                      ? '#d97706'
                      : '#0284c7';

                  return (
                    <g
                      key={hs.id}
                      transform={`translate(${pos.x}, ${pos.y + offsetY})`}
                      onClick={() => setSelected({ kind: 'hotspot', item: hs })}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <polygon
                          points="0,-15 13,9 -13,9"
                          fill="none"
                          stroke="#0f172a"
                          strokeWidth="1.5"
                        />
                      )}
                      <polygon
                        points="0,-9 8.5,6.5 -8.5,6.5"
                        fill={markerColor}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}

              {/* Cleanup Drives Layer */}
              {(layerMode === 'all' || layerMode === 'drives') &&
                drives.map((drv, idx) => {
                  const linkedHs = hotspots.find((h) => h.id === drv.hotspotId);
                  const fallbackStation =
                    stations.reduce((prev, curr) =>
                      Math.abs(curr.riverKm - drv.riverKm) <
                      Math.abs(prev.riverKm - drv.riverKm)
                        ? curr
                        : prev
                    ) || stations[0];
                  const inBasin =
                    linkedHs &&
                    linkedHs.lat >= 20.5 &&
                    linkedHs.lat <= 24.5 &&
                    linkedHs.lng >= 72.0 &&
                    linkedHs.lng <= 83.0;
                  const basePos =
                    linkedHs && inBasin
                      ? projectLatLngToSvg(linkedHs.lat, linkedHs.lng)
                      : { x: fallbackStation.mapX, y: fallbackStation.mapY };
                  const isSelected =
                    selected.kind === 'drive' && selected.item.id === drv.id;
                  return (
                    <g
                      key={drv.id}
                      transform={`translate(${basePos.x + 12}, ${
                        basePos.y + (idx % 2 === 0 ? 16 : -16)
                      })`}
                      onClick={() => setSelected({ kind: 'drive', item: drv })}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x="-10"
                          y="-10"
                          width="20"
                          height="20"
                          rx="4"
                          fill="none"
                          stroke="#0f172a"
                          strokeWidth="1.5"
                        />
                      )}
                      <rect
                        x="-6"
                        y="-6"
                        width="12"
                        height="12"
                        rx="2.5"
                        fill="#0f766e"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
            </g>
          </svg>

          {/* Pan controls subtle bar at bottom-left */}
          <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-4 bg-white/95 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-teal-700" />
              Station (Nominal)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-600" />
              Moderate Stress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-0 h-0 border-l-[5px] border-r-[5px] border-b-[9px] border-l-transparent border-r-transparent border-b-rose-600" />
              Critical Hotspot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-sm bg-teal-700" />
              Cleanup Drive
            </span>
          </div>
        </div>
      </div>

      {/* Right 4 cols: Selected Station / Hotspot / Drive Telemetry Inspector */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
        {currentStation && (
          <StationInspector
            station={currentStation}
            onOpenReadingModal={() => onOpenReadingModal(currentStation.id)}
            onReportNear={() =>
              onOpenReportModal({
                locationName: `${currentStation.name}, ${currentStation.city}`,
                riverKm: currentStation.riverKm,
                lat: currentStation.lat,
                lng: currentStation.lng,
                stretch: currentStation.stretch,
              })
            }
          />
        )}

        {currentHotspot && (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Pollution Hotspot · Km {currentHotspot.riverKm}</span>
                <span
                  className={`font-medium ${
                    currentHotspot.severity === 'Critical'
                      ? 'text-rose-700'
                      : currentHotspot.severity === 'High'
                      ? 'text-amber-700'
                      : 'text-sky-700'
                  }`}
                >
                  {currentHotspot.severity === 'Critical' ? '✖' : '▲'}{' '}
                  {currentHotspot.severity} Severity
                </span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 leading-snug">
                {currentHotspot.title}
              </h3>
              <p className="text-xs text-slate-500">
                {currentHotspot.locationName} · {currentHotspot.sourceType}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500">
                GPS: {currentHotspot.lat.toFixed(4)}, {currentHotspot.lng.toFixed(4)}
                {currentHotspot.gpsAccuracyMeters !== undefined
                  ? ` (±${currentHotspot.gpsAccuracyMeters}m)`
                  : ''}
              </p>
            </div>

            {currentHotspot.photoUrl && (
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={currentHotspot.photoUrl}
                  alt={currentHotspot.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Risk Index</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {currentHotspot.riskScore}
                  <span className="text-xs text-slate-400 ml-1">/ 100</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Dissolved O₂</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {currentHotspot.dissolvedOxygen.toFixed(1)}
                  <span className="text-xs text-slate-400 ml-1">mg/L</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Turbidity</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                  {currentHotspot.turbidityNtu}
                  <span className="text-xs text-slate-400 ml-1">NTU</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">pH / Corroborations</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                  {currentHotspot.phLevel.toFixed(1)}
                  <span className="text-xs text-slate-400 ml-1">
                    · {currentHotspot.corroborationsCount} verified
                  </span>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
              {currentHotspot.description}
            </p>

            <div className="pt-2 space-y-2.5">
              {!currentHotspot.isBaselinePreview && (
                <button
                  type="button"
                  disabled={corroboratedIds.has(currentHotspot.id)}
                  onClick={() => onCorroborateHotspot(currentHotspot)}
                  className="w-full py-2 px-4 text-sm font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-teal-700" />
                  {corroboratedIds.has(currentHotspot.id)
                    ? 'You Corroborated This Hotspot'
                    : 'Verify & Corroborate Report'}
                </button>
              )}

              {linkedDriveForHotspot ? (
                <button
                  type="button"
                  disabled={joinedDriveIds.has(linkedDriveForHotspot.id)}
                  onClick={() => onJoinDrive(linkedDriveForHotspot)}
                  className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:bg-emerald-700 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4" />
                  {joinedDriveIds.has(linkedDriveForHotspot.id)
                    ? 'Signed Up for Linked Drive'
                    : 'Join Linked Cleanup Drive'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectHotspotForDrive(currentHotspot)}
                  className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Organize Cleanup Drive Here
                </button>
              )}
            </div>
          </div>
        )}

        {currentDrive && (
          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Cleanup Drive · Km {currentDrive.riverKm}</span>
                <span className="font-medium text-teal-700">
                  ● {currentDrive.status}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 leading-snug">
                {currentDrive.title}
              </h3>
              <p className="text-xs text-slate-500">
                {currentDrive.ghatName} · {currentDrive.scheduledDate}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Volunteers Joined</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {currentDrive.volunteerCount}
                  <span className="text-xs text-slate-400 ml-1">
                    / {currentDrive.maxVolunteers}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Waste Collected</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
                  {currentDrive.collectedWasteKg}
                  <span className="text-xs text-slate-400 ml-1">
                    / {currentDrive.targetWasteKg} kg
                  </span>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
              {currentDrive.focusSummary}
            </p>

            <button
              type="button"
              disabled={
                joinedDriveIds.has(currentDrive.id) ||
                currentDrive.status === 'Completed'
              }
              onClick={() => onJoinDrive(currentDrive)}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-600 transition-colors inline-flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4" />
              {joinedDriveIds.has(currentDrive.id)
                ? 'Signed Up for This Drive'
                : 'Sign Up as Volunteer'}
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
          <span>Basin coverage: 10 CPCB stations</span>
          <span className="font-mono tabular-nums">1,312 km total</span>
        </div>
      </aside>
    </section>
  );
};

const StationInspector: React.FC<{
  station: MonitoringStation;
  onOpenReadingModal: () => void;
  onReportNear: () => void;
}> = ({ station, onOpenReadingModal, onReportNear }) => {
  const quality = classifyWaterQuality(
    station.dissolvedOxygen,
    station.bod,
    station.fecalColiform
  );

  // Sparkline points for 6-month BOD vs DO
  const bodPoints = station.historyBod
    .map((v, i) => `${i * 42 + 8},${56 - Math.min(48, (v / 8.5) * 48)}`)
    .join(' ');
  const doPoints = station.historyDo
    .map((v, i) => `${i * 42 + 8},${56 - Math.min(48, (v / 10) * 48)}`)
    .join(' ');

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Station · Km {station.riverKm} · {station.state}
          </span>
          <span className={`font-medium ${quality.toneClass}`}>
            {quality.statusGlyph} {quality.waterClass} · {quality.label}
          </span>
        </div>
        <h3 className="text-lg font-semibold text-slate-900 leading-snug">
          {station.name}
        </h3>
        <p className="text-xs text-slate-500">
          {station.city} · {station.stretch} · Trend: {station.trend}
        </p>
      </div>

      {/* Calibrated Hydro-chemical Grid */}
      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
        <div>
          <div className="text-xs text-slate-500">Dissolved O₂</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
            {station.dissolvedOxygen.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">mg/L</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">BOD (3-day)</div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900">
            {station.bod.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">mg/L</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Fecal Coliform</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
            {station.fecalColiform.toLocaleString()}
            <span className="text-xs text-slate-400 ml-1">MPN</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">pH / Turbidity</div>
          <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
            {station.ph.toFixed(1)}
            <span className="text-xs text-slate-400 ml-1">
              · {station.turbidityNtu} NTU
            </span>
          </div>
        </div>
      </div>

      {/* 6-Month Sparkline */}
      <div className="pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
          <span>6-Month Trajectory (DO vs BOD)</span>
          <span className="font-mono">TDS {station.tds} mg/L</span>
        </div>
        <svg viewBox="0 0 226 62" className="w-full h-14 bg-slate-50 rounded border border-slate-200/70">
          <polyline
            fill="none"
            stroke="#0f766e"
            strokeWidth="2"
            points={doPoints}
          />
          <polyline
            fill="none"
            stroke="#dc2626"
            strokeWidth="1.75"
            strokeDasharray="3 2"
            points={bodPoints}
          />
        </svg>
        <div className="flex items-center gap-4 mt-1 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-teal-700 inline-block" /> Dissolved O₂
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-rose-600 inline-block" /> BOD Spike
          </span>
        </div>
      </div>

      <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
        Primary pressure: {station.primaryPressure}
      </p>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenReadingModal}
          className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Droplets className="w-3.5 h-3.5 text-teal-700" />
          Log Reading
        </button>
        <button
          type="button"
          onClick={onReportNear}
          className="py-2 px-3 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Flag Hotspot
        </button>
      </div>
    </div>
  );
};
