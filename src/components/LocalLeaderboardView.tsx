import React, { useMemo, useState } from 'react';
import { Award, MapPin, Download } from 'lucide-react';
import type { LeaderboardEntry, RiverStretch } from '../types/narmada';
import { exportLeaderboardCsv } from '../utils/exportData';

interface LocalLeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserId?: string;
  userStretch?: RiverStretch;
  userCity?: string;
  onUpdateLocalRegion?: (stretch: RiverStretch, city: string) => Promise<void>;
  onExportSuccess?: (label: string) => void;
}

type SortMetric =
  | 'totalScore'
  | 'wasteKg'
  | 'incidentsReported'
  | 'drivesCompleted';

export const LocalLeaderboardView: React.FC<LocalLeaderboardViewProps> = ({
  entries,
  currentUserId,
  userStretch,
  userCity,
  onUpdateLocalRegion,
  onExportSuccess,
}) => {
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');
  const [sortMetric, setSortMetric] = useState<SortMetric>('totalScore');
  const [editingCity, setEditingCity] = useState(userCity || 'Jabalpur');
  const [editingStretch, setEditingStretch] = useState<RiverStretch>(
    userStretch || 'Central MP'
  );
  const [savingRegion, setSavingRegion] = useState(false);

  React.useEffect(() => {
    if (userCity) setEditingCity(userCity);
    if (userStretch) setEditingStretch(userStretch);
  }, [userCity, userStretch]);

  const ranked = useMemo(() => {
    return [...entries]
      .filter((e) => stretchFilter === 'All' || e.stretch === stretchFilter)
      .sort((a, b) => b[sortMetric] - a[sortMetric]);
  }, [entries, stretchFilter, sortMetric]);

  const topThree = ranked.slice(0, 3);
  const myRankIndex = currentUserId
    ? ranked.findIndex((e) => e.uid === currentUserId)
    : -1;

  const handleSaveRegion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateLocalRegion || !editingCity.trim()) return;
    setSavingRegion(true);
    try {
      await onUpdateLocalRegion(editingStretch, editingCity.trim());
    } finally {
      setSavingRegion(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Local Region Selector */}
      <section
        data-tour="leaderboard-header"
        className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
      >
        <div className="lg:col-span-7 space-y-2">
          <h2 className="text-xl font-semibold text-slate-900">
            Local Narmada Stewardship Leaderboards
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Citizens earn impact points for verified pollution reports (+25 pts), field water readings (+15 pts), drive participation (+10 pts), and weighed waste recovered (+2 pts/kg). Filter by river stretch to see local leaders in your ghat corridor.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                exportLeaderboardCsv(ranked);
                onExportSuccess?.('Exported regional leaderboard (CSV).');
              }}
              className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Leaderboard CSV
            </button>
          </div>
        </div>

        {currentUserId && onUpdateLocalRegion ? (
          <form
            onSubmit={handleSaveRegion}
            className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 space-y-2.5"
          >
            <div className="text-xs font-medium text-slate-600 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-teal-700" />
              Your Local Leaderboard Chapter
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Your river stretch"
                value={editingStretch}
                onChange={(e) => setEditingStretch(e.target.value as RiverStretch)}
                className="px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg"
              >
                <option value="Upper Basin">Upper Basin</option>
                <option value="Central MP">Central MP</option>
                <option value="Nimar & Malwa">Nimar & Malwa</option>
                <option value="Lower Estuary">Lower Estuary</option>
              </select>
              <input
                type="text"
                maxLength={60}
                value={editingCity}
                onChange={(e) => setEditingCity(e.target.value)}
                placeholder="City / Ghat"
                className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={savingRegion}
              className="w-full py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60"
            >
              {savingRegion ? 'Updating Chapter...' : 'Save Local Chapter'}
            </button>
          </form>
        ) : (
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 text-xs text-slate-500">
            {myRankIndex >= 0 ? (
              <span>
                Your current rank in this view:{' '}
                <strong className="font-mono text-slate-900">
                  #{myRankIndex + 1}
                </strong>
              </span>
            ) : (
              <span>
                Sign in and log an incident, reading, or cleanup to appear on your local Narmada stretch leaderboard.
              </span>
            )}
          </div>
        )}
      </section>

      {/* Filter Controls */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          {(['All', 'Upper Basin', 'Central MP', 'Nimar & Malwa', 'Lower Estuary'] as const).map(
            (stretch) => (
              <button
                key={stretch}
                type="button"
                onClick={() => setStretchFilter(stretch)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  stretchFilter === stretch
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {stretch === 'All' ? 'All Basin' : stretch}
              </button>
            )
          )}
        </div>

        <select
          aria-label="Rank leaderboard by metric"
          value={sortMetric}
          onChange={(e) => setSortMetric(e.target.value as SortMetric)}
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
        >
          <option value="totalScore">Rank by Impact Points</option>
          <option value="wasteKg">Rank by Waste Removed (kg)</option>
          <option value="incidentsReported">Rank by Incidents Reported</option>
          <option value="drivesCompleted">Rank by Drives Completed</option>
        </select>
      </section>

      {/* Top 3 Local Stewards */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const isSelf = entry.uid === currentUserId;
            return (
              <div
                key={entry.uid}
                className={`bg-white border rounded-xl p-5 space-y-3 ${
                  isSelf ? 'border-teal-600' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono font-semibold text-teal-800">
                    0{idx + 1}. {idx === 0 ? 'Basin Lead' : 'Top Contributor'}
                  </span>
                  <span>
                    {entry.city} · {entry.stretch}
                  </span>
                </div>
                <div className="text-lg font-semibold text-slate-900">
                  {entry.displayName} {isSelf ? '(You)' : ''}
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 block">Points</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {entry.totalScore}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Waste</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {entry.wasteKg} kg
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Reports</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {entry.incidentsReported}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Ranked Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {ranked.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Award className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-600">
              No citizen records in this basin stretch yet.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 font-medium">
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-4">Citizen</th>
                  <th className="py-2.5 px-3">Local Stretch</th>
                  <th className="py-2.5 px-3 text-right">Incidents</th>
                  <th className="py-2.5 px-3 text-right">Drives</th>
                  <th className="py-2.5 px-3 text-right">Waste (kg)</th>
                  <th className="py-2.5 px-4 text-right">Impact Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {ranked.map((entry, idx) => {
                  const isSelf = entry.uid === currentUserId;
                  return (
                    <tr
                      key={entry.uid}
                      className={
                        isSelf ? 'bg-teal-50/60 font-medium' : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-4 text-slate-900">
                        {entry.displayName}{' '}
                        {isSelf && (
                          <span className="text-xs text-teal-800 ml-1">(You)</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        {entry.city} · {entry.stretch}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {entry.incidentsReported}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {entry.drivesCompleted}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {entry.wasteKg}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {entry.totalScore}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
