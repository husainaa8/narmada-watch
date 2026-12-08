import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  X,
} from 'lucide-react';

export type GuideTabTarget =
  | 'map'
  | 'hotspots'
  | 'drives'
  | 'waste'
  | 'leaderboard'
  | 'progress';

export interface UsagePointerStep {
  id: string;
  indexLabel: string;
  title: string;
  summary: string;
  actionHint: string;
  pointsLabel: string;
  tab: GuideTabTarget;
  mapSubView?: 'observatory' | 'stations' | 'ghats';
  selector: string;
}

export const USAGE_POINTER_STEPS: UsagePointerStep[] = [
  {
    id: 'report-incident',
    indexLabel: '01',
    title: 'Report Pollution with Photo & GPS',
    summary:
      'Tap Report Pollution Hotspot to snap or upload a riverbank photo, automatically capture your current GPS latitude and longitude (±m accuracy), and describe the discharge or waste.',
    actionHint: 'Tap Report Pollution Hotspot (or Report in the mobile bar)',
    pointsLabel: '+25 pts per incident',
    tab: 'map',
    mapSubView: 'observatory',
    selector: '[data-tour="report-btn"]',
  },
  {
    id: 'basin-map',
    indexLabel: '02',
    title: 'Basin Map, Seasonal Trends & Bathing Ghats',
    summary:
      'Click any ghat station, hotspot pin, or drive marker on the map, compare Pre-Monsoon, Monsoon, and Post-Monsoon water trends, check bathing ghat safety, or export CSV/JSON datasets.',
    actionHint: 'Switch between Basin Map, Stations & Seasonal Trends, and Bathing Ghats',
    pointsLabel: '+15 pts per water reading',
    tab: 'map',
    mapSubView: 'observatory',
    selector: '[data-tour="map-subview"]',
  },
  {
    id: 'hotspots-registry',
    indexLabel: '03',
    title: 'Verify Reports & Mobilize Cleanup Drives',
    summary:
      'Filter pollution incidents by Narmada stretch, severity, or source type. Confirm neighbor reports with Corroborate or launch a coordinated ghat drive directly from any critical hotspot.',
    actionHint: 'Use the filters and Corroborate / Create Drive controls',
    pointsLabel: '+10 pts per verification',
    tab: 'hotspots',
    selector: '[data-tour="hotspots-header"]',
  },
  {
    id: 'cleanup-drives',
    indexLabel: '04',
    title: 'Join Ghat Drives & Weigh Recovered Waste',
    summary:
      'Pick a field volunteer role such as Shoreline Cleanup or Water Sampling Kit, sign up for an upcoming drive, and log the kilograms of river waste recovered on site.',
    actionHint: 'Choose a role on any drive card and log weighed kg',
    pointsLabel: '+10 pts signup · +2 pts/kg',
    tab: 'drives',
    selector: '[data-tour="drives-header"]',
  },
  {
    id: 'waste-market',
    indexLabel: '05',
    title: 'Sell & Buy Best-from-Waste Crafts',
    summary:
      'List upcycled river plastic, floral incense, silt clay, or driftwood crafts recovered from ghats. Each sale automatically credits 75% to the citizen maker and 25% to platform development.',
    actionHint: 'List Upcycled Craft or Buy & Support Split',
    pointsLabel: '+20 pts listing · +15 pts purchase',
    tab: 'waste',
    selector: '[data-tour="waste-header"]',
  },
  {
    id: 'local-leaderboards',
    indexLabel: '06',
    title: 'Filter Local Stretch Leaderboards',
    summary:
      'Compare active citizen stewards across the full river or filter by Upper Basin, Central MP, Nimar & Malwa, or Lower Estuary. Set your home ghat city to represent your local chapter.',
    actionHint: 'Filter by river stretch or update your Local Chapter',
    pointsLabel: 'Updated live on every action',
    tab: 'leaderboard',
    selector: '[data-tour="leaderboard-header"]',
  },
  {
    id: 'citizen-progress',
    indexLabel: '07',
    title: 'Track Milestones & Personal Ledger',
    summary:
      'Review your unlocked stewardship milestones, total waste diverted, Best-from-Waste earnings, and drive registrations. Sign in with Google anytime to sync to Firestore.',
    actionHint: 'Sign in with Google to save reports across devices',
    pointsLabel: 'Personal stewardship ledger',
    tab: 'progress',
    selector: '[data-tour="progress-header"]',
  },
];

interface UsageGuideSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onStartPointerAt: (stepIndex: number) => void;
}

