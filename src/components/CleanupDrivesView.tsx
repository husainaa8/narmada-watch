import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Calendar,
  Scale,
  CheckCircle2,
  Droplets,
  Download,
} from 'lucide-react';
import { exportDrivesCsv } from '../utils/exportData';
import type {
  CleanupDrive,
  DriveSignup,
  DriveStatus,
  RiverStretch,
  VolunteerRole,
} from '../types/narmada';

interface CleanupDrivesViewProps {
  drives: CleanupDrive[];
  userSignups: DriveSignup[];
  onJoinDrive: (drive: CleanupDrive, role: VolunteerRole) => void;
  onCancelSignup: (signup: DriveSignup) => void;
  onOpenCreateDrive: () => void;
  onOpenLogWaste: (signup: DriveSignup) => void;
  onExportSuccess?: (label: string) => void;
}

export const CleanupDrivesView: React.FC<CleanupDrivesViewProps> = ({
  drives,
  userSignups,
  onJoinDrive,
  onCancelSignup,
  onOpenCreateDrive,
  onOpenLogWaste,
  onExportSuccess,
}) => {
  const [statusFilter, setStatusFilter] = useState<'All' | DriveStatus>('All');
  const [stretchFilter, setStretchFilter] = useState<'All' | RiverStretch>('All');
  const [selectedRoleMap, setSelectedRoleMap] = useState<Record<string, VolunteerRole>>({});
  const [imgError, setImgError] = useState<Record<string, boolean>>({});

  const signupByDriveId = useMemo(() => {
    const map = new Map<string, DriveSignup>();
    for (const s of userSignups) {
      if (s.attendanceStatus !== 'Cancelled') {
        map.set(s.driveId, s);
      }
    }
    return map;
  }, [userSignups]);

  const filteredDrives = useMemo(() => {
    return drives.filter((d) => {
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (stretchFilter !== 'All' && d.stretch !== stretchFilter) return false;
      return true;
    });
  }, [drives, statusFilter, stretchFilter]);

  const roles: VolunteerRole[] = [
    'Shoreline Cleanup',
    'Water Sampling Kit',
    'Waste Sorting & Weigh-in',
    'Community Outreach',
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Field Action Split Banner */}
      <section
        data-tour="drives-header"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
      >
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="text-xs text-slate-500">
              Citizen Participation · Narmada Basin Action Network
            </div>
            <h2 className="text-2xl font-semibold text-slate-900 leading-tight max-w-xl">
              Join coordinated ghat cleanups and shoreline water audits
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              Every drive targets a verified pollution hotspot along the Narmada. Sign up with a specific field role, check in at the ghat, and record weighed plastic and bio-waste diverted from the river.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenCreateDrive}
              className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Organize Cleanup Drive
            </button>
            <button
              type="button"
              onClick={() => {
                exportDrivesCsv(filteredDrives);
                onExportSuccess?.('Exported cleanup drives (CSV).');
              }}
              className="px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Drives CSV
            </button>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {drives.length} active basin drives ·{' '}
              {drives.reduce((acc, d) => acc + d.volunteerCount, 0)} registered volunteers
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 border-t lg:border-t-0 lg:border-l border-slate-200 bg-slate-100 min-h-[220px]">
          <div className="relative overflow-hidden border-r border-slate-200">
            {!imgError.ghat ? (
              <img
                src="/src/assets/images/narmada_ghat_cleanup_1796707787640.jpg"
                alt="Citizen volunteers clearing plastic waste along sandstone ghat steps beside the Narmada River"
                referrerPolicy="no-referrer"
                onError={() => setImgError((e) => ({ ...e, ghat: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-slate-100 text-slate-500 text-xs text-center gap-2">
                <Users className="w-6 h-6 text-teal-700" />
                <span>Ghat Cleanup Volunteers</span>
              </div>
            )}
          </div>
          <div className="relative overflow-hidden">
            {!imgError.sample ? (
              <img
                src="/src/assets/images/narmada_water_sampling_1796707789291.jpg"
                alt="Field hydrologist measuring dissolved oxygen in a Narmada River sample"
                referrerPolicy="no-referrer"
                onError={() => setImgError((e) => ({ ...e, sample: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-slate-100 text-slate-500 text-xs text-center gap-2">
                <Droplets className="w-6 h-6 text-teal-700" />
                <span>Citizen Water Sampling</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          {(['All', 'Upcoming', 'In Progress', 'Completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === status
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter drives by river stretch"
          value={stretchFilter}
          onChange={(e) =>
            setStretchFilter(e.target.value as 'All' | RiverStretch)
          }
          className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
        >
          <option value="All">All River Stretches</option>
          <option value="Upper Basin">Upper Basin</option>
          <option value="Central MP">Central MP</option>
          <option value="Nimar & Malwa">Nimar & Malwa</option>
          <option value="Lower Estuary">Lower Estuary</option>
        </select>
      </section>

      {/* Drives Grid */}
      {filteredDrives.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">
            No cleanup drives found for this filter.
          </p>
          <button
            type="button"
            onClick={onOpenCreateDrive}
            className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
          >
            Organize a Drive
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredDrives.map((drive) => {
            const signup = signupByDriveId.get(drive.id);
            const selectedRole = selectedRoleMap[drive.id] || 'Shoreline Cleanup';
            const wastePct = drive.targetWasteKg
              ? Math.min(
                  100,
                  Math.round((drive.collectedWasteKg / drive.targetWasteKg) * 100)
                )
              : 0;
            const spotsLeft = Math.max(0, drive.maxVolunteers - drive.volunteerCount);

            return (
              <article
                key={drive.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {drive.stretch} · Km {drive.riverKm}
                    </span>
                    <span
                      className={`font-medium ${
                        drive.status === 'Completed'
                          ? 'text-emerald-700'
                          : drive.status === 'In Progress'
                          ? 'text-amber-700'
                          : 'text-teal-700'
                      }`}
                    >
                      ● {drive.status}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {drive.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {drive.ghatName} · {drive.scheduledDate}
                    </p>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {drive.focusSummary}
                  </p>

                  {/* Progress Bars */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Waste Recovery Progress</span>
                      <span className="font-mono tabular-nums text-slate-800 font-medium">
                        {drive.collectedWasteKg} / {drive.targetWasteKg} kg ({wastePct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-700 rounded-full transition-all"
                        style={{ width: `${wastePct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>Coordinator: {drive.organizerName}</span>
                    <span className="font-mono tabular-nums">
                      {drive.volunteerCount} / {drive.maxVolunteers} volunteers ({spotsLeft} left)
                    </span>
                  </div>
                </div>

                {/* Signup / Impact Logging Controls */}
                <div className="pt-3 border-t border-slate-100">
                  {signup ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-emerald-800 font-medium inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Joined ({signup.role}) · {signup.wasteLoggedKg} kg logged
                      </div>
                      <div className="flex items-center gap-2">
                        {drive.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => onOpenLogWaste(signup)}
                            className="px-3 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Scale className="w-3.5 h-3.5" />
                            Log Waste
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onCancelSignup(signup)}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          Cancel RSVP
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Select volunteer role for ${drive.title}`}
                        value={selectedRole}
                        onChange={(e) =>
                          setSelectedRoleMap((prev) => ({
                            ...prev,
                            [drive.id]: e.target.value as VolunteerRole,
                          }))
                        }
                        className="flex-1 min-w-[160px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            Role: {r}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={
                          drive.status === 'Completed' || spotsLeft === 0
                        }
                        onClick={() => onJoinDrive(drive, selectedRole)}
                        className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0"
                      >
                        {drive.status === 'Completed'
                          ? 'Completed'
                          : spotsLeft === 0
                          ? 'Drive Full'
                          : 'Sign Up for Drive'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
