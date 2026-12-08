import React from 'react';
import { Scale, CheckCircle2, Award, LogIn, LogOut } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CitizenProfile,
  CleanupDrive,
  DriveSignup,
  PollutionHotspot,
  WasteOrder,
  WasteProduct,
  WaterReading,
} from '../types/narmada';

interface CitizenProgressViewProps {
  user: User | null;
  profile: CitizenProfile | null;
  userSignups: DriveSignup[];
  hotspots: PollutionHotspot[];
  drives: CleanupDrive[];
  readings: WaterReading[];
  wasteProducts: WasteProduct[];
  wasteOrders: WasteOrder[];
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenLogWaste: (signup: DriveSignup) => void;
  onCancelSignup: (signup: DriveSignup) => void;
  onNavigateDrives: () => void;
  onNavigateWasteMarket: () => void;
}

export const CitizenProgressView: React.FC<CitizenProgressViewProps> = ({
  user,
  profile,
  userSignups,
  hotspots,
  drives,
  readings,
  wasteProducts,
  wasteOrders,
  onSignIn,
  onSignOut,
  onOpenLogWaste,
  onCancelSignup,
  onNavigateDrives,
  onNavigateWasteMarket,
}) => {
  const activeSignups = userSignups.filter((s) => s.attendanceStatus !== 'Cancelled');
  const totalWasteLogged =
    profile?.totalWasteKg ??
    activeSignups.reduce((acc, s) => acc + s.wasteLoggedKg, 0);
  const drivesJoined = profile?.drivesJoinedCount ?? activeSignups.length;
  const myHotspotsCount = user
    ? hotspots.filter((h) => h.reporterId === user.uid).length
    : 0;
  const myReadingsCount = user
    ? readings.filter((r) => r.recordedBy === user.uid).length
    : 0;
  const myCraftRevenueInr = user
    ? wasteOrders
        .filter((o) => o.creatorId === user.uid)
        .reduce((acc, o) => acc + o.userShareInr, 0)
    : 0;
  const myCraftsListedCount = user
    ? wasteProducts.filter((p) => p.creatorId === user.uid).length
    : 0;

  const communityTotalWaste = drives.reduce((acc, d) => acc + d.collectedWasteKg, 0);
  const communityVolunteers = drives.reduce((acc, d) => acc + d.volunteerCount, 0);
  const remediatedCount = hotspots.filter((h) => h.status === 'Remediated').length;

  const milestones = [
    {
      title: 'First Ghat Signup',
      requirement: 'Join at least 1 Narmada cleanup drive',
      unlocked: drivesJoined >= 1,
      progress: `${Math.min(1, drivesJoined)} / 1`,
    },
    {
      title: 'Hotspot Identifier',
      requirement: 'Report 1 verified pollution hotspot',
      unlocked: myHotspotsCount >= 1,
      progress: `${Math.min(1, myHotspotsCount)} / 1`,
    },
    {
      title: 'River Water Sentinel',
      requirement: 'Log 2 field water quality readings',
      unlocked: myReadingsCount >= 2,
      progress: `${Math.min(2, myReadingsCount)} / 2`,
    },
    {
      title: '25 kg Shoreline Defender',
      requirement: 'Divert 25 kg of river waste across drives',
      unlocked: totalWasteLogged >= 25,
      progress: `${Math.min(25, Math.round(totalWasteLogged))} / 25 kg`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Citizen Account & Impact Summary */}
      {!user ? (
        <section
          data-tour="progress-header"
          className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4"
        >
          <Award className="w-9 h-9 text-teal-700 mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-xl font-semibold text-slate-900">
              Track Your Narmada Stewardship Progress
            </h2>
            <p className="text-sm text-slate-600">
              Sign in with Google to save your cleanup drive signups, log weighed waste recovered from ghats, and maintain your personal pollution reporting history.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            Sign In with Google
          </button>
        </section>
      ) : (
        <section
          data-tour="progress-header"
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Citizen Impact Ledger</div>
              <h2 className="text-xl font-semibold text-slate-900">
                {user.displayName || 'Narmada Volunteer'}
              </h2>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 text-xs font-medium border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="text-xs text-slate-500">Waste Diverted</div>
              <div className="text-3xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {totalWasteLogged}
                <span className="text-xs text-slate-400 ml-1">kg</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Drives Joined</div>
              <div className="text-3xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {drivesJoined}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Hotspots Reported</div>
              <div className="text-3xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {myHotspotsCount}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Water Readings</div>
              <div className="text-3xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                {myReadingsCount}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-600">
              Best-from-Waste Creator Earnings (75% share):{' '}
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                ₹{myCraftRevenueInr.toLocaleString()}
              </span>{' '}
              across {myCraftsListedCount} listed batches
            </div>
            <button
              type="button"
              onClick={onNavigateWasteMarket}
              className="text-teal-800 hover:text-teal-950 font-medium whitespace-nowrap"
            >
              Open Waste Market →
            </button>
          </div>
        </section>
      )}

      {/* Milestones */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Basin Stewardship Milestones
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {milestones.filter((m) => m.unlocked).length} / {milestones.length} achieved
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {milestones.map((m) => (
            <div
              key={m.title}
              className={`p-4 rounded-lg border ${
                m.unlocked
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span
                  className={`font-medium ${
                    m.unlocked ? 'text-emerald-800' : 'text-slate-500'
                  }`}
                >
                  {m.unlocked ? '● Unlocked' : '○ In Progress'}
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  {m.progress}
                </span>
              </div>
              <div className="text-sm font-semibold text-slate-900">{m.title}</div>
              <p className="text-xs text-slate-600 mt-1">{m.requirement}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Active Drive Signups Table */}
      {user && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                My Cleanup Drive Participation Log
              </h3>
              <p className="text-xs text-slate-500">
                Record collected waste weights after each ghat drive to update basin progress
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateDrives}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
            >
              Browse Drives →
            </button>
          </div>

          {activeSignups.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                You haven&apos;t signed up for any cleanup drives yet.
              </p>
              <button
                type="button"
                onClick={onNavigateDrives}
                className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors"
              >
                Find a Drive Near a Hotspot
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 font-medium">
                    <th className="py-2.5 px-4">Drive & Ghat</th>
                    <th className="py-2.5 px-3">Schedule</th>
                    <th className="py-2.5 px-3">Assigned Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Waste Logged</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeSignups.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.driveTitle}</div>
                        <div className="text-xs text-slate-500">{s.ghatName}</div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-600">
                        {s.scheduledDate}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-700">{s.role}</td>
                      <td className="py-3 px-3 text-xs font-medium text-teal-700">
                        {s.attendanceStatus === 'Completed' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                          </span>
                        ) : (
                          `● ${s.attendanceStatus}`
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                        {s.wasteLoggedKg} kg
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenLogWaste(s)}
                            className="px-2.5 py-1 text-xs font-medium bg-teal-700 text-white rounded hover:bg-teal-800 inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Scale className="w-3 h-3" />
                            Log kg
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelSignup(s)}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-200 text-slate-600 rounded hover:bg-slate-50 whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Community Basin Impact Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          Collective Narmada Basin Progress
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 border-t border-slate-100">
          <div>
            <div className="text-xs text-slate-500">Total Waste Diverted Across Drives</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {communityTotalWaste.toLocaleString()} kg
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Active Drive Registrations</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {communityVolunteers.toLocaleString()} citizens
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Hotspots Remediated</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
              {remediatedCount} / {hotspots.length}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
