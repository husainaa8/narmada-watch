import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Droplets,
  MapPin,
  Search,
} from 'lucide-react';
import {
  classifyWaterQuality,
  type BathingGhat,
  type MonitoringStation,
  type RiverStretch,
} from '../types/narmada';
import { NARMADA_BATHING_GHATS } from '../data/narmadaBaseline';
import { exportBathingGhatsCsv } from '../utils/exportData';

interface BathingGhatsViewProps {
  stations: MonitoringStation[];
  onReportAtGhat: (preset: {
    locationName: string;
    riverKm: number;
    lat: number;
    lng: number;
    stretch: RiverStretch;
  }) => void;
  onLogReadingAtStation: (stationId: string) => void;
  onExportSuccess?: (label: string) => void;
}

export const BathingGhatsView: React.FC<BathingGhatsViewProps> = ({
  stations,
  onReportAtGhat,
  onLogReadingAtStation,
  onExportSuccess,
}) => {
  const [search, setSearch] = useState('');
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');
  const [safeOnly, setSafeOnly] = useState(false);

  const stationById = useMemo(
    () => new Map(stations.map((s) => [s.id, s])),
    [stations]
  );

  const enrichedGhats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NARMADA_BATHING_GHATS.map((ghat) => {
      const station = stationById.get(ghat.linkedStationId);
      const quality = station
        ? classifyWaterQuality(
            station.dissolvedOxygen,
            station.bod,
            station.fecalColiform
          )
        : classifyWaterQuality(6.0, 2.5, 200);
      const isBathingSafe =
        quality.waterClass === 'Class A' || quality.waterClass === 'Class B';
      return { ghat, station, quality, isBathingSafe };
    }).filter(({ ghat, isBathingSafe }) => {
      if (stretchFilter !== 'All' && ghat.stretch !== stretchFilter) return false;
      if (safeOnly && !isBathingSafe) return false;
      if (!q) return true;
      return (
        ghat.name.toLowerCase().includes(q) ||
        ghat.city.toLowerCase().includes(q) ||
        ghat.primaryWatch.toLowerCase().includes(q) ||
        ghat.facilities.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [stationById, search, stretchFilter, safeOnly]);

  const safeGhatCount = useMemo(() => {
    return NARMADA_BATHING_GHATS.filter((g) => {
      const st = stationById.get(g.linkedStationId);
      if (!st) return false;
      const q = classifyWaterQuality(
        st.dissolvedOxygen,
        st.bod,
        st.fecalColiform
      );
      return q.waterClass === 'Class A' || q.waterClass === 'Class B';
    }).length;
  }, [stationById]);

  const handleExport = () => {
    exportBathingGhatsCsv(
      enrichedGhats.map((item) => item.ghat),
      stations
    );
    onExportSuccess?.('Exported Bathing Ghats directory (CSV).');
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-xl font-semibold text-slate-900">
            Narmada Bathing Ghats &amp; Safety Directory
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Pilgrimage and public bathing ghats from Amarkantak to Bharuch paired with live CPCB water-class suitability, step access notes, on-site amenities, and safety advisories.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="text-xs font-mono tabular-nums text-slate-600 pr-2">
            <span className="font-semibold text-teal-800">{safeGhatCount}</span> of{' '}
            {NARMADA_BATHING_GHATS.length} ghats Class A/B bathing safe
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Ghats CSV
          </button>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ghat, town, facility, or alert..."
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                'All',
                'Upper Basin',
                'Central MP',
                'Nimar & Malwa',
                'Lower Estuary',
              ] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStretchFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  stretchFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSafeOnly((v) => !v)}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              safeOnly
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {safeOnly ? 'Showing Class A/B Safe' : 'Filter Class A/B Safe'}
          </button>
        </div>
      </section>

      {/* Ghat Directory Grid */}
      {enrichedGhats.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm text-slate-600">
            No bathing ghats match your current filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStretchFilter('All');
              setSafeOnly(false);
            }}
            className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 rounded-lg hover:bg-teal-100"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {enrichedGhats.map(({ ghat, station, quality }) => (
            <article
              key={ghat.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Unboxed quiet metadata header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 font-mono tabular-nums">
                    Km {ghat.riverKm} · {ghat.stretch} · {ghat.state}
                  </span>
                  <span className={`font-medium ${quality.toneClass}`}>
                    {quality.statusGlyph} {quality.waterClass} · {quality.label}
                  </span>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {ghat.name}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{ghat.city}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {ghat.description}
                </p>

                {/* Live station water metrics */}
                {station && (
                  <div className="grid grid-cols-3 gap-2 py-2.5 border-t border-b border-slate-100 text-xs font-mono tabular-nums">
                    <div>
                      <div className="font-sans text-[11px] text-slate-500">
                        Dissolved O₂
                      </div>
                      <div className="font-semibold text-slate-900">
                        {station.dissolvedOxygen.toFixed(1)} mg/L
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-slate-500">
                        BOD
                      </div>
                      <div className="font-semibold text-slate-900">
                        {station.bod.toFixed(1)} mg/L
                      </div>
                    </div>
                    <div>
                      <div className="font-sans text-[11px] text-slate-500">
                        Fecal Coliform
                      </div>
                      <div className="font-semibold text-slate-900">
                        {station.fecalColiform.toLocaleString()} MPN
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="font-medium text-slate-800">
                      Step Access:{' '}
                    </span>
                    <span className="text-slate-600">{ghat.stepAccess}</span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">
                      Peak Crowds:{' '}
                    </span>
                    <span className="text-slate-600">{ghat.peakCrowdSeason}</span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">
                      Safety Advisory:{' '}
                    </span>
                    <span className="text-slate-600">{ghat.currentAdvisory}</span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">
                      Facilities:{' '}
                    </span>
                    <span className="text-slate-600">
                      {ghat.facilities.join(' · ')}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">
                      Pollution Watch:{' '}
                    </span>
                    <span className="text-slate-600">{ghat.primaryWatch}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() =>
                    onReportAtGhat({
                      locationName: `${ghat.name}, ${ghat.city}`,
                      riverKm: ghat.riverKm,
                      lat: ghat.lat,
                      lng: ghat.lng,
                      stretch: ghat.stretch,
                    })
                  }
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Report Ghat Issue
                </button>
                <button
                  type="button"
                  onClick={() => onLogReadingAtStation(ghat.linkedStationId)}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Droplets className="w-3.5 h-3.5" />
                  Log Water Check
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
