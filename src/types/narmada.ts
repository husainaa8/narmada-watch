export type RiverStretch =
  | 'Upper Basin'
  | 'Central MP'
  | 'Nimar & Malwa'
  | 'Lower Estuary';

export type PollutionSourceType =
  | 'Industrial Effluent'
  | 'Untreated Sewage'
  | 'Agricultural Runoff'
  | 'Plastic & Ritual Waste'
  | 'Sand Mining Siltation';

export type HotspotSeverity = 'Critical' | 'High' | 'Moderate';

export type HotspotStatus =
  | 'Reported'
  | 'Verified'
  | 'Drive Scheduled'
  | 'Remediated';

export type DriveStatus = 'Upcoming' | 'In Progress' | 'Completed';

export type VolunteerRole =
  | 'Shoreline Cleanup'
  | 'Water Sampling Kit'
  | 'Waste Sorting & Weigh-in'
  | 'Community Outreach';

export type AttendanceStatus =
  | 'Registered'
  | 'Checked In'
  | 'Completed'
  | 'Cancelled';

export type WaterQualityClass = 'Class A' | 'Class B' | 'Class C' | 'Class D';

export interface MonitoringStation {
  id: string;
  name: string;
  city: string;
  state: 'Madhya Pradesh' | 'Maharashtra' | 'Gujarat';
  stretch: RiverStretch;
  riverKm: number;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  dissolvedOxygen: number;
  bod: number;
  fecalColiform: number;
  ph: number;
  turbidityNtu: number;
  tds: number;
  trend: 'Improving' | 'Stable' | 'Degrading';
  historyBod: number[];
  historyDo: number[];
  primaryPressure: string;
}

export interface PollutionHotspot {
  id: string;
  title: string;
  locationName: string;
  stretch: RiverStretch;
  riverKm: number;
  lat: number;
  lng: number;
  sourceType: PollutionSourceType;
  severity: HotspotSeverity;
  status: HotspotStatus;
  riskScore: number;
  description: string;
  phLevel: number;
  dissolvedOxygen: number;
  turbidityNtu: number;
  corroborationsCount: number;
  photoUrl?: string;
  gpsAccuracyMeters?: number;
  reporterId: string;
  reporterName: string;
  createdAtIso?: string;
  isBaselinePreview?: boolean;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  stretch: RiverStretch;
  city: string;
  totalScore: number;
  wasteKg: number;
  incidentsReported: number;
  drivesCompleted: number;
  readingsLogged: number;
  isBaselinePreview?: boolean;
}

export interface CleanupDrive {
  id: string;
  title: string;
  ghatName: string;
  stretch: RiverStretch;
  riverKm: number;
  hotspotId: string;
  scheduledDate: string;
  targetWasteKg: number;
  collectedWasteKg: number;
  maxVolunteers: number;
  volunteerCount: number;
  status: DriveStatus;
  organizerId: string;
  organizerName: string;
  focusSummary: string;
  createdAtIso?: string;
  isBaselinePreview?: boolean;
}

export interface DriveSignup {
  id: string;
  driveId: string;
  userId: string;
  driveTitle: string;
  ghatName: string;
  scheduledDate: string;
  volunteerName: string;
  role: VolunteerRole;
  wasteLoggedKg: number;
  attendanceStatus: AttendanceStatus;
  createdAtIso?: string;
}

export interface WaterReading {
  id: string;
  stationId: string;
  stationName: string;
  riverKm: number;
  dissolvedOxygen: number;
  bod: number;
  ph: number;
  turbidityNtu: number;
  fecalColiform: number;
  tds: number;
  recordedBy: string;
  recorderName: string;
  notes: string;
  createdAtIso?: string;
}

export interface CitizenProfile {
  uid: string;
  displayName: string;
  email?: string;
  city?: string;
  totalWasteKg: number;
  drivesJoinedCount: number;
  hotspotsReportedCount: number;
  readingsLoggedCount: number;
}

export type SeasonKey = 'preMonsoon' | 'monsoon' | 'postMonsoon';

export interface SeasonalMetricSnapshot {
  dissolvedOxygen: number;
  bod: number;
  turbidityNtu: number;
  fecalColiform: number;
}

export interface StationSeasonalComparison {
  stationId: string;
  stationName: string;
  city: string;
  stretch: RiverStretch;
  riverKm: number;
  preMonsoon: SeasonalMetricSnapshot;
  monsoon: SeasonalMetricSnapshot;
  postMonsoon: SeasonalMetricSnapshot;
}

