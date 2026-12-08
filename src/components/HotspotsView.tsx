import React, { useMemo, useState } from 'react';
import {
  Search,
  AlertTriangle,
  CheckCircle2,
  Plus,
  CalendarPlus,
  ShieldCheck,
  Download,
} from 'lucide-react';
import { exportHotspotsCsv } from '../utils/exportData';
import type {
  CleanupDrive,
  HotspotSeverity,
  HotspotStatus,
  PollutionHotspot,
  PollutionSourceType,
  RiverStretch,
} from '../types/narmada';

interface HotspotsViewProps {
  hotspots: PollutionHotspot[];
  drives: CleanupDrive[];
  currentUserId?: string;
  isAdmin: boolean;
  corroboratedIds: Set<string>;
  onOpenReportModal: () => void;
  onCorroborate: (hotspot: PollutionHotspot) => void;
  onCreateDriveFromHotspot: (hotspot: PollutionHotspot) => void;
  onMarkRemediated: (hotspot: PollutionHotspot) => void;
  onExportSuccess?: (label: string) => void;
}

export const HotspotsView: React.FC<HotspotsViewProps> = ({
  hotspots,
  drives,
  currentUserId,
  isAdmin,
  corroboratedIds,
  onOpenReportModal,
  onCorroborate,
  onCreateDriveFromHotspot,
  onMarkRemediated,
  onExportSuccess,
}) => {
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'All' | HotspotSeverity>('All');
  const [sourceFilter, setSourceFilter] = useState<'All' | PollutionSourceType>('All');
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...hotspots]
      .filter((h) => {
        if (severityFilter !== 'All' && h.severity !== severityFilter) return false;
        if (sourceFilter !== 'All' && h.sourceType !== sourceFilter) return false;
        if (stretchFilter !== 'All' && h.stretch !== stretchFilter) return false;
        if (!q) return true;
        return (
          h.title.toLowerCase().includes(q) ||
          h.locationName.toLowerCase().includes(q) ||
          h.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.riskScore - a.riskScore);
  }, [hotspots, search, severityFilter, sourceFilter, stretchFilter]);

  const sourceBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const h of hotspots) {
      counts[h.sourceType] = (counts[h.sourceType] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [hotspots]);

  const severityLabel = (severity: HotspotSeverity) => {
    if (severity === 'Critical') return '✖ Critical';
    if (severity === 'High') return '▲ High';
    return '● Moderate';
  };

  const severityColor = (severity: HotspotSeverity) => {
    if (severity === 'Critical') return 'text-rose-700';
    if (severity === 'High') return 'text-amber-700';
    return 'text-sky-700';
  };

  const statusText = (status: HotspotStatus) => {
    if (status === 'Remediated') return '● Remediated';
    if (status === 'Drive Scheduled') return '● Drive Scheduled';
    if (status === 'Verified') return '● Verified';
    return '○ Reported';
  };

  return (
    <div className="space-y-6">
      {/* Top Identification Summary & Source Distribution */}
      <section
        data-tour="hotspots-header"
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-7 space-y-2">
          <h2 className="text-xl font-semibold text-slate-900">
            Pollution Hotspot Identification Registry
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Citizens and basin monitors log point-source discharges, sewage outfalls, and waste accumulation zones along the Narmada. Each report is scored by Dissolved Oxygen depletion, pH deviation, and turbidity to prioritize cleanup drives.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenReportModal}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Report New Hotspot
            </button>
            <button
              type="button"
              onClick={() => {
                exportHotspotsCsv(filtered);
                onExportSuccess?.('Exported pollution hotspots (CSV).');
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Hotspots CSV
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 space-y-2.5">
          <div className="text-xs font-medium text-slate-500">
            Identified Pollution Sources ({hotspots.length} total)
          </div>
          {sourceBreakdown.map(([source, count]) => {
            const pct = hotspots.length
              ? Math.round((count / hotspots.length) * 100)
              : 0;
            return (
              <div key={source} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">{source}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-700 rounded-full"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hotspots by ghat, city, or pollutant..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Critical', 'High', 'Moderate'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  severityFilter === sev
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by source type"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as 'All' | PollutionSourceType)
            }
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="All">All Sources</option>
            <option value="Industrial Effluent">Industrial Effluent</option>
            <option value="Untreated Sewage">Untreated Sewage</option>
            <option value="Plastic & Ritual Waste">Plastic & Ritual Waste</option>
            <option value="Sand Mining Siltation">Sand Mining Siltation</option>
            <option value="Agricultural Runoff">Agricultural Runoff</option>
          </select>

          <select
            aria-label="Filter by river stretch"
            value={stretchFilter}
            onChange={(e) =>
              setStretchFilter(e.target.value as 'All' | RiverStretch)
            }
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="All">All Basin Stretches</option>
            <option value="Upper Basin">Upper Basin</option>
            <option value="Central MP">Central MP</option>
            <option value="Nimar & Malwa">Nimar & Malwa</option>
            <option value="Lower Estuary">Lower Estuary</option>
          </select>
        </div>
      </section>

      {/* Hotspots Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">
            No pollution hotspots match your selected filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSeverityFilter('All');
              setSourceFilter('All');
              setStretchFilter('All');
            }}
            className="px-4 py-2 text-xs font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((hs) => {
            const linkedDrive = drives.find((d) => d.hotspotId === hs.id);
            const canRemediate =
              !hs.isBaselinePreview &&
              hs.status !== 'Remediated' &&
              (isAdmin || (currentUserId && hs.reporterId === currentUserId));

            return (
              <article
                key={hs.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Unboxed metadata header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {hs.stretch} · Km {hs.riverKm} · {hs.sourceType}
                    </span>
                    <span className={`font-medium ${severityColor(hs.severity)}`}>
                      {severityLabel(hs.severity)}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {hs.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {hs.locationName} · {statusText(hs.status)}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                      GPS {hs.lat.toFixed(4)}, {hs.lng.toFixed(4)}
                      {hs.gpsAccuracyMeters !== undefined
                        ? ` (±${hs.gpsAccuracyMeters}m)`
                        : ''}
                    </p>
                  </div>

                  {hs.photoUrl && (
                    <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <img
                        src={hs.photoUrl}
                        alt={hs.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover"
                      />
                    </div>
                  )}

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {hs.description}
                  </p>

                  {/* Metrics strip with hairline divider */}
                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block">Risk Index</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {hs.riskScore}/100
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">DO (mg/L)</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {hs.dissolvedOxygen.toFixed(1)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Turbidity</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {hs.turbidityNtu} NTU
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Verified By</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {hs.corroborationsCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">
                    Logged by {hs.reporterName}
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    {!hs.isBaselinePreview && hs.status !== 'Remediated' && (
                      <button
                        type="button"
                        disabled={corroboratedIds.has(hs.id)}
                        onClick={() => onCorroborate(hs)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                        {corroboratedIds.has(hs.id) ? 'Verified' : 'Corroborate'}
                      </button>
                    )}

                    {canRemediate && (
                      <button
                        type="button"
                        onClick={() => onMarkRemediated(hs)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-200 text-emerald-800 hover:bg-emerald-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Mark Remediated
                      </button>
                    )}

                    {!linkedDrive && hs.status !== 'Remediated' && (
                      <button
                        type="button"
                        onClick={() => onCreateDriveFromHotspot(hs)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Schedule Drive
                      </button>
                    )}

                    {linkedDrive && (
                      <span className="text-xs font-medium text-teal-800">
                        Linked: {linkedDrive.ghatName.split(',')[0]}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
