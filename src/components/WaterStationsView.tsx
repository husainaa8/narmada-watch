import React, { useMemo, useState } from 'react';
import { Search, Droplets, ArrowUpDown, Download } from 'lucide-react';
import {
  classifyWaterQuality,
  type MonitoringStation,
  type RiverStretch,
  type SeasonKey,
  type WaterReading,
} from '../types/narmada';
import {
  SEASON_METADATA,
  buildSeasonalComparisons,
} from '../data/narmadaBaseline';
import {
  exportSeasonalComparisonCsv,
  exportStationsCsv,
} from '../utils/exportData';

interface WaterStationsViewProps {
  stations: MonitoringStation[];
  readings: WaterReading[];
  onOpenReadingModal: (stationId?: string) => void;
  onExportSuccess?: (label: string) => void;
}

type SeasonalMetric =
  | 'dissolvedOxygen'
  | 'bod'
  | 'turbidityNtu'
  | 'fecalColiform';

export const WaterStationsView: React.FC<WaterStationsViewProps> = ({
  stations,
  readings,
  onOpenReadingModal,
  onExportSuccess,
}) => {
  const [search, setSearch] = useState('');
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');
  const [sortBy, setSortBy] = useState<'riverKm' | 'bod' | 'dissolvedOxygen'>('riverKm');
  const [hoveredKm, setHoveredKm] = useState<number | null>(null);
  const [seasonalMetric, setSeasonalMetric] =
    useState<SeasonalMetric>('dissolvedOxygen');

  const filteredStations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...stations]
      .filter((s) => {
        if (stretchFilter !== 'All' && s.stretch !== stretchFilter) return false;
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.primaryPressure.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'bod') return b.bod - a.bod;
        if (sortBy === 'dissolvedOxygen') return a.dissolvedOxygen - b.dissolvedOxygen;
        return a.riverKm - b.riverKm;
      });
  }, [stations, search, stretchFilter, sortBy]);

  // Longitudinal chart ordered by riverKm 0 -> 1312
  const orderedStations = useMemo(
    () => [...stations].sort((a, b) => a.riverKm - b.riverKm),
    [stations]
  );

  const seasonalComparisons = useMemo(
    () => buildSeasonalComparisons(orderedStations),
    [orderedStations]
  );

  const filteredSeasonal = useMemo(
    () =>
      seasonalComparisons.filter(
        (c) => stretchFilter === 'All' || c.stretch === stretchFilter
      ),
    [seasonalComparisons, stretchFilter]
  );

  const seasonalAverages = useMemo(() => {
    const list = filteredSeasonal.length > 0 ? filteredSeasonal : seasonalComparisons;
    const avgFor = (season: SeasonKey, metric: SeasonalMetric) =>
      list.reduce((acc, row) => acc + row[season][metric], 0) /
      Math.max(1, list.length);
    return {
      preMonsoon: avgFor('preMonsoon', seasonalMetric),
      monsoon: avgFor('monsoon', seasonalMetric),
      postMonsoon: avgFor('postMonsoon', seasonalMetric),
    };
  }, [filteredSeasonal, seasonalComparisons, seasonalMetric]);

  const hoveredStation = useMemo(() => {
    if (hoveredKm === null) return null;
    return orderedStations.find((s) => s.riverKm === hoveredKm) || null;
  }, [hoveredKm, orderedStations]);

  const chartWidth = 920;
  const chartHeight = 220;
  const padX = 48;
  const padY = 24;

  const toChartX = (km: number) =>
    padX + (km / 1312) * (chartWidth - padX * 2);
  const toDoY = (doVal: number) =>
    chartHeight - padY - (Math.min(10, doVal) / 10) * (chartHeight - padY * 2);
  const toBodY = (bodVal: number) =>
    chartHeight - padY - (Math.min(10, bodVal) / 10) * (chartHeight - padY * 2);

  const doPath = orderedStations
    .map((s) => `${toChartX(s.riverKm)},${toDoY(s.dissolvedOxygen)}`)
    .join(' ');
  const bodPath = orderedStations
    .map((s) => `${toChartX(s.riverKm)},${toBodY(s.bod)}`)
    .join(' ');

  const seasonalMetaConfig: Record<
    SeasonalMetric,
    { label: string; unit: string; maxVal: number; decimals: number }
  > = {
    dissolvedOxygen: {
      label: 'Dissolved Oxygen',
      unit: 'mg/L',
      maxVal: 10,
      decimals: 1,
    },
    bod: { label: 'BOD', unit: 'mg/L', maxVal: 12, decimals: 1 },
    turbidityNtu: { label: 'Turbidity', unit: 'NTU', maxVal: 220, decimals: 0 },
    fecalColiform: {
      label: 'Fecal Coliform',
      unit: 'MPN',
      maxVal: 3200,
      decimals: 0,
    },
  };

  const activeMetricConf = seasonalMetaConfig[seasonalMetric];

  return (
    <div className="space-y-6">
      {/* Longitudinal Profile Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Longitudinal Water Quality Profile (Amarkantak 0 km → Bharuch 1,312 km)
            </h2>
            <p className="text-xs text-slate-500">
              Hover any station node to inspect Dissolved Oxygen (mg/L) vs. Biochemical Oxygen Demand (BOD mg/L) spikes
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                exportStationsCsv(filteredStations);
                onExportSuccess?.('Exported monitoring stations (CSV).');
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Stations CSV
            </button>
            <button
              type="button"
              onClick={() => onOpenReadingModal()}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Droplets className="w-3.5 h-3.5" />
              Log Field Reading
            </button>
          </div>
        </div>

        <div className="relative">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-56 bg-slate-50 rounded-lg border border-slate-200"
            role="img"
            aria-label="Longitudinal chart of Dissolved Oxygen and BOD along the Narmada River"
          >
            {/* Reference lines */}
            {[2, 4, 6, 8].map((val) => {
              const y = toDoY(val);
              return (
                <g key={val}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={chartWidth - padX}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={val === 5 ? 'none' : '3 3'}
                  />
                  <text
                    x={padX - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* CPCB Safe Bathing BOD threshold (3.0 mg/L) */}
            <line
              x1={padX}
              y1={toBodY(3)}
              x2={chartWidth - padX}
              y2={toBodY(3)}
              stroke="#f59e0b"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <text
              x={chartWidth - padX}
              y={toBodY(3) - 5}
              textAnchor="end"
              className="fill-amber-700 text-[9px] font-mono"
            >
              CPCB BATHING BOD LIMIT (3.0 mg/L)
            </text>

            {/* Curves */}
            <polyline
              fill="none"
              stroke="#0f766e"
              strokeWidth="2.5"
              points={doPath}
            />
            <polyline
              fill="none"
              stroke="#dc2626"
              strokeWidth="2.2"
              strokeDasharray="5 3"
              points={bodPath}
            />

            {/* Interactive station nodes */}
            {orderedStations.map((st) => {
              const cx = toChartX(st.riverKm);
              const cyDo = toDoY(st.dissolvedOxygen);
              const cyBod = toBodY(st.bod);
              const isHovered = hoveredKm === st.riverKm;
              return (
                <g
                  key={st.id}
                  onMouseEnter={() => setHoveredKm(st.riverKm)}
                  onMouseLeave={() => setHoveredKm(null)}
                  className="cursor-pointer"
                >
                  {isHovered && (
                    <line
                      x1={cx}
                      y1={padY}
                      x2={cx}
                      y2={chartHeight - padY}
                      stroke="#64748b"
                      strokeWidth="1"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cyDo}
                    r={isHovered ? 6 : 4}
                    fill="#0f766e"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={cx}
                    cy={cyBod}
                    r={isHovered ? 6 : 4}
                    fill="#dc2626"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx}
                    y={chartHeight - 6}
                    textAnchor="middle"
                    className="fill-slate-500 text-[9px] font-mono"
                  >
                    {st.city.split(' ')[0]}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredStation && (
            <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-mono tabular-nums flex flex-wrap items-center justify-between gap-4">
              <span>
                {hoveredStation.name} ({hoveredStation.city}) · Km {hoveredStation.riverKm}
              </span>
              <span>
                DO: {hoveredStation.dissolvedOxygen.toFixed(1)} mg/L · BOD:{' '}
                {hoveredStation.bod.toFixed(1)} mg/L · Coliform:{' '}
                {hoveredStation.fecalColiform} MPN/100mL
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-teal-700 inline-block" /> Dissolved Oxygen (mg/L — higher is healthier)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-0.5 bg-rose-600 inline-block" /> Biochemical Oxygen Demand (mg/L — lower is cleaner)
          </span>
        </div>
      </section>

      {/* Seasonal Hydrological Comparison (Pre-Monsoon vs Monsoon vs Post-Monsoon) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">
              Seasonal Water Quality Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Compare Pre-Monsoon low-flow stress, Monsoon silt dilution, and Post-Monsoon winter stability across stations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'dissolvedOxygen', label: 'DO' },
                  { id: 'bod', label: 'BOD' },
                  { id: 'turbidityNtu', label: 'Turbidity' },
                  { id: 'fecalColiform', label: 'Coliform' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSeasonalMetric(m.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    seasonalMetric === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                exportSeasonalComparisonCsv(filteredSeasonal);
                onExportSuccess?.('Exported seasonal water comparison (CSV).');
              }}
              className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Seasonal CSV
            </button>
          </div>
        </div>

        {/* 3 Season Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                key: 'preMonsoon' as const,
                accentText: 'text-amber-700',
                barColor: 'bg-amber-500',
              },
              {
                key: 'monsoon' as const,
                accentText: 'text-sky-700',
                barColor: 'bg-sky-600',
              },
              {
                key: 'postMonsoon' as const,
                accentText: 'text-teal-800',
                barColor: 'bg-teal-700',
              },
            ] as const
          ).map(({ key, accentText, barColor }) => {
            const meta = SEASON_METADATA[key];
            const val = seasonalAverages[key];
            return (
              <div
                key={key}
                className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {meta.label}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    {meta.months}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-2xl font-mono font-semibold tabular-nums ${accentText}`}
                  >
                    {val.toFixed(activeMetricConf.decimals)}
                  </span>
                  <span className="text-xs font-mono text-slate-500">
                    {activeMetricConf.unit} mean {activeMetricConf.label}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-full`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((val / activeMetricConf.maxVal) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {meta.hydrologySummary}
                </p>
              </div>
            );
          })}
        </div>

        {/* Station-by-Station Seasonal Comparison Matrix */}
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 font-medium">
                <th className="py-2.5 px-4">Station ({activeMetricConf.unit})</th>
                <th className="py-2.5 px-3 text-right">Km</th>
                <th className="py-2.5 px-3 text-right">Pre-Monsoon</th>
                <th className="py-2.5 px-3 text-right">Monsoon</th>
                <th className="py-2.5 px-3 text-right">Post-Monsoon</th>
                <th className="py-2.5 px-4 text-right">Summer → Winter Δ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredSeasonal.map((row) => {
                const pre = row.preMonsoon[seasonalMetric];
                const mon = row.monsoon[seasonalMetric];
                const post = row.postMonsoon[seasonalMetric];
                const delta = post - pre;
                const deltaPrefix = delta > 0 ? '+' : '';
                return (
                  <tr
                    key={row.stationId}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">
                        {row.stationName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.city} · {row.stretch}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.riverKm}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-800 font-medium">
                      {pre.toFixed(activeMetricConf.decimals)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-800 font-medium">
                      {mon.toFixed(activeMetricConf.decimals)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-800 font-semibold">
                      {post.toFixed(activeMetricConf.decimals)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {deltaPrefix}
                      {delta.toFixed(activeMetricConf.decimals)}{' '}
                      {activeMetricConf.unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Station Telemetry Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by station, city, or pollution pressure..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['All', 'Upper Basin', 'Central MP', 'Nimar & Malwa', 'Lower Estuary'] as const).map(
                (stretch) => (
                  <button
                    key={stretch}
                    type="button"
                    onClick={() => setStretchFilter(stretch)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      stretchFilter === stretch
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {stretch}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'riverKm'
                    ? 'bod'
                    : prev === 'bod'
                    ? 'dissolvedOxygen'
                    : 'riverKm'
                )
              }
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              Sort: {sortBy === 'riverKm' ? 'River Km' : sortBy === 'bod' ? 'Highest BOD' : 'Lowest DO'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 font-medium">
                <th className="py-2.5 px-4">Station & City</th>
                <th className="py-2.5 px-3 text-right">River Km</th>
                <th className="py-2.5 px-3 text-right">DO (mg/L)</th>
                <th className="py-2.5 px-3 text-right">BOD (mg/L)</th>
                <th className="py-2.5 px-3 text-right">Coliform (MPN)</th>
                <th className="py-2.5 px-3 text-right">pH</th>
                <th className="py-2.5 px-4">Water Class</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredStations.map((st) => {
                const q = classifyWaterQuality(
                  st.dissolvedOxygen,
                  st.bod,
                  st.fecalColiform
                );
                return (
                  <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{st.name}</div>
                      <div className="text-xs text-slate-500">
                        {st.city} · {st.primaryPressure}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {st.riverKm}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {st.dissolvedOxygen.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {st.bod.toFixed(1)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {st.fecalColiform.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {st.ph.toFixed(1)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-medium ${q.toneClass}`}>
                        {q.statusGlyph} {q.waterClass} · {q.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenReadingModal(st.id)}
                        className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
                      >
                        Log Reading
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredStations.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    No monitoring stations match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Citizen Field Readings Log */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Recent Citizen Field Water Readings
            </h3>
            <p className="text-xs text-slate-500">
              Verified field measurements contributed by river monitors using handheld test kits
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {readings.length} logged
          </span>
        </div>

        {readings.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
            <p className="text-sm text-slate-600">
              No citizen field readings have been synced yet.
            </p>
            <button
              type="button"
              onClick={() => onOpenReadingModal()}
              className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors"
            >
              Submit First Field Reading
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {readings.slice(0, 8).map((r) => (
              <div
                key={r.id}
                className="py-3 flex flex-wrap items-center justify-between gap-4 text-sm"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {r.stationName}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      · Km {r.riverKm} · By {r.recorderName}
                    </span>
                  </div>
                  {r.notes && (
                    <p className="text-xs text-slate-500 mt-0.5">{r.notes}</p>
                  )}
                </div>
                <div className="font-mono text-xs tabular-nums text-slate-700 flex items-center gap-4">
                  <span>DO {r.dissolvedOxygen.toFixed(1)} mg/L</span>
                  <span>BOD {r.bod.toFixed(1)} mg/L</span>
                  <span>pH {r.ph.toFixed(1)}</span>
                  <span>{r.turbidityNtu} NTU</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

