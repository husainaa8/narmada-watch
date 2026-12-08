import React, { useMemo, useRef, useState } from 'react';
import { Camera, Crosshair, Loader2, Trash2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  calculateHotspotRiskScore,
  type DriveSignup,
  type HotspotSeverity,
  type MonitoringStation,
  type PollutionHotspot,
  type PollutionSourceType,
  type RiverStretch,
  type WasteMaterialSource,
  type WasteProduct,
} from '../types/narmada';
import { findNearestNarmadaStation } from '../data/narmadaBaseline';

interface ReportHotspotModalProps {
  isOpen: boolean;
  preset?: {
    locationName: string;
    riverKm: number;
    lat: number;
    lng: number;
    stretch: RiverStretch;
  } | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    locationName: string;
    stretch: RiverStretch;
    riverKm: number;
    lat: number;
    lng: number;
    gpsAccuracyMeters?: number;
    photoUrl?: string;
    sourceType: PollutionSourceType;
    severity: HotspotSeverity;
    riskScore: number;
    description: string;
    phLevel: number;
    dissolvedOxygen: number;
    turbidityNtu: number;
  }) => Promise<void>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxSide = 1024;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ReportHotspotModal: React.FC<ReportHotspotModalProps> = ({
  isOpen,
  preset,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [locationName, setLocationName] = useState(preset?.locationName || '');
  const [stretch, setStretch] = useState<RiverStretch>(preset?.stretch || 'Central MP');
  const [riverKm, setRiverKm] = useState<number>(preset?.riverKm ?? 372);
  const [lat, setLat] = useState<number>(preset?.lat ?? 23.1125);
  const [lng, setLng] = useState<number>(preset?.lng ?? 79.9211);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | undefined>(
    undefined
  );
  const [gpsState, setGpsState] = useState<
    'idle' | 'locating' | 'locked' | 'unavailable'
  >('idle');
  const [gpsNote, setGpsNote] = useState('');

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceType, setSourceType] = useState<PollutionSourceType>('Untreated Sewage');
  const [severity, setSeverity] = useState<HotspotSeverity>('High');
  const [phLevel, setPhLevel] = useState<number>(7.8);
  const [dissolvedOxygen, setDissolvedOxygen] = useState<number>(4.5);
  const [turbidityNtu, setTurbidityNtu] = useState<number>(42);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const captureGps = React.useCallback((autoFillLocation: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState('unavailable');
      setGpsNote('GPS unavailable on this device — enter coordinates or pick a ghat.');
      return;
    }
    setGpsState('locating');
    setGpsNote('Acquiring current GPS fix...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const capturedLat = Number(pos.coords.latitude.toFixed(5));
        const capturedLng = Number(pos.coords.longitude.toFixed(5));
        const accuracy = Math.round(pos.coords.accuracy || 25);
        setLat(capturedLat);
        setLng(capturedLng);
        setGpsAccuracyMeters(accuracy);
        setGpsState('locked');

        const nearest = findNearestNarmadaStation(capturedLat, capturedLng);
        if (autoFillLocation) {
          setStretch(nearest.station.stretch);
          setRiverKm(nearest.station.riverKm);
          if (nearest.distanceKm <= 120) {
            setLocationName((prev) =>
              prev.trim()
                ? prev
                : `Near ${nearest.station.name}, ${nearest.station.city}`
            );
          }
        }
        setGpsNote(
          nearest.distanceKm <= 120
            ? `Locked (±${accuracy}m) · ${nearest.distanceKm} km from ${nearest.station.city} station`
            : `GPS locked (±${accuracy}m) · Outside basin corridor, mapped to nearest stretch (${nearest.station.stretch})`
        );
      },
      (geoErr) => {
        setGpsState('unavailable');
        setGpsNote(
          geoErr.code === 1
            ? 'Location permission denied — using selected Narmada coordinates.'
            : 'Could not obtain GPS fix — you can adjust coordinates manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 }
    );
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;
    if (preset) {
      setLocationName(preset.locationName);
      setRiverKm(preset.riverKm);
      setLat(preset.lat);
      setLng(preset.lng);
      setStretch(preset.stretch);
      setGpsState('idle');
      setGpsNote('Coordinates prefilled from selected Narmada station.');
    } else {
      captureGps(true);
    }
  }, [isOpen, preset, captureGps]);

  const riskScore = useMemo(
    () =>
      calculateHotspotRiskScore({
        severity,
        phLevel,
        dissolvedOxygen,
        turbidityNtu,
        sourceType,
      }),
    [severity, phLevel, dissolvedOxygen, turbidityNtu, sourceType]
  );

  if (!isOpen) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreviewUrl(compressed);
      setPhotoFileName(file.name);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to process selected photo.'
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const t = title.trim();
    const loc = locationName.trim();
    const desc = description.trim();
    if (t.length < BLUEPRINT_LIMITS.TITLE_MIN || t.length > BLUEPRINT_LIMITS.TITLE_MAX) {
      setError(`Title must be ${BLUEPRINT_LIMITS.TITLE_MIN}–${BLUEPRINT_LIMITS.TITLE_MAX} characters.`);
      return;
    }
    if (loc.length < BLUEPRINT_LIMITS.LOCATION_MIN || loc.length > BLUEPRINT_LIMITS.LOCATION_MAX) {
      setError(`Location must be ${BLUEPRINT_LIMITS.LOCATION_MIN}–${BLUEPRINT_LIMITS.LOCATION_MAX} characters.`);
      return;
    }
    if (desc.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN || desc.length > BLUEPRINT_LIMITS.DESCRIPTION_MAX) {
      setError(`Description must be ${BLUEPRINT_LIMITS.DESCRIPTION_MIN}–${BLUEPRINT_LIMITS.DESCRIPTION_MAX} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      let uploadedPhotoUrl: string | undefined;
      if (photoPreviewUrl) {
        const uploadRes = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: photoPreviewUrl }),
        });
        if (!uploadRes.ok) {
          const payload = (await uploadRes.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(payload.error || 'Photo upload failed.');
        }
        const uploadJson = (await uploadRes.json()) as { photoUrl: string };
        uploadedPhotoUrl = uploadJson.photoUrl;
      }

      await onSubmit({
        title: t,
        locationName: loc,
        stretch,
        riverKm: Math.max(0, Math.min(1350, Number(riverKm) || 0)),
        lat: Math.max(-90, Math.min(90, Number(lat) || 22.5)),
        lng: Math.max(-180, Math.min(180, Number(lng) || 77.5)),
        gpsAccuracyMeters,
        photoUrl: uploadedPhotoUrl,
        sourceType,
        severity,
        riskScore,
        description: desc,
        phLevel: Math.max(0, Math.min(14, Number(phLevel) || 7)),
        dissolvedOxygen: Math.max(0, Math.min(20, Number(dissolvedOxygen) || 5)),
        turbidityNtu: Math.max(0, Math.min(2000, Number(turbidityNtu) || 10)),
      });
      setTitle('');
      setDescription('');
      setPhotoPreviewUrl(null);
      setPhotoFileName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save incident report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto sm:hidden" />
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Report Water Pollution Incident
            </h2>
            <p className="text-xs text-slate-500">
              Upload field photo, auto-capture GPS location, and alert Narmada monitors
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          {/* Photo Capture / Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-700">
                Incident Photo (Camera or Gallery)
              </label>
              {photoPreviewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoPreviewUrl(null);
                    setPhotoFileName('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="text-xs text-rose-700 hover:text-rose-900 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handlePhotoChange(e)}
              className="hidden"
            />

            {photoPreviewUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={photoPreviewUrl}
                  alt="Preview of uploaded water pollution incident"
                  className="w-full h-44 object-cover"
                />
                <div className="px-3 py-1.5 bg-white/95 border-t border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                  <span className="truncate max-w-[220px]">
                    {photoFileName || 'Captured photo'}
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-teal-700 font-medium hover:text-teal-900 whitespace-nowrap"
                  >
                    Retake Photo
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[76px] border border-dashed border-slate-300 hover:border-teal-600 rounded-lg bg-slate-50 hover:bg-teal-50/40 transition-colors px-4 py-3 flex items-center justify-center gap-3 text-sm text-slate-700"
              >
                <Camera className="w-5 h-5 text-teal-700 shrink-0" />
                <span>Tap to take photo or upload pollution evidence (JPEG / PNG)</span>
              </button>
            )}
          </div>

          {/* Automatic GPS Location Block */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-800 inline-flex items-center gap-1.5">
                {gpsState === 'locating' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5 text-teal-700" />
                )}
                <span>
                  {gpsState === 'locked'
                    ? 'GPS Location Captured'
                    : gpsState === 'locating'
                    ? 'Capturing GPS...'
                    : 'Incident Coordinates'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => captureGps(true)}
                className="min-h-[36px] px-3 py-1 text-xs font-medium text-teal-800 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Use Current GPS
              </button>
            </div>

            {gpsNote && <p className="text-xs text-slate-600">{gpsNote}</p>}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  Latitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  Longitude
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  River Km
                </label>
                <input
                  type="number"
                  min={0}
                  max={1312}
                  value={riverKm}
                  onChange={(e) => setRiverKm(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Incident Title
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Plastic & Foam Accumulation near Tilwara Ghat"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ghat / Location Name
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                placeholder="e.g., Tilwara Ghat, Jabalpur"
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Basin Stretch
              </label>
              <select
                value={stretch}
                onChange={(e) => setStretch(e.target.value as RiverStretch)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Upper Basin">Upper Basin (0–300 km)</option>
                <option value="Central MP">Central MP (301–750 km)</option>
                <option value="Nimar & Malwa">Nimar & Malwa (751–1150 km)</option>
                <option value="Lower Estuary">Lower Estuary (1151–1312 km)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pollution Source
              </label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as PollutionSourceType)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Untreated Sewage">Untreated Sewage</option>
                <option value="Industrial Effluent">Industrial Effluent</option>
                <option value="Plastic & Ritual Waste">Plastic & Ritual Waste</option>
                <option value="Sand Mining Siltation">Sand Mining Siltation</option>
                <option value="Agricultural Runoff">Agricultural Runoff</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Observed Severity
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as HotspotSeverity)}
                className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
              </select>
            </div>
          </div>

          {/* Optional Field Kit Measurements */}
          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                DO (mg/L)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={20}
                value={dissolvedOxygen}
                onChange={(e) => setDissolvedOxygen(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                pH Level
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={14}
                value={phLevel}
                onChange={(e) => setPhLevel(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Turbidity (NTU)
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={turbidityNtu}
                onChange={(e) => setTurbidityNtu(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Incident Description
            </label>
            <textarea
              required
              rows={3}
              maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe discoloration, odor, outfall pipe location, or plastic/debris extent..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="text-xs text-slate-600">
              Risk Index:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {riskScore} / 100
              </span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
              >
                {submitting ? 'Uploading & Saving...' : 'Submit Incident Report'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface LogWaterReadingModalProps {
  isOpen: boolean;
  stations: MonitoringStation[];
  initialStationId?: string;
  onClose: () => void;
  onSubmit: (data: {
    stationId: string;
    stationName: string;
    riverKm: number;
    dissolvedOxygen: number;
    bod: number;
    ph: number;
    turbidityNtu: number;
    fecalColiform: number;
    tds: number;
    notes: string;
  }) => Promise<void>;
}

export const LogWaterReadingModal: React.FC<LogWaterReadingModalProps> = ({
  isOpen,
  stations,
  initialStationId,
  onClose,
  onSubmit,
}) => {
  const [stationId, setStationId] = useState(
    initialStationId || stations[0]?.id || 'st_jabalpur'
  );
  const [dissolvedOxygen, setDissolvedOxygen] = useState(6.2);
  const [bod, setBod] = useState(2.8);
  const [ph, setPh] = useState(7.5);
  const [turbidityNtu, setTurbidityNtu] = useState(18);
  const [fecalColiform, setFecalColiform] = useState(320);
  const [tds, setTds] = useState(220);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (initialStationId) setStationId(initialStationId);
  }, [initialStationId]);

  if (!isOpen) return null;

  const selectedStation =
    stations.find((s) => s.id === stationId) || stations[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        stationId: selectedStation.id,
        stationName: `${selectedStation.name} (${selectedStation.city})`,
        riverKm: selectedStation.riverKm,
        dissolvedOxygen: Math.max(0, Math.min(20, Number(dissolvedOxygen) || 0)),
        bod: Math.max(0, Math.min(200, Number(bod) || 0)),
        ph: Math.max(0, Math.min(14, Number(ph) || 7)),
        turbidityNtu: Math.max(0, Math.min(2000, Number(turbidityNtu) || 0)),
        fecalColiform: Math.max(0, Math.min(500000, Number(fecalColiform) || 0)),
        tds: Math.max(0, Math.min(50000, Number(tds) || 0)),
        notes: notes.trim().slice(0, BLUEPRINT_LIMITS.READING_NOTES_MAX),
      });
      setNotes('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save water reading.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Log Field Water Quality Reading
            </h2>
            <p className="text-xs text-slate-500">
              Update live station telemetry from handheld DO/pH/turbidity test kits
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Monitoring Station
            </label>
            <select
              value={stationId}
              onChange={(e) => setStationId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {stations.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.city} · Km {s.riverKm})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                DO (mg/L)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={20}
                value={dissolvedOxygen}
                onChange={(e) => setDissolvedOxygen(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                BOD (mg/L)
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={200}
                value={bod}
                onChange={(e) => setBod(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                pH
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={14}
                value={ph}
                onChange={(e) => setPh(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Turbidity (NTU)
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={turbidityNtu}
                onChange={(e) => setTurbidityNtu(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Coliform (MPN)
              </label>
              <input
                type="number"
                min={0}
                max={500000}
                value={fecalColiform}
                onChange={(e) => setFecalColiform(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                TDS (mg/L)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={tds}
                onChange={(e) => setTds(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sample Notes (optional)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.READING_NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Sampled 20m downstream of main bathing steps at 07:15"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Field Reading'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateDriveModalProps {
  isOpen: boolean;
  linkedHotspot: PollutionHotspot | null;
  hotspots: PollutionHotspot[];
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    ghatName: string;
    stretch: RiverStretch;
    riverKm: number;
    hotspotId: string;
    scheduledDate: string;
    targetWasteKg: number;
    maxVolunteers: number;
    focusSummary: string;
  }) => Promise<void>;
}

export const CreateDriveModal: React.FC<CreateDriveModalProps> = ({
  isOpen,
  linkedHotspot,
  hotspots,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [ghatName, setGhatName] = useState('');
  const [stretch, setStretch] = useState<RiverStretch>('Central MP');
  const [riverKm, setRiverKm] = useState(372);
  const [hotspotId, setHotspotId] = useState('general_basin');
  const [scheduledDate, setScheduledDate] = useState('2026-12-27 · 07:00 IST');
  const [targetWasteKg, setTargetWasteKg] = useState(400);
  const [maxVolunteers, setMaxVolunteers] = useState(50);
  const [focusSummary, setFocusSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (linkedHotspot) {
      setTitle(`${linkedHotspot.locationName.split(',')[0]} Cleanup Drive`);
      setGhatName(linkedHotspot.locationName);
      setStretch(linkedHotspot.stretch);
      setRiverKm(linkedHotspot.riverKm);
      setHotspotId(linkedHotspot.isBaselinePreview ? 'general_basin' : linkedHotspot.id);
      setFocusSummary(
        `Targeted shoreline cleanup & water quality check addressing: ${linkedHotspot.title}.`
      );
    }
  }, [linkedHotspot]);

  if (!isOpen) return null;

  const firestoreHotspots = hotspots.filter((h) => !h.isBaselinePreview);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setError('Drive title must be at least 3 characters.');
      return;
    }
    if (focusSummary.trim().length < BLUEPRINT_LIMITS.SUMMARY_MIN) {
      setError('Please describe the cleanup focus (min 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
        ghatName: ghatName.trim().slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
        stretch,
        riverKm: Math.max(0, Math.min(1350, Number(riverKm) || 0)),
        hotspotId: hotspotId || 'general_basin',
        scheduledDate: scheduledDate.trim().slice(0, BLUEPRINT_LIMITS.DATE_MAX),
        targetWasteKg: Math.max(10, Math.min(50000, Number(targetWasteKg) || 100)),
        maxVolunteers: Math.max(2, Math.min(2000, Number(maxVolunteers) || 25)),
        focusSummary: focusSummary.trim().slice(0, BLUEPRINT_LIMITS.SUMMARY_MAX),
      });
      setTitle('');
      setFocusSummary('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule cleanup drive.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 space-y-4 my-8">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Organize Narmada Cleanup Drive
            </h2>
            <p className="text-xs text-slate-500">
              Mobilize local volunteers around a river ghat or verified pollution hotspot
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Drive Title
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Bhedaghat Downstream Plastic Sweep"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ghat / Meeting Point
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                value={ghatName}
                onChange={(e) => setGhatName(e.target.value)}
                placeholder="e.g., Bhedaghat East Steps"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Scheduled Date & Time
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.DATE_MAX}
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                River Stretch
              </label>
              <select
                value={stretch}
                onChange={(e) => setStretch(e.target.value as RiverStretch)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Upper Basin">Upper Basin</option>
                <option value="Central MP">Central MP</option>
                <option value="Nimar & Malwa">Nimar & Malwa</option>
                <option value="Lower Estuary">Lower Estuary</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Linked Hotspot
              </label>
              <select
                value={hotspotId}
                onChange={(e) => setHotspotId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="general_basin">General Ghat Stretch</option>
                {firestoreHotspots.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                River Km
              </label>
              <input
                type="number"
                min={0}
                max={1312}
                value={riverKm}
                onChange={(e) => setRiverKm(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target kg
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={targetWasteKg}
                  onChange={(e) => setTargetWasteKg(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Max Vols
                </label>
                <input
                  type="number"
                  min={2}
                  max={2000}
                  value={maxVolunteers}
                  onChange={(e) => setMaxVolunteers(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Action Plan & Safety Notes
            </label>
            <textarea
              required
              rows={3}
              maxLength={BLUEPRINT_LIMITS.SUMMARY_MAX}
              value={focusSummary}
              onChange={(e) => setFocusSummary(e.target.value)}
              placeholder="Outline waste collection zones, sorting bins, and sampling kits..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish Cleanup Drive'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface LogWasteModalProps {
  signup: DriveSignup | null;
  onClose: () => void;
  onSubmit: (signup: DriveSignup, addedWasteKg: number, markCompleted: boolean) => Promise<void>;
}

export const LogWasteModal: React.FC<LogWasteModalProps> = ({
  signup,
  onClose,
  onSubmit,
}) => {
  const [addedKg, setAddedKg] = useState(12);
  const [markCompleted, setMarkCompleted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!signup) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (addedKg <= 0 || addedKg > 500) {
      setError('Enter a valid waste weight between 1 and 500 kg.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(signup, addedKg, markCompleted);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log collected waste.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Log Cleanup Waste Removed
            </h2>
            <p className="text-xs text-slate-500">{signup.driveTitle}</p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Weighed Plastic / Debris Collected (kg)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={addedKg}
              onChange={(e) => setAddedKg(Number(e.target.value))}
              className="w-full px-3 py-2 text-base font-mono border border-slate-200 rounded-lg"
            />
            <p className="text-xs text-slate-500 mt-1">
              Previously logged for this drive: {signup.wasteLoggedKg} kg
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={markCompleted}
              onChange={(e) => setMarkCompleted(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Mark my attendance as Completed for this drive
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Impact'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateWasteProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    materialSource: WasteMaterialSource;
    stretch: RiverStretch;
    ghatOrigin: string;
    wasteWeightKg: number;
    priceInr: number;
    stockCount: number;
    photoUrl?: string;
    craftDescription: string;
  }) => Promise<void>;
}

export const CreateWasteProductModal: React.FC<CreateWasteProductModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [materialSource, setMaterialSource] = useState<WasteMaterialSource>(
    'Recycled River Plastic'
  );
  const [stretch, setStretch] = useState<RiverStretch>('Central MP');
  const [ghatOrigin, setGhatOrigin] = useState('Gwarighat Steps, Jabalpur');
  const [wasteWeightKg, setWasteWeightKg] = useState(1.2);
  const [priceInr, setPriceInr] = useState(450);
  const [stockCount, setStockCount] = useState(10);
  const [craftDescription, setCraftDescription] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const userCut = Math.round((priceInr * BLUEPRINT_LIMITS.USER_SHARE_PERCENT) / 100);
  const devCut = Math.max(0, priceInr - userCut);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreviewUrl(compressed);
      setPhotoFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process craft photo.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanTitle = title.trim();
    const cleanGhat = ghatOrigin.trim();
    const cleanDesc = craftDescription.trim();

    if (cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setError('Product title must be at least 3 characters.');
      return;
    }
    if (cleanGhat.length < BLUEPRINT_LIMITS.LOCATION_MIN) {
      setError('Enter the ghat or river stretch where this waste was collected.');
      return;
    }
    if (wasteWeightKg <= 0 || wasteWeightKg > 500) {
      setError('Waste repurposed per unit must be between 0.1 and 500 kg.');
      return;
    }
    if (priceInr < 50 || priceInr > 50000) {
      setError('Price must be between ₹50 and ₹50,000.');
      return;
    }
    if (stockCount < 1 || stockCount > 500) {
      setError('Stock quantity must be between 1 and 500 units.');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.SUMMARY_MIN) {
      setError('Describe how the river waste was processed into this item.');
      return;
    }

    setSubmitting(true);
    try {
      let uploadedPhotoUrl: string | undefined;
      if (photoPreviewUrl) {
        const res = await fetch('/api/uploads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: photoPreviewUrl }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          photoUrl?: string;
          error?: string;
        };
        if (!res.ok || !body.photoUrl) {
          throw new Error(body.error || 'Failed to upload product photo.');
        }
        uploadedPhotoUrl = body.photoUrl;
      }

      await onSubmit({
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
        materialSource,
        stretch,
        ghatOrigin: cleanGhat.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
        wasteWeightKg: Number(wasteWeightKg),
        priceInr: Math.round(priceInr),
        stockCount: Math.round(stockCount),
        photoUrl: uploadedPhotoUrl,
        craftDescription: cleanDesc.slice(0, BLUEPRINT_LIMITS.SUMMARY_MAX),
      });
      setTitle('');
      setCraftDescription('');
      setPhotoPreviewUrl(null);
      setPhotoFileName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish product.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              List Best-from-Waste Craft
            </h2>
            <p className="text-xs text-slate-500">
              Earn 75% of every sale directly while 25% funds Narmada Watch development
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Product Photo (optional)
            </label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePhotoPick(e)}
              className="hidden"
            />
            {photoPreviewUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={photoPreviewUrl}
                  alt="Upcycled craft preview"
                  className="w-full h-40 object-cover"
                />
                <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 truncate">{photoFileName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhotoPreviewUrl(null);
                      setPhotoFileName('');
                    }}
                    className="text-rose-700 hover:text-rose-900 inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full min-h-[44px] px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Camera className="w-4 h-4 text-teal-700" />
                Upload Upcycled Product Photo
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Product Name
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Upcycled River-PET Ghat Bench Coasters (Set of 4)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Recovered Material Source
              </label>
              <select
                value={materialSource}
                onChange={(e) =>
                  setMaterialSource(e.target.value as WasteMaterialSource)
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Recycled River Plastic">Recycled River Plastic</option>
                <option value="Temple Floral Waste">Temple Floral Waste</option>
                <option value="River Silt & Clay">River Silt &amp; Clay</option>
                <option value="Driftwood & Reed">Driftwood &amp; Reed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Narmada River Stretch
              </label>
              <select
                value={stretch}
                onChange={(e) => setStretch(e.target.value as RiverStretch)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="Upper Basin">Upper Basin</option>
                <option value="Central MP">Central MP</option>
                <option value="Nimar & Malwa">Nimar &amp; Malwa</option>
                <option value="Lower Estuary">Lower Estuary</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Ghat Origin
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.LOCATION_MAX}
                value={ghatOrigin}
                onChange={(e) => setGhatOrigin(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Waste Repurposed per Unit (kg)
              </label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                max={500}
                value={wasteWeightKg}
                onChange={(e) => setWasteWeightKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Selling Price (₹ INR)
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                value={priceInr}
                onChange={(e) => setPriceInr(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Batch Stock Available
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={stockCount}
                onChange={(e) => setStockCount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* Live Revenue Split Preview */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div>
              <div className="font-sans text-slate-500">Unit Price</div>
              <div className="text-sm font-semibold text-slate-900">
                ₹{Math.max(0, Math.round(priceInr)).toLocaleString()}
              </div>
            </div>
            <div>
              <div className="font-sans text-slate-500">Your Cut (75%)</div>
              <div className="text-sm font-semibold text-emerald-700">
                ₹{userCut.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="font-sans text-slate-500">Developer (25%)</div>
              <div className="text-sm font-semibold text-teal-800">
                ₹{devCut.toLocaleString()}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Craft &amp; Processing Notes
            </label>
            <textarea
              required
              rows={3}
              maxLength={BLUEPRINT_LIMITS.SUMMARY_MAX}
              value={craftDescription}
              onChange={(e) => setCraftDescription(e.target.value)}
              placeholder="Explain how the collected river waste was washed, sorted, and upcycled..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish Product (+20 pts)'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface BuyWasteProductModalProps {
  product: WasteProduct | null;
  onClose: () => void;
  onConfirmPurchase: (
    product: WasteProduct,
    quantity: number,
    shippingCity: string
  ) => Promise<void>;
}

export const BuyWasteProductModal: React.FC<BuyWasteProductModalProps> = ({
  product,
  onClose,
  onConfirmPurchase,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [shippingCity, setShippingCity] = useState('Jabalpur');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    setQuantity(1);
    setError('');
  }, [product?.id]);

  if (!product) return null;

  const maxOrderQty = Math.min(20, Math.max(1, product.stockCount));
  const safeQty = Math.max(1, Math.min(maxOrderQty, quantity));
  const totalInr = safeQty * product.priceInr;
  const userShareInr = Math.round((totalInr * 75) / 100);
  const developerShareInr = totalInr - userShareInr;
  const repurposedKg = Number((safeQty * product.wasteWeightKg).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanCity = shippingCity.trim();
    if (cleanCity.length < 2) {
      setError('Enter a delivery city (at least 2 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmPurchase(
        product,
        safeQty,
        cleanCity.slice(0, BLUEPRINT_LIMITS.NAME_MAX)
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Purchase Best-from-Waste Item
            </h2>
            <p className="text-xs text-slate-500">
              {product.title} · {product.ghatOrigin}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Quantity (max {maxOrderQty})
              </label>
              <input
                type="number"
                min={1}
                max={maxOrderQty}
                value={safeQty}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Delivery City
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="border border-slate-200 bg-slate-50 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">
                Item Subtotal ({safeQty} × ₹{product.priceInr.toLocaleString()})
              </span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                ₹{totalInr.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-emerald-800">
                Citizen Creator Share (75% to {product.creatorName})
              </span>
              <span className="font-mono font-semibold tabular-nums text-emerald-700">
                ₹{userShareInr.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-teal-900">
                Developer &amp; Platform Share (25%)
              </span>
              <span className="font-mono font-semibold tabular-nums text-teal-800">
                ₹{developerShareInr.toLocaleString()}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between font-medium">
              <span className="text-slate-700">River Waste Repurposed</span>
              <span className="font-mono tabular-nums text-slate-900">
                {repurposedKg} kg
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || product.stockCount <= 0}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-60"
            >
              {submitting
                ? 'Confirming Order...'
                : `Confirm Order · ₹${totalInr.toLocaleString()}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