export interface BathingGhat {
  id: string;
  name: string;
  city: string;
  state: 'Madhya Pradesh' | 'Maharashtra' | 'Gujarat';
  stretch: RiverStretch;
  riverKm: number;
  lat: number;
  lng: number;
  linkedStationId: string;
  stepAccess: string;
  peakCrowdSeason: string;
  currentAdvisory: string;
  facilities: string[];
  primaryWatch: string;
  description: string;
}

export type WasteMaterialSource =
  | 'Recycled River Plastic'
  | 'Temple Floral Waste'
  | 'River Silt & Clay'
  | 'Driftwood & Reed';

export type WasteOrderStatus = 'Confirmed' | 'Dispatched' | 'Fulfilled';

export interface WasteProduct {
  id: string;
  title: string;
  materialSource: WasteMaterialSource;
  stretch: RiverStretch;
  ghatOrigin: string;
  wasteWeightKg: number;
  priceInr: number;
  userSharePercent: number;
  developerSharePercent: number;
  stockCount: number;
  soldCount: number;
  photoUrl?: string;
  craftDescription: string;
  creatorId: string;
  creatorName: string;
  status: 'Available' | 'Sold Out';
  createdAtIso?: string;
  isBaselinePreview?: boolean;
}

export interface WasteOrder {
  id: string;
  productId: string;
  productTitle: string;
  materialSource: WasteMaterialSource;
  ghatOrigin: string;
  quantity: number;
  unitPriceInr: number;
  totalAmountInr: number;
  userShareInr: number;
  developerShareInr: number;
  wasteRepurposedKg: number;
  buyerId: string;
  buyerName: string;
  creatorId: string;
  creatorName: string;
  shippingCity: string;
  orderStatus: WasteOrderStatus;
  createdAtIso?: string;
  isBaselinePreview?: boolean;
}

/**
 * Validation constants synced verbatim with firebase-blueprint.json
 */
export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  LOCATION_MIN: 2,
  LOCATION_MAX: 100,
  DESCRIPTION_MIN: 5,
  DESCRIPTION_MAX: 600,
  SUMMARY_MIN: 5,
  SUMMARY_MAX: 400,
  NOTE_MAX: 240,
  READING_NOTES_MAX: 280,
  NAME_MAX: 80,
  DATE_MAX: 40,
  USER_SHARE_PERCENT: 75,
  DEVELOPER_SHARE_PERCENT: 25,
} as const;

export function classifyWaterQuality(
  doMgL: number,
  bodMgL: number,
  coliformMpn: number
): {
  waterClass: WaterQualityClass;
  label: string;
  statusGlyph: string;
  toneClass: string;
  bgClass: string;
  borderClass: string;
} {
  if (doMgL >= 6.0 && bodMgL <= 2.0 && coliformMpn <= 50) {
    return {
      waterClass: 'Class A',
      label: 'Nominal · Drinking Source',
      statusGlyph: '●',
      toneClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-200',
    };
  }
  if (doMgL >= 5.0 && bodMgL <= 3.0 && coliformMpn <= 500) {
    return {
      waterClass: 'Class B',
      label: 'Outdoor Bathing Safe',
      statusGlyph: '●',
      toneClass: 'text-teal-700',
      bgClass: 'bg-teal-50',
      borderClass: 'border-teal-200',
    };
  }
  if (doMgL >= 4.0 && bodMgL <= 6.0) {
    return {
      waterClass: 'Class C',
      label: 'Moderate Stress',
      statusGlyph: '▲',
      toneClass: 'text-amber-700',
      bgClass: 'bg-amber-50',
      borderClass: 'border-amber-200',
    };
  }
  return {
    waterClass: 'Class D',
    label: 'Critical Stress',
    statusGlyph: '✖',
    toneClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
  };
}

export function calculateHotspotRiskScore(params: {
  severity: HotspotSeverity;
  phLevel: number;
  dissolvedOxygen: number;
  turbidityNtu: number;
  sourceType: PollutionSourceType;
}): number {
  let score = params.severity === 'Critical' ? 52 : params.severity === 'High' ? 36 : 22;
  if (params.dissolvedOxygen < 4) score += 20;
  else if (params.dissolvedOxygen < 5.5) score += 11;
  if (params.phLevel < 6.5 || params.phLevel > 8.5) score += 12;
  if (params.turbidityNtu > 50) score += 12;
  else if (params.turbidityNtu > 20) score += 6;
  if (
    params.sourceType === 'Industrial Effluent' ||
    params.sourceType === 'Untreated Sewage'
  ) {
    score += 8;
  }
  return Math.max(10, Math.min(100, Math.round(score)));
}
