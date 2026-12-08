import {
  classifyWaterQuality,
  type BathingGhat,
  type CleanupDrive,
  type LeaderboardEntry,
  type MonitoringStation,
  type PollutionHotspot,
  type StationSeasonalComparison,
  type WasteOrder,
  type WasteProduct,
  type WaterReading,
} from '../types/narmada';

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return '\uFEFF' + lines.join('\r\n');
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportStationsCsv(stations: MonitoringStation[]): void {
  const headers = [
    'Station ID',
    'Station Name',
    'City',
    'State',
    'Stretch',
    'River Km',
    'Dissolved Oxygen (mg/L)',
    'BOD (mg/L)',
    'Fecal Coliform (MPN/100mL)',
    'pH',
    'Turbidity (NTU)',
    'TDS (mg/L)',
    'CPCB Class',
    'Status Label',
    'Trend',
    'Primary Pressure',
  ];
  const rows = stations.map((s) => {
    const q = classifyWaterQuality(s.dissolvedOxygen, s.bod, s.fecalColiform);
    return [
      s.id,
      s.name,
      s.city,
      s.state,
      s.stretch,
      s.riverKm,
      s.dissolvedOxygen.toFixed(2),
      s.bod.toFixed(2),
      s.fecalColiform,
      s.ph.toFixed(2),
      s.turbidityNtu.toFixed(1),
      s.tds,
      q.waterClass,
      q.label,
      s.trend,
      s.primaryPressure,
    ];
  });
  triggerDownload(
    `narmada-stations-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportSeasonalComparisonCsv(
  comparisons: StationSeasonalComparison[]
): void {
  const headers = [
    'Station',
    'City',
    'Stretch',
    'River Km',
    'Pre-Monsoon DO (mg/L)',
    'Monsoon DO (mg/L)',
    'Post-Monsoon DO (mg/L)',
    'Pre-Monsoon BOD (mg/L)',
    'Monsoon BOD (mg/L)',
    'Post-Monsoon BOD (mg/L)',
    'Pre-Monsoon Turbidity (NTU)',
    'Monsoon Turbidity (NTU)',
    'Post-Monsoon Turbidity (NTU)',
    'Pre-Monsoon Coliform (MPN)',
    'Monsoon Coliform (MPN)',
    'Post-Monsoon Coliform (MPN)',
  ];
  const rows = comparisons.map((c) => [
    c.stationName,
    c.city,
    c.stretch,
    c.riverKm,
    c.preMonsoon.dissolvedOxygen.toFixed(1),
    c.monsoon.dissolvedOxygen.toFixed(1),
    c.postMonsoon.dissolvedOxygen.toFixed(1),
    c.preMonsoon.bod.toFixed(1),
    c.monsoon.bod.toFixed(1),
    c.postMonsoon.bod.toFixed(1),
    c.preMonsoon.turbidityNtu.toFixed(1),
    c.monsoon.turbidityNtu.toFixed(1),
    c.postMonsoon.turbidityNtu.toFixed(1),
    c.preMonsoon.fecalColiform,
    c.monsoon.fecalColiform,
    c.postMonsoon.fecalColiform,
  ]);
  triggerDownload(
    `narmada-seasonal-comparison-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportBathingGhatsCsv(
  ghats: BathingGhat[],
  stations: MonitoringStation[]
): void {
  const stationById = new Map(stations.map((s) => [s.id, s]));
  const headers = [
    'Ghat Name',
    'City',
    'State',
    'Stretch',
    'River Km',
    'Latitude',
    'Longitude',
    'CPCB Bathing Suitability',
    'Linked Station DO (mg/L)',
    'Linked Station BOD (mg/L)',
    'Linked Station Coliform (MPN)',
    'Step Access',
    'Peak Crowd Season',
    'Safety Advisory',
    'Facilities',
    'Primary Pollution Watch',
  ];
  const rows = ghats.map((g) => {
    const st = stationById.get(g.linkedStationId);
    const q = st
      ? classifyWaterQuality(st.dissolvedOxygen, st.bod, st.fecalColiform)
      : null;
    return [
      g.name,
      g.city,
      g.state,
      g.stretch,
      g.riverKm,
      g.lat,
      g.lng,
      q ? `${q.waterClass} - ${q.label}` : 'Unknown',
      st ? st.dissolvedOxygen.toFixed(1) : '',
      st ? st.bod.toFixed(1) : '',
      st ? st.fecalColiform : '',
      g.stepAccess,
      g.peakCrowdSeason,
      g.currentAdvisory,
      g.facilities.join('; '),
      g.primaryWatch,
    ];
  });
  triggerDownload(
    `narmada-bathing-ghats-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportHotspotsCsv(hotspots: PollutionHotspot[]): void {
  const headers = [
    'ID',
    'Title',
    'Location',
    'Stretch',
    'River Km',
    'Latitude',
    'Longitude',
    'GPS Accuracy (m)',
    'Source Type',
    'Severity',
    'Status',
    'Risk Score',
    'pH',
    'Dissolved Oxygen (mg/L)',
    'Turbidity (NTU)',
    'Corroborations',
    'Reporter',
    'Description',
  ];
  const rows = hotspots.map((h) => [
    h.id,
    h.title,
    h.locationName,
    h.stretch,
    h.riverKm,
    h.lat,
    h.lng,
    h.gpsAccuracyMeters ?? '',
    h.sourceType,
    h.severity,
    h.status,
    h.riskScore,
    h.phLevel,
    h.dissolvedOxygen,
    h.turbidityNtu,
    h.corroborationsCount,
    h.reporterName,
    h.description,
  ]);
  triggerDownload(
    `narmada-hotspots-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportDrivesCsv(drives: CleanupDrive[]): void {
  const headers = [
    'ID',
    'Drive Title',
    'Ghat Name',
    'Stretch',
    'River Km',
    'Scheduled Date',
    'Status',
    'Target Waste (kg)',
    'Collected Waste (kg)',
    'Volunteers Registered',
    'Max Volunteers',
    'Organizer',
    'Focus Summary',
  ];
  const rows = drives.map((d) => [
    d.id,
    d.title,
    d.ghatName,
    d.stretch,
    d.riverKm,
    d.scheduledDate,
    d.status,
    d.targetWasteKg,
    d.collectedWasteKg,
    d.volunteerCount,
    d.maxVolunteers,
    d.organizerName,
    d.focusSummary,
  ]);
  triggerDownload(
    `narmada-cleanup-drives-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportLeaderboardCsv(entries: LeaderboardEntry[]): void {
  const headers = [
    'Rank',
    'Citizen Name',
    'City',
    'River Stretch',
    'Impact Score',
    'Waste Recovered (kg)',
    'Incidents Reported',
    'Drives Completed',
    'Water Readings Logged',
  ];
  const sorted = [...entries].sort((a, b) => b.totalScore - a.totalScore);
  const rows = sorted.map((e, i) => [
    i + 1,
    e.displayName,
    e.city,
    e.stretch,
    e.totalScore,
    e.wasteKg,
    e.incidentsReported,
    e.drivesCompleted,
    e.readingsLogged,
  ]);
  triggerDownload(
    `narmada-leaderboard-${dateStamp()}.csv`,
    buildCsv(headers, rows),
    'text/csv;charset=utf-8;'
  );
}

export function exportWasteMarketplaceCsv(
  products: WasteProduct[],
  orders: WasteOrder[]
): void {
  const headers = [
    'Record Type',
    'ID',
    'Item / Product',
    'Material Source',
    'Ghat Origin',
    'Creator (75% Recipient)',
    'Buyer / Stock',
    'Quantity',
    'Gross Amount (INR)',
    'Citizen Share 75% (INR)',
    'Developer Share 25% (INR)',
    'Waste Repurposed (kg)',
    'Status',
  ];

  const orderRows = orders.map((o) => [
    'Sale Order',
    o.id,
    o.productTitle,
    o.materialSource,
    o.ghatOrigin,
    o.creatorName,
    `${o.buyerName} (${o.shippingCity})`,
    o.quantity,
    o.totalAmountInr,
    o.userShareInr,
    o.developerShareInr,
    o.wasteRepurposedKg,
    o.orderStatus,
  ]);

  const productRows = products.map((p) => [
    'Catalog Listing',
    p.id,
    p.title,
    p.materialSource,
    p.ghatOrigin,
    p.creatorName,
    `${p.stockCount} in stock / ${p.soldCount} sold`,
    p.soldCount,
    p.priceInr * p.soldCount,
    Math.round(p.priceInr * p.soldCount * 0.75),
    p.priceInr * p.soldCount - Math.round(p.priceInr * p.soldCount * 0.75),
    Number((p.wasteWeightKg * p.soldCount).toFixed(2)),
    p.status,
  ]);

  triggerDownload(
    `narmada-best-from-waste-ledger-${dateStamp()}.csv`,
    buildCsv(headers, [...orderRows, ...productRows]),
    'text/csv;charset=utf-8;'
  );
}

export function exportFullBasinJson(payload: {
  stations: MonitoringStation[];
  seasonal: StationSeasonalComparison[];
  bathingGhats: BathingGhat[];
  hotspots: PollutionHotspot[];
  drives: CleanupDrive[];
  leaderboard: LeaderboardEntry[];
  readings: WaterReading[];
  wasteProducts?: WasteProduct[];
  wasteOrders?: WasteOrder[];
}): void {
  const bundle = {
    exportedAt: new Date().toISOString(),
    observatory: 'Narmada Watch (Amarkantak 0 km to Bharuch 1,312 km)',
    summary: {
      stationsCount: payload.stations.length,
      hotspotsCount: payload.hotspots.length,
      criticalHotspotsCount: payload.hotspots.filter(
        (h) => h.severity === 'Critical' && h.status !== 'Remediated'
      ).length,
      drivesCount: payload.drives.length,
      totalWasteRecoveredKg: payload.drives.reduce(
        (acc, d) => acc + d.collectedWasteKg,
        0
      ),
      bathingGhatsCount: payload.bathingGhats.length,
      wasteProductsCount: payload.wasteProducts?.length ?? 0,
      wasteGrossRevenueInr:
        payload.wasteOrders?.reduce((acc, o) => acc + o.totalAmountInr, 0) ?? 0,
    },
    ...payload,
  };
  triggerDownload(
    `narmada-watch-full-export-${dateStamp()}.json`,
    JSON.stringify(bundle, null, 2),
    'application/json;charset=utf-8;'
  );
}