export const UsageGuideSheet: React.FC<UsageGuideSheetProps> = ({
  isOpen,
  onClose,
  onStartPointerAt,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="usage-guide-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* Mobile bottom-sheet drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 bg-slate-300 rounded-full" />
        </div>

        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="space-y-0.5">
            <h3
              id="usage-guide-title"
              className="text-lg font-semibold text-slate-900"
            >
              How to Use Narmada Watch
            </h3>
            <p className="text-xs text-slate-500">
              Field guide and interactive on-screen pointers for citizens and monitors
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close usage guide"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-6">
          {/* Primary Launch Callout */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900">
                Interactive On-Screen Pointers
              </div>
              <p className="text-xs text-slate-600 leading-relaxed max-w-md">
                Follow a 6-step walkthrough that points directly to each live map control, photo &amp; GPS form, cleanup roster, and leaderboard filter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartPointerAt(0);
              }}
              className="min-h-[44px] px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Navigation className="w-3.5 h-3.5" />
              Start Live Pointers
            </button>
          </div>

          {/* Numbered Editorial Pointer Directory */}
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            {USAGE_POINTER_STEPS.map((step, idx) => (
              <div
                key={step.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 max-w-lg">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold tabular-nums text-teal-800">
                      {step.indexLabel}.
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {step.title}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {step.summary}
                  </p>
                  <div className="text-[11px] text-slate-500 font-mono tabular-nums pt-0.5">
                    {step.pointsLabel}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPointerAt(idx);
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Point on Screen
                </button>
              </div>
            ))}
          </div>

          {/* Field Tips & Impact Scoring Reference */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="border border-slate-200 rounded-xl p-4 space-y-2.5 bg-slate-50/70">
              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-teal-700" />
                Photo &amp; GPS Capture Tips
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Allow browser Location access so GPS latitude, longitude, and accuracy (±m) fill in automatically.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Photos are automatically resized and compressed before upload so field reports work over mobile data.
                  </span>
                </li>
              </ul>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50/70">
              <div className="text-xs font-semibold text-slate-900">
                Stewardship Impact Scoring
              </div>
              <div className="divide-y divide-slate-200 text-xs">
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600">Submit photo + GPS incident</span>
                  <span className="font-mono font-semibold tabular-nums text-teal-800">
                    +25 pts
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600">Log station water reading</span>
                  <span className="font-mono font-semibold tabular-nums text-teal-800">
                    +15 pts
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600">Corroborate report or join drive</span>
                  <span className="font-mono font-semibold tabular-nums text-teal-800">
                    +10 pts
                  </span>
                </div>
                <div className="pt-1.5 flex items-center justify-between gap-2">
                  <span className="text-slate-600">Weighed river waste recovered</span>
                  <span className="font-mono font-semibold tabular-nums text-teal-800">
                    +2 pts/kg
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface InteractivePointerOverlayProps {
  stepIndex: number | null;
  onChangeStep: (nextIndex: number) => void;
  onClose: () => void;
  onOpenOverview: () => void;
}

interface HighlightBox {
  top: number;
  left: number;
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
}

export const InteractivePointerOverlay: React.FC<
  InteractivePointerOverlayProps
> = ({ stepIndex, onChangeStep, onClose, onOpenOverview }) => {
  const [box, setBox] = useState<HighlightBox | null>(null);
  const step =
    stepIndex !== null ? USAGE_POINTER_STEPS[stepIndex] || null : null;

  useEffect(() => {
    if (stepIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (
        e.key === 'ArrowRight' &&
        stepIndex < USAGE_POINTER_STEPS.length - 1
      ) {
        onChangeStep(stepIndex + 1);
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        onChangeStep(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepIndex, onChangeStep, onClose]);

  useLayoutEffect(() => {
    if (!step) {
      setBox(null);
      return;
    }

    let cancelled = false;
    let attempts = 0;
    let scrollTimer: number | undefined;
    let retryTimer: number | undefined;

    const measure = () => {
      if (cancelled) return;
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) {
        if (attempts < 12) {
          attempts += 1;
          retryTimer = window.setTimeout(measure, 40);
        } else {
          setBox(null);
        }
        return;
      }

      const rect = el.getBoundingClientRect();
      const pad = 6;
      setBox({
        top: Math.max(0, rect.top - pad),
        left: Math.max(0, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      });
    };

    const scrollAndMeasure = () => {
      if (cancelled) return;
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (!el) {
        if (attempts < 12) {
          attempts += 1;
          retryTimer = window.setTimeout(scrollAndMeasure, 40);
        } else {
          setBox(null);
        }
        return;
      }

      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      el.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
      measure();
      scrollTimer = window.setTimeout(measure, 240);
    };

    const rafId = window.requestAnimationFrame(scrollAndMeasure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (scrollTimer) window.clearTimeout(scrollTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, [step]);

  if (stepIndex === null || !step) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === USAGE_POINTER_STEPS.length - 1;

  // Compute floating card placement anchored to target rect
  let cardStyle: React.CSSProperties = {
    left: '50%',
    bottom: '84px',
    transform: 'translateX(-50%)',
  };
  let placeBelow = true;
  let arrowLeftPx = 180;

  if (box) {
    const cardWidth = Math.min(360, box.viewportWidth - 32);
    const bottomSafeInset = box.viewportWidth < 768 ? 84 : 24;
    const spaceBelow =
      box.viewportHeight - (box.top + box.height) - bottomSafeInset;
    const spaceAbove = box.top - 16;
    placeBelow = spaceBelow >= 210 || spaceBelow >= spaceAbove;

    const targetCenterX = box.left + box.width / 2;
    const clampedLeft = Math.max(
      16,
      Math.min(
        targetCenterX - cardWidth / 2,
        box.viewportWidth - cardWidth - 16
      )
    );
    arrowLeftPx = Math.max(
      20,
      Math.min(targetCenterX - clampedLeft - 8, cardWidth - 36)
    );

    if (placeBelow) {
      const topPos = Math.min(
        box.top + box.height + 14,
        box.viewportHeight - bottomSafeInset - 220
      );
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        top: `${Math.max(16, topPos)}px`,
      };
    } else {
      const bottomPos = Math.max(
        bottomSafeInset,
        box.viewportHeight - box.top + 14
      );
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        bottom: `${bottomPos}px`,
      };
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      role="dialog"
      aria-modal="false"
      aria-label={`Usage pointer ${step.indexLabel} of ${USAGE_POINTER_STEPS.length}`}
    >
      {/* 4-panel spotlight scrim keeping target element crisp */}
      {box ? (
        <>
          <div
            onClick={onClose}
            className="fixed left-0 right-0 top-0 bg-slate-950/45 pointer-events-auto transition-opacity duration-150"
            style={{ height: `${Math.max(0, box.top)}px` }}
          />
          <div
            onClick={onClose}
            className="fixed left-0 right-0 bottom-0 bg-slate-950/45 pointer-events-auto transition-opacity duration-150"
            style={{ top: `${box.top + box.height}px` }}
          />
          <div
            onClick={onClose}
            className="fixed left-0 bg-slate-950/45 pointer-events-auto transition-opacity duration-150"
            style={{
              top: `${box.top}px`,
              height: `${box.height}px`,
              width: `${Math.max(0, box.left)}px`,
            }}
          />
          <div
            onClick={onClose}
            className="fixed right-0 bg-slate-950/45 pointer-events-auto transition-opacity duration-150"
            style={{
              top: `${box.top}px`,
              height: `${box.height}px`,
              left: `${box.left + box.width}px`,
            }}
          />

          {/* Crisp Teal Target Ring */}
          <div
            aria-hidden="true"
            className="fixed rounded-xl border-2 border-teal-400 shadow-[0_0_0_2px_rgba(255,255,255,0.85)] pointer-events-none transition-all duration-150"
            style={{
              top: `${box.top}px`,
              left: `${box.left}px`,
              width: `${box.width}px`,
              height: `${box.height}px`,
            }}
          />
        </>
      ) : (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/45 pointer-events-auto"
        />
      )}

      {/* Floating Directional Pointer Card */}
      <div
        className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-2xl p-4 space-y-3 pointer-events-auto w-[calc(100%-2rem)] max-w-[360px]"
        style={cardStyle}
      >
        {/* Directional Pointer Caret */}
        {box && (
          <div
            aria-hidden="true"
            className={`absolute w-3.5 h-3.5 bg-white border-slate-200 rotate-45 ${
              placeBelow
                ? '-top-2 border-l border-t'
                : '-bottom-2 border-r border-b'
            }`}
            style={{ left: `${arrowLeftPx}px` }}
          />
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-mono tabular-nums text-teal-800">
              Pointer {step.indexLabel} of{' '}
              {String(USAGE_POINTER_STEPS.length).padStart(2, '0')} ·{' '}
              {step.pointsLabel}
            </div>
            <h4 className="text-sm font-semibold text-slate-900">
              {step.title}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pointers"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 -mt-1 -mr-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">{step.summary}</p>

        <div className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
          {step.actionHint}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenOverview();
            }}
            className="min-h-[40px] px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors whitespace-nowrap"
          >
            All Pointers
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {!isFirst && (
              <button
                type="button"
                onClick={() => onChangeStep(stepIndex - 1)}
                className="min-h-[40px] px-3 text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  onChangeStep(stepIndex + 1);
                }
              }}
              className="min-h-[40px] px-3.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>{isLast ? 'Finish Tour' : 'Next Pointer'}</span>
              {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
