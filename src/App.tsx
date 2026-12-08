import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  Database,
  LogIn,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  Map as MapIcon,
  AlertTriangle,
  Camera,
  Users,
  Compass,
  Download,
  ShoppingBag,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutCitizen,
} from './firebase';
import {
  BASELINE_DRIVES,
  BASELINE_HOTSPOTS,
  BASELINE_LEADERBOARD,
  BASELINE_WASTE_ORDERS,
  BASELINE_WASTE_PRODUCTS,
  NARMADA_BATHING_GHATS,
  NARMADA_STATIONS,
  buildSeasonalComparisons,
} from './data/narmadaBaseline';
import {
  BLUEPRINT_LIMITS,
  type CitizenProfile,
  type CleanupDrive,
  type DriveSignup,
  type LeaderboardEntry,
  type MonitoringStation,
  type PollutionHotspot,
  type RiverStretch,
  type VolunteerRole,
  type WasteMaterialSource,
  type WasteOrder,
  type WasteOrderStatus,
  type WasteProduct,
  type WaterReading,
} from './types/narmada';
import { NarmadaBasinMap } from './components/NarmadaBasinMap';
import { WaterStationsView } from './components/WaterStationsView';
import { BathingGhatsView } from './components/BathingGhatsView';
import { HotspotsView } from './components/HotspotsView';
import { CleanupDrivesView } from './components/CleanupDrivesView';
import { WasteMarketplaceView } from './components/WasteMarketplaceView';
import { CitizenProgressView } from './components/CitizenProgressView';
import { LocalLeaderboardView } from './components/LocalLeaderboardView';
import {
  BuyWasteProductModal,
  CreateDriveModal,
  CreateWasteProductModal,
  LogWasteModal,
  LogWaterReadingModal,
  ReportHotspotModal,
} from './components/Modals';
import {
  InteractivePointerOverlay,
  USAGE_POINTER_STEPS,
  UsageGuideSheet,
} from './components/UsageGuide';
import { WebsiteHome } from './components/WebsiteHome';
import { exportFullBasinJson } from './utils/exportData';

type ActiveTab =
  | 'home'
  | 'map'
  | 'hotspots'
  | 'drives'
  | 'waste'
  | 'leaderboard'
  | 'progress';

function formatTimestamp(ts: unknown): string | undefined {
  if (!ts) return undefined;
  if (typeof ts === 'string') return ts;
  if (typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return undefined;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [mapSubView, setMapSubView] = useState<
    'observatory' | 'stations' | 'ghats'
  >('observatory');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CitizenProfile | null>(null);

  const [cloudHotspots, setCloudHotspots] = useState<PollutionHotspot[]>([]);
  const [cloudDrives, setCloudDrives] = useState<CleanupDrive[]>([]);
  const [cloudLeaderboard, setCloudLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [userSignups, setUserSignups] = useState<DriveSignup[]>([]);
  const [corroboratedIds, setCorroboratedIds] = useState<Set<string>>(new Set());
  const [waterReadings, setWaterReadings] = useState<WaterReading[]>([]);
  const [cloudWasteProducts, setCloudWasteProducts] = useState<WasteProduct[]>([]);
  const [cloudWasteOrders, setCloudWasteOrders] = useState<WasteOrder[]>([]);
  const [hasLoadedCloud, setHasLoadedCloud] = useState(false);
  const [hasLoadedWasteCloud, setHasLoadedWasteCloud] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedingWaste, setSeedingWaste] = useState(false);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  // Modals state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPreset, setReportPreset] = useState<{
    locationName: string;
    riverKm: number;
    lat: number;
    lng: number;
    stretch: RiverStretch;
  } | null>(null);

  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [readingStationId, setReadingStationId] = useState<string | undefined>(
    undefined
  );

  const [createDriveOpen, setCreateDriveOpen] = useState(false);
  const [driveHotspotTarget, setDriveHotspotTarget] =
    useState<PollutionHotspot | null>(null);

  const [wasteModalSignup, setWasteModalSignup] = useState<DriveSignup | null>(
    null
  );
  const [createWasteOpen, setCreateWasteOpen] = useState(false);
  const [buyingProduct, setBuyingProduct] = useState<WasteProduct | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [pointerStepIndex, setPointerStepIndex] = useState<number | null>(null);

  const goToPointerStep = useCallback((idx: number) => {
    const step = USAGE_POINTER_STEPS[idx];
    if (!step) {
      setPointerStepIndex(null);
      return;
    }
    setActiveTab(step.tab);
    if (step.mapSubView) {
      setMapSubView(step.mapSubView);
    }
    setMobileNavOpen(false);
    setPointerStepIndex(idx);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setCloudHotspots([]);
        setCloudDrives([]);
        setCloudLeaderboard([]);
        setUserSignups([]);
        setCorroboratedIds(new Set());
        setWaterReadings([]);
        setCloudWasteProducts([]);
        setCloudWasteOrders([]);
        setHasLoadedCloud(false);
        setHasLoadedWasteCloud(false);
      }
    });
    return unsub;
  }, []);

  // Ensure user profile & leaderboard entry exist when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const uid = user.uid;
    const userRef = doc(db, 'users', uid);
    const lbRef = doc(db, 'leaderboard', uid);

    (async () => {
      try {
        const snap = await getDoc(userRef);
        if (!active) return;
        const displayName = (user.displayName || 'Narmada Citizen')
          .trim()
          .slice(0, BLUEPRINT_LIMITS.NAME_MAX);

        if (!snap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName,
            email: (user.email || '').slice(0, 160),
            city: 'Narmada Basin',
            totalWasteKg: 0,
            drivesJoinedCount: 0,
            hotspotsReportedCount: 0,
            readingsLoggedCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (active) {
            setProfile({
              uid,
              displayName,
              email: user.email || '',
              city: 'Narmada Basin',
              totalWasteKg: 0,
              drivesJoinedCount: 0,
              hotspotsReportedCount: 0,
              readingsLoggedCount: 0,
            });
          }
        } else {
          const d = snap.data();
          setProfile({
            uid,
            displayName: d.displayName,
            email: d.email,
            city: d.city,
            totalWasteKg: Number(d.totalWasteKg || 0),
            drivesJoinedCount: Number(d.drivesJoinedCount || 0),
            hotspotsReportedCount: Number(d.hotspotsReportedCount || 0),
            readingsLoggedCount: Number(d.readingsLoggedCount || 0),
          });
        }

        const lbSnap = await getDoc(lbRef);
        if (active && !lbSnap.exists()) {
          await setDoc(lbRef, {
            uid,
            displayName,
            stretch: 'Central MP',
            city: 'Jabalpur',
            totalScore: 0,
            wasteKg: 0,
            incidentsReported: 0,
            drivesCompleted: 0,
            readingsLogged: 0,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Live Firestore subscriptions when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    const hotspotsQuery = query(
      collection(db, 'hotspots'),
      where('status', 'in', [
        'Reported',
        'Verified',
        'Drive Scheduled',
        'Remediated',
      ]),
      limit(50)
    );
    const unsubHotspots = onSnapshot(
      hotspotsQuery,
      (snap) => {
        const list: PollutionHotspot[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: d.title,
            locationName: d.locationName,
            stretch: d.stretch,
            riverKm: Number(d.riverKm),
            lat: Number(d.lat),
            lng: Number(d.lng),
            sourceType: d.sourceType,
            severity: d.severity,
            status: d.status,
            riskScore: Number(d.riskScore),
            description: d.description,
            phLevel: Number(d.phLevel),
            dissolvedOxygen: Number(d.dissolvedOxygen),
            turbidityNtu: Number(d.turbidityNtu),
            corroborationsCount: Number(d.corroborationsCount || 1),
            photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
            gpsAccuracyMeters:
              typeof d.gpsAccuracyMeters === 'number'
                ? d.gpsAccuracyMeters
                : undefined,
            reporterId: d.reporterId,
            reporterName: d.reporterName,
            createdAtIso: formatTimestamp(d.createdAt),
            isBaselinePreview: false,
          };
        });
        setCloudHotspots(list);
        setHasLoadedCloud(true);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'hotspots');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    );

    const drivesQuery = query(
      collection(db, 'drives'),
      where('status', 'in', ['Upcoming', 'In Progress', 'Completed']),
      limit(40)
    );
    const unsubDrives = onSnapshot(
      drivesQuery,
      (snap) => {
        const list: CleanupDrive[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: d.title,
            ghatName: d.ghatName,
            stretch: d.stretch,
            riverKm: Number(d.riverKm),
            hotspotId: d.hotspotId,
            scheduledDate: d.scheduledDate,
            targetWasteKg: Number(d.targetWasteKg),
            collectedWasteKg: Number(d.collectedWasteKg || 0),
            maxVolunteers: Number(d.maxVolunteers),
            volunteerCount: Number(d.volunteerCount || 0),
            status: d.status,
            organizerId: d.organizerId,
            organizerName: d.organizerName,
            focusSummary: d.focusSummary,
            createdAtIso: formatTimestamp(d.createdAt),
            isBaselinePreview: false,
          };
        });
        setCloudDrives(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'drives');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    );

    const signupsQuery = query(
      collection(db, 'driveSignups'),
      where('userId', '==', uid),
      limit(40)
    );
    const unsubSignups = onSnapshot(
      signupsQuery,
      (snap) => {
        const list: DriveSignup[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            driveId: d.driveId,
            userId: d.userId,
            driveTitle: d.driveTitle,
            ghatName: d.ghatName,
            scheduledDate: d.scheduledDate,
            volunteerName: d.volunteerName,
            role: d.role,
            wasteLoggedKg: Number(d.wasteLoggedKg || 0),
            attendanceStatus: d.attendanceStatus,
            createdAtIso: formatTimestamp(d.createdAt),
          };
        });
        setUserSignups(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'driveSignups');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    );

    // One-time read for user's hotspot verifications & water readings
    (async () => {
      try {
        const verQ = query(
          collection(db, 'hotspotVerifications'),
          where('userId', '==', uid),
          limit(50)
        );
        const verSnap = await getDocs(verQ);
        const ids = new Set<string>();
        verSnap.docs.forEach((d) => {
          const hId = d.data().hotspotId;
          if (typeof hId === 'string') ids.add(hId);
        });
        setCorroboratedIds(ids);

        const readQ = query(
          collection(db, 'waterReadings'),
          where('riverKm', '>=', 0),
          limit(50)
        );
        const readSnap = await getDocs(readQ);
        const reads: WaterReading[] = readSnap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            stationId: d.stationId,
            stationName: d.stationName,
            riverKm: Number(d.riverKm),
            dissolvedOxygen: Number(d.dissolvedOxygen),
            bod: Number(d.bod),
            ph: Number(d.ph),
            turbidityNtu: Number(d.turbidityNtu),
            fecalColiform: Number(d.fecalColiform),
            tds: Number(d.tds),
            recordedBy: d.recordedBy,
            recorderName: d.recorderName,
            notes: d.notes || '',
            createdAtIso: formatTimestamp(d.createdAt),
          };
        });
        setWaterReadings(reads);
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'waterReadings');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    })();

    const lbQuery = query(
      collection(db, 'leaderboard'),
      where('totalScore', '>=', 0),
      limit(50)
    );
    const unsubLeaderboard = onSnapshot(
      lbQuery,
      (snap) => {
        const list: LeaderboardEntry[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: docSnap.id,
            displayName: d.displayName,
            stretch: d.stretch,
            city: d.city,
            totalScore: Number(d.totalScore || 0),
            wasteKg: Number(d.wasteKg || 0),
            incidentsReported: Number(d.incidentsReported || 0),
            drivesCompleted: Number(d.drivesCompleted || 0),
            readingsLogged: Number(d.readingsLogged || 0),
            isBaselinePreview: false,
          };
        });
        setCloudLeaderboard(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'leaderboard');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    );

    const wasteProductsQuery = query(
      collection(db, 'wasteProducts'),
      where('status', 'in', ['Available', 'Sold Out']),
      limit(50)
    );
    const unsubWasteProducts = onSnapshot(
      wasteProductsQuery,
      (snap) => {
        const list: WasteProduct[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: d.title,
            materialSource: d.materialSource,
            stretch: d.stretch,
            ghatOrigin: d.ghatOrigin,
            wasteWeightKg: Number(d.wasteWeightKg || 0),
            priceInr: Number(d.priceInr || 0),
            userSharePercent: Number(d.userSharePercent || 75),
            developerSharePercent: Number(d.developerSharePercent || 25),
            stockCount: Number(d.stockCount || 0),
            soldCount: Number(d.soldCount || 0),
            photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
            craftDescription: d.craftDescription || '',
            creatorId: d.creatorId,
            creatorName: d.creatorName,
            status: d.status,
            createdAtIso: formatTimestamp(d.createdAt),
            isBaselinePreview: false,
          };
        });
        setCloudWasteProducts(list);
        setHasLoadedWasteCloud(true);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'wasteProducts');
        } catch (wrapped) {
          setBannerError(
            wrapped instanceof Error ? wrapped.message : String(wrapped)
          );
        }
      }
    );

    const mapOrderDoc = (docSnap: { id: string; data: () => Record<string, unknown> }): WasteOrder => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        productId: String(d.productId || ''),
        productTitle: String(d.productTitle || ''),
        materialSource: d.materialSource as WasteMaterialSource,
        ghatOrigin: String(d.ghatOrigin || ''),
        quantity: Number(d.quantity || 1),
        unitPriceInr: Number(d.unitPriceInr || 0),
        totalAmountInr: Number(d.totalAmountInr || 0),
        userShareInr: Number(d.userShareInr || 0),
        developerShareInr: Number(d.developerShareInr || 0),
        wasteRepurposedKg: Number(d.wasteRepurposedKg || 0),
        buyerId: String(d.buyerId || ''),
        buyerName: String(d.buyerName || ''),
        creatorId: String(d.creatorId || ''),
        creatorName: String(d.creatorName || ''),
        shippingCity: String(d.shippingCity || ''),
        orderStatus: d.orderStatus as WasteOrderStatus,
        createdAtIso: formatTimestamp(d.createdAt),
        isBaselinePreview: false,
      };
    };

    const userIsAdmin = Boolean(
      user.email === 'hussinasi08@gmail.com' && user.emailVerified
    );

    let unsubOrdersAdmin: (() => void) | undefined;
    let unsubOrdersBuyer: (() => void) | undefined;
    let unsubOrdersCreator: (() => void) | undefined;

    if (userIsAdmin) {
      const adminOrdersQ = query(collection(db, 'wasteOrders'), limit(50));
      unsubOrdersAdmin = onSnapshot(
        adminOrdersQ,
        (snap) => {
          setCloudWasteOrders(snap.docs.map(mapOrderDoc));
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'wasteOrders');
          } catch (wrapped) {
            setBannerError(
              wrapped instanceof Error ? wrapped.message : String(wrapped)
            );
          }
        }
      );
    } else {
      let buyerOrders: WasteOrder[] = [];
      let creatorOrders: WasteOrder[] = [];
      const syncMergedOrders = () => {
        const merged = new Map<string, WasteOrder>();
        [...buyerOrders, ...creatorOrders].forEach((o) => merged.set(o.id, o));
        setCloudWasteOrders(Array.from(merged.values()));
      };

      unsubOrdersBuyer = onSnapshot(
        query(collection(db, 'wasteOrders'), where('buyerId', '==', uid), limit(30)),
        (snap) => {
          buyerOrders = snap.docs.map(mapOrderDoc);
          syncMergedOrders();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'wasteOrders');
          } catch (wrapped) {
            setBannerError(
              wrapped instanceof Error ? wrapped.message : String(wrapped)
            );
          }
        }
      );

      unsubOrdersCreator = onSnapshot(
        query(collection(db, 'wasteOrders'), where('creatorId', '==', uid), limit(30)),
        (snap) => {
          creatorOrders = snap.docs.map(mapOrderDoc);
          syncMergedOrders();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'wasteOrders');
          } catch (wrapped) {
            setBannerError(
              wrapped instanceof Error ? wrapped.message : String(wrapped)
            );
          }
        }
      );
    }

    return () => {
      unsubHotspots();
      unsubDrives();
      unsubSignups();
      unsubLeaderboard();
      unsubWasteProducts();
      unsubOrdersAdmin?.();
      unsubOrdersBuyer?.();
      unsubOrdersCreator?.();
    };
  }, [authReady, user]);

  // Merge latest citizen field water readings onto baseline stations
  const liveStations = useMemo<MonitoringStation[]>(() => {
    if (waterReadings.length === 0) return NARMADA_STATIONS;
    const latestByStation = new Map<string, WaterReading>();
    for (const r of waterReadings) {
      const existing = latestByStation.get(r.stationId);
      if (
        !existing ||
        (r.createdAtIso && (!existing.createdAtIso || r.createdAtIso > existing.createdAtIso))
      ) {
        latestByStation.set(r.stationId, r);
      }
    }
    return NARMADA_STATIONS.map((st) => {
      const latest = latestByStation.get(st.id);
      if (!latest) return st;
      return {
        ...st,
        dissolvedOxygen: latest.dissolvedOxygen,
        bod: latest.bod,
        ph: latest.ph,
        turbidityNtu: latest.turbidityNtu,
        fecalColiform: latest.fecalColiform,
        tds: latest.tds,
      };
    });
  }, [waterReadings]);

  // Use live cloud hotspots/drives if present, else show curated Narmada baseline preview
  const displayedHotspots = useMemo(
    () => (cloudHotspots.length > 0 ? cloudHotspots : BASELINE_HOTSPOTS),
    [cloudHotspots]
  );

  const displayedDrives = useMemo(
    () => (cloudDrives.length > 0 ? cloudDrives : BASELINE_DRIVES),
    [cloudDrives]
  );

  const displayedLeaderboard = useMemo(() => {
    if (cloudLeaderboard.length === 0) return BASELINE_LEADERBOARD;
    // Merge live Firestore leaderboard entries with baseline community benchmarks without duplicating UIDs
    const cloudUids = new Set(cloudLeaderboard.map((e) => e.uid));
    return [
      ...cloudLeaderboard,
      ...BASELINE_LEADERBOARD.filter((b) => !cloudUids.has(b.uid)),
    ];
  }, [cloudLeaderboard]);

  const displayedWasteProducts = useMemo(
    () =>
      cloudWasteProducts.length > 0
        ? cloudWasteProducts
        : BASELINE_WASTE_PRODUCTS,
    [cloudWasteProducts]
  );

  const displayedWasteOrders = useMemo(
    () =>
      cloudWasteOrders.length > 0 ? cloudWasteOrders : BASELINE_WASTE_ORDERS,
    [cloudWasteOrders]
  );

  const joinedDriveIds = useMemo(() => {
    const set = new Set<string>();
    userSignups.forEach((s) => {
      if (s.attendanceStatus !== 'Cancelled') set.add(s.driveId);
    });
    return set;
  }, [userSignups]);

  const isAdmin = Boolean(
    user?.email === 'hussinasi08@gmail.com' && user?.emailVerified
  );

  const requireAuth = async (): Promise<User | null> => {
    if (user) return user;
    try {
      const signedInUser = await signInWithGoogle();
      showToast(`Signed in as ${signedInUser.displayName || 'Citizen'}`);
      return signedInUser;
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled.'
      );
      return null;
    }
  };

  const ensureUserDocs = useCallback(async (activeUser: User) => {
    const uid = activeUser.uid;
    const displayName = (activeUser.displayName || 'Narmada Citizen')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.NAME_MAX);
    const userRef = doc(db, 'users', uid);
    const lbRef = doc(db, 'leaderboard', uid);

    const [userSnap, lbSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(lbRef),
    ]);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName,
        email: (activeUser.email || '').slice(0, 160),
        city: 'Narmada Basin',
        totalWasteKg: 0,
        drivesJoinedCount: 0,
        hotspotsReportedCount: 0,
        readingsLoggedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!lbSnap.exists()) {
      await setDoc(lbRef, {
        uid,
        displayName,
        stretch: 'Central MP',
        city: 'Jabalpur',
        totalScore: 0,
        wasteKg: 0,
        incidentsReported: 0,
        drivesCompleted: 0,
        readingsLogged: 0,
        updatedAt: serverTimestamp(),
      });
    }
  }, []);

  // Explicit 1-click baseline seeding into Firestore (<= 10 docs)
  const handleSeedCloudBaseline = async () => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    setSeeding(true);
    setBannerError(null);
    try {
      await ensureUserDocs(activeUser);
      const displayName = (activeUser.displayName || 'Basin Coordinator')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.NAME_MAX);

      // Seed 5 key hotspots first (skipping any doc IDs that already exist)
      const starterHotspots = BASELINE_HOTSPOTS.slice(0, 5);
      const hotspotSnaps = await Promise.all(
        starterHotspots.map((hs) => getDoc(doc(db, 'hotspots', hs.id)))
      );

      const hotspotBatch = writeBatch(db);
      let hotspotWrites = 0;
      starterHotspots.forEach((hs, idx) => {
        if (hotspotSnaps[idx].exists()) return;
        const ref = doc(db, 'hotspots', hs.id);
        hotspotBatch.set(ref, {
          title: hs.title,
          locationName: hs.locationName,
          stretch: hs.stretch,
          riverKm: hs.riverKm,
          lat: hs.lat,
          lng: hs.lng,
          sourceType: hs.sourceType,
          severity: hs.severity,
          status: 'Reported',
          riskScore: hs.riskScore,
          description: hs.description,
          phLevel: hs.phLevel,
          dissolvedOxygen: hs.dissolvedOxygen,
          turbidityNtu: hs.turbidityNtu,
          corroborationsCount: 1,
          reporterId: activeUser.uid,
          reporterName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        hotspotWrites += 1;
      });
      if (hotspotWrites > 0) {
        await hotspotBatch.commit();
      }

      // Seed 4 starter drives after hotspots exist (skipping any doc IDs that already exist)
      const driveSnaps = await Promise.all(
        BASELINE_DRIVES.map((drv) => getDoc(doc(db, 'drives', drv.id)))
      );
      const driveBatch = writeBatch(db);
      let driveWrites = 0;
      BASELINE_DRIVES.forEach((drv, idx) => {
        if (driveSnaps[idx].exists()) return;
        const ref = doc(db, 'drives', drv.id);
        driveBatch.set(ref, {
          title: drv.title,
          ghatName: drv.ghatName,
          stretch: drv.stretch,
          riverKm: drv.riverKm,
          hotspotId: starterHotspots.some((h) => h.id === drv.hotspotId)
            ? drv.hotspotId
            : 'general_basin',
          scheduledDate: drv.scheduledDate,
          targetWasteKg: drv.targetWasteKg,
          collectedWasteKg: 0,
          maxVolunteers: drv.maxVolunteers,
          volunteerCount: 0,
          status: 'Upcoming',
          organizerId: activeUser.uid,
          organizerName: displayName,
          focusSummary: drv.focusSummary,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        driveWrites += 1;
      });
      if (driveWrites > 0) {
        await driveBatch.commit();
      }

      showToast('Starter Narmada hotspots & cleanup drives synced to Firestore.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'hotspots/drives_seed');
      } catch (wrapped) {
        setBannerError(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleSubmitHotspot = async (data: {
    title: string;
    locationName: string;
    stretch: RiverStretch;
    riverKm: number;
    lat: number;
    lng: number;
    gpsAccuracyMeters?: number;
    photoUrl?: string;
    sourceType: PollutionHotspot['sourceType'];
    severity: PollutionHotspot['severity'];
    riskScore: number;
    description: string;
    phLevel: number;
    dissolvedOxygen: number;
    turbidityNtu: number;
  }) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    await ensureUserDocs(activeUser);
    const hotspotId = makeDocId('hs');
    const batch = writeBatch(db);
    const hsRef = doc(db, 'hotspots', hotspotId);
    const userRef = doc(db, 'users', activeUser.uid);
    const lbRef = doc(db, 'leaderboard', activeUser.uid);

    const payload: Record<string, unknown> = {
      title: data.title,
      locationName: data.locationName,
      stretch: data.stretch,
      riverKm: data.riverKm,
      lat: data.lat,
      lng: data.lng,
      sourceType: data.sourceType,
      severity: data.severity,
      riskScore: data.riskScore,
      description: data.description,
      phLevel: data.phLevel,
      dissolvedOxygen: data.dissolvedOxygen,
      turbidityNtu: data.turbidityNtu,
      status: 'Reported',
      corroborationsCount: 1,
      reporterId: activeUser.uid,
      reporterName: (activeUser.displayName || 'Citizen Monitor').slice(
        0,
        BLUEPRINT_LIMITS.NAME_MAX
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (data.photoUrl) payload.photoUrl = data.photoUrl;
    if (data.gpsAccuracyMeters !== undefined) {
      payload.gpsAccuracyMeters = data.gpsAccuracyMeters;
    }

    batch.set(hsRef, payload);
    batch.update(userRef, {
      hotspotsReportedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(lbRef, {
      totalScore: increment(25),
      incidentsReported: increment(1),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) =>
        prev
          ? { ...prev, hotspotsReportedCount: prev.hotspotsReportedCount + 1 }
          : prev
      );
      showToast('Incident photo & GPS location saved (+25 impact pts).');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `hotspots/${hotspotId}`);
    }
  };

  const handleCorroborateHotspot = async (hs: PollutionHotspot) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    if (hs.isBaselinePreview) {
      showToast('Sync the starter Narmada dataset to Firestore first to corroborate reports.');
      return;
    }
    await ensureUserDocs(activeUser);

    const verId = `${hs.id}_${activeUser.uid}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'hotspotVerifications', verId), {
      hotspotId: hs.id,
      userId: activeUser.uid,
      userName: (activeUser.displayName || 'Citizen Monitor').slice(
        0,
        BLUEPRINT_LIMITS.NAME_MAX
      ),
      note: 'Field observation corroborated via Narmada Watch.',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'hotspots', hs.id), {
      corroborationsCount: increment(1),
      status: hs.status === 'Reported' ? 'Verified' : hs.status,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(10),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setCorroboratedIds((prev) => new Set(prev).add(hs.id));
      showToast('Hotspot report corroborated (+10 pts).');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `hotspotVerifications/${verId}`
      );
    }
  };

  const handleMarkRemediated = async (hs: PollutionHotspot) => {
    const activeUser = await requireAuth();
    if (!activeUser || hs.isBaselinePreview) return;
    const batch = writeBatch(db);
    batch.update(doc(db, 'hotspots', hs.id), {
      status: 'Remediated',
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast(`Marked "${hs.title}" as Remediated.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `hotspots/${hs.id}`);
    }
  };

  const handleSubmitDrive = async (data: {
    title: string;
    ghatName: string;
    stretch: RiverStretch;
    riverKm: number;
    hotspotId: string;
    scheduledDate: string;
    targetWasteKg: number;
    maxVolunteers: number;
    focusSummary: string;
  }) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    const driveId = makeDocId('drv');
    const batch = writeBatch(db);
    batch.set(doc(db, 'drives', driveId), {
      ...data,
      collectedWasteKg: 0,
      volunteerCount: 0,
      status: 'Upcoming',
      organizerId: activeUser.uid,
      organizerName: (activeUser.displayName || 'Drive Coordinator').slice(
        0,
        BLUEPRINT_LIMITS.NAME_MAX
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (data.hotspotId !== 'general_basin') {
      batch.update(doc(db, 'hotspots', data.hotspotId), {
        status: 'Drive Scheduled',
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      showToast('Cleanup drive published to the Narmada action calendar.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `drives/${driveId}`);
    }
  };

  const handleJoinDrive = async (
    drive: CleanupDrive,
    role: VolunteerRole = 'Shoreline Cleanup'
  ) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    if (drive.isBaselinePreview) {
      showToast(
        'Click "Load Starter Narmada Dataset" above first so you can join live drives.'
      );
      return;
    }
    await ensureUserDocs(activeUser);

    const signupId = `${drive.id}_${activeUser.uid}`;
    const batch = writeBatch(db);
    batch.set(doc(db, 'driveSignups', signupId), {
      driveId: drive.id,
      userId: activeUser.uid,
      driveTitle: drive.title.slice(0, BLUEPRINT_LIMITS.TITLE_MAX),
      ghatName: drive.ghatName.slice(0, BLUEPRINT_LIMITS.LOCATION_MAX),
      scheduledDate: drive.scheduledDate.slice(0, BLUEPRINT_LIMITS.DATE_MAX),
      volunteerName: (activeUser.displayName || 'Citizen Volunteer').slice(
        0,
        BLUEPRINT_LIMITS.NAME_MAX
      ),
      role,
      wasteLoggedKg: 0,
      attendanceStatus: 'Registered',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'drives', drive.id), {
      volunteerCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', activeUser.uid), {
      drivesJoinedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(10),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) =>
        prev ? { ...prev, drivesJoinedCount: prev.drivesJoinedCount + 1 } : prev
      );
      showToast(`Signed up for "${drive.title}" as ${role} (+10 pts).`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `driveSignups/${signupId}`
      );
    }
  };

  const handleCancelSignup = async (signup: DriveSignup) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;

    const batch = writeBatch(db);
    batch.update(doc(db, 'driveSignups', signup.id), {
      attendanceStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'drives', signup.driveId), {
      volunteerCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', activeUser.uid), {
      drivesJoinedCount: increment(-1),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              drivesJoinedCount: Math.max(0, prev.drivesJoinedCount - 1),
            }
          : prev
      );
      showToast(`Cancelled registration for "${signup.driveTitle}".`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `driveSignups/${signup.id}`
      );
    }
  };

  const handleLogWaste = async (
    signup: DriveSignup,
    addedKg: number,
    markCompleted: boolean
  ) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;

    const batch = writeBatch(db);
    batch.update(doc(db, 'driveSignups', signup.id), {
      wasteLoggedKg: increment(addedKg),
      attendanceStatus: markCompleted ? 'Completed' : 'Checked In',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'drives', signup.driveId), {
      collectedWasteKg: increment(addedKg),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', activeUser.uid), {
      totalWasteKg: increment(addedKg),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(addedKg * 2),
      wasteKg: increment(addedKg),
      drivesCompleted: increment(
        markCompleted && signup.attendanceStatus !== 'Completed' ? 1 : 0
      ),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setProfile((prev) =>
        prev ? { ...prev, totalWasteKg: prev.totalWasteKg + addedKg } : prev
      );
      showToast(
        `Logged ${addedKg} kg waste recovered at ${signup.ghatName} (+${addedKg * 2} pts).`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `driveSignups/${signup.id}`
      );
    }
  };

  const handleSubmitReading = async (data: {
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
  }) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    await ensureUserDocs(activeUser);
    const readingId = makeDocId('rd');
    const batch = writeBatch(db);
    const recorderName = (activeUser.displayName || 'Citizen Monitor').slice(
      0,
      BLUEPRINT_LIMITS.NAME_MAX
    );
    batch.set(doc(db, 'waterReadings', readingId), {
      ...data,
      recordedBy: activeUser.uid,
      recorderName,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', activeUser.uid), {
      readingsLoggedCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(15),
      readingsLogged: increment(1),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const newReading: WaterReading = {
        id: readingId,
        ...data,
        recordedBy: activeUser.uid,
        recorderName,
        createdAtIso: new Date().toISOString(),
      };
      setWaterReadings((prev) => [newReading, ...prev]);
      setProfile((prev) =>
        prev
          ? { ...prev, readingsLoggedCount: prev.readingsLoggedCount + 1 }
          : prev
      );
      showToast(`Field water reading saved for ${data.stationName} (+15 pts).`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `waterReadings/${readingId}`
      );
    }
  };

  const handleUpdateLocalRegion = async (
    stretch: RiverStretch,
    city: string
  ) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    const cleanCity = city.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX);
    const batch = writeBatch(db);
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      stretch,
      city: cleanCity,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', activeUser.uid), {
      city: cleanCity,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast(`Updated local chapter to ${cleanCity} (${stretch}).`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `leaderboard/${activeUser.uid}`
      );
    }
  };

  const handleSeedWasteCatalog = async () => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    setSeedingWaste(true);
    setBannerError(null);
    try {
      await ensureUserDocs(activeUser);
      const creatorName = (activeUser.displayName || 'Ghat Craft Steward')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.NAME_MAX);
      const snaps = await Promise.all(
        BASELINE_WASTE_PRODUCTS.map((p) => getDoc(doc(db, 'wasteProducts', p.id)))
      );
      const batch = writeBatch(db);
      let writes = 0;
      BASELINE_WASTE_PRODUCTS.forEach((p, idx) => {
        if (snaps[idx].exists()) return;
        const payload: Record<string, unknown> = {
          title: p.title,
          materialSource: p.materialSource,
          stretch: p.stretch,
          ghatOrigin: p.ghatOrigin,
          wasteWeightKg: p.wasteWeightKg,
          priceInr: p.priceInr,
          userSharePercent: 75,
          developerSharePercent: 25,
          stockCount: p.stockCount,
          soldCount: 0,
          craftDescription: p.craftDescription,
          creatorId: activeUser.uid,
          creatorName,
          status: 'Available',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (p.photoUrl) payload.photoUrl = p.photoUrl;
        batch.set(doc(db, 'wasteProducts', p.id), payload);
        writes += 1;
      });
      if (writes > 0) {
        await batch.commit();
      }
      showToast('Starter Best-from-Waste craft catalog synced to Firestore.');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, 'wasteProducts/seed');
      } catch (wrapped) {
        setBannerError(
          wrapped instanceof Error ? wrapped.message : String(wrapped)
        );
      }
    } finally {
      setSeedingWaste(false);
    }
  };

  const handleCreateWasteProduct = async (data: {
    title: string;
    materialSource: WasteMaterialSource;
    stretch: RiverStretch;
    ghatOrigin: string;
    wasteWeightKg: number;
    priceInr: number;
    stockCount: number;
    photoUrl?: string;
    craftDescription: string;
  }) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    await ensureUserDocs(activeUser);
    const productId = makeDocId('wst');
    const creatorName = (activeUser.displayName || 'Citizen Maker')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.NAME_MAX);

    const payload: Record<string, unknown> = {
      title: data.title,
      materialSource: data.materialSource,
      stretch: data.stretch,
      ghatOrigin: data.ghatOrigin,
      wasteWeightKg: data.wasteWeightKg,
      priceInr: data.priceInr,
      userSharePercent: 75,
      developerSharePercent: 25,
      stockCount: data.stockCount,
      soldCount: 0,
      craftDescription: data.craftDescription,
      creatorId: activeUser.uid,
      creatorName,
      status: 'Available',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (data.photoUrl) payload.photoUrl = data.photoUrl;

    const batch = writeBatch(db);
    batch.set(doc(db, 'wasteProducts', productId), payload);
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(20),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(
        `Listed "${data.title}" (75% Citizen / 25% Developer split, +20 pts).`
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `wasteProducts/${productId}`
      );
    }
  };

  const handlePurchaseWasteProduct = async (
    product: WasteProduct,
    quantity: number,
    shippingCity: string
  ) => {
    const activeUser = await requireAuth();
    if (!activeUser) return;
    if (product.isBaselinePreview) {
      showToast(
        'Click "Sync Starter Craft Catalog" first so orders save live to Firestore.'
      );
      return;
    }
    await ensureUserDocs(activeUser);

    const productRef = doc(db, 'wasteProducts', product.id);
    const freshSnap = await getDoc(productRef);
    if (!freshSnap.exists()) {
      throw new Error('This product listing is no longer available.');
    }
    const fresh = freshSnap.data();
    const currentStock = Number(fresh.stockCount || 0);
    const currentSold = Number(fresh.soldCount || 0);
    const unitPrice = Number(fresh.priceInr || product.priceInr);
    if (currentStock < quantity) {
      throw new Error(`Only ${currentStock} units remain in stock.`);
    }

    const totalAmountInr = unitPrice * quantity;
    const userShareInr = Math.round((totalAmountInr * 75) / 100);
    const developerShareInr = totalAmountInr - userShareInr;
    const wasteRepurposedKg = Number((product.wasteWeightKg * quantity).toFixed(2));
    const newStock = currentStock - quantity;
    const orderId = makeDocId('ord');

    const batch = writeBatch(db);
    batch.set(doc(db, 'wasteOrders', orderId), {
      productId: product.id,
      productTitle: String(fresh.title || product.title).slice(
        0,
        BLUEPRINT_LIMITS.TITLE_MAX
      ),
      materialSource: fresh.materialSource || product.materialSource,
      ghatOrigin: String(fresh.ghatOrigin || product.ghatOrigin).slice(
        0,
        BLUEPRINT_LIMITS.LOCATION_MAX
      ),
      quantity,
      unitPriceInr: unitPrice,
      totalAmountInr,
      userShareInr,
      developerShareInr,
      wasteRepurposedKg,
      buyerId: activeUser.uid,
      buyerName: (activeUser.displayName || 'Narmada Supporter')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.NAME_MAX),
      creatorId: String(fresh.creatorId || product.creatorId),
      creatorName: String(fresh.creatorName || product.creatorName).slice(
        0,
        BLUEPRINT_LIMITS.NAME_MAX
      ),
      shippingCity,
      orderStatus: 'Confirmed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(productRef, {
      stockCount: newStock,
      soldCount: currentSold + quantity,
      status: newStock === 0 ? 'Sold Out' : 'Available',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'leaderboard', activeUser.uid), {
      totalScore: increment(15),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      showToast(
        `Order confirmed (₹${totalAmountInr.toLocaleString()}): ₹${userShareInr.toLocaleString()} to creator & ₹${developerShareInr.toLocaleString()} to developer (+15 pts).`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `wasteOrders/${orderId}`);
    }
  };

  const handleAdvanceOrderStatus = async (
    order: WasteOrder,
    nextStatus: WasteOrderStatus
  ) => {
    const activeUser = await requireAuth();
    if (!activeUser || order.isBaselinePreview) return;
    const batch = writeBatch(db);
    batch.update(doc(db, 'wasteOrders', order.id), {
      orderStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast(`Order marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `wasteOrders/${order.id}`
      );
    }
  };

  // KPI metrics
  const criticalCount = displayedHotspots.filter(
    (h) => h.severity === 'Critical' && h.status !== 'Remediated'
  ).length;
  const meanDo =
    liveStations.reduce((acc, s) => acc + s.dissolvedOxygen, 0) /
    liveStations.length;
  const totalWasteRecovered = displayedDrives.reduce(
    (acc, d) => acc + d.collectedWasteKg,
    0
  );

  const navigateTab = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleExportFullBasin = useCallback(() => {
    exportFullBasinJson({
      stations: liveStations,
      seasonal: buildSeasonalComparisons(liveStations),
      bathingGhats: NARMADA_BATHING_GHATS,
      hotspots: displayedHotspots,
      drives: displayedDrives,
      leaderboard: displayedLeaderboard,
      readings: waterReadings,
      wasteProducts: displayedWasteProducts,
      wasteOrders: displayedWasteOrders,
    });
    showToast('Exported complete Narmada Watch dataset (JSON).');
  }, [
    liveStations,
    displayedHotspots,
    displayedDrives,
    displayedLeaderboard,
    waterReadings,
    displayedWasteProducts,
    displayedWasteOrders,
    showToast,
  ]);

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'map', label: 'Basin Map' },
    { id: 'hotspots', label: 'Hotspots' },
    { id: 'drives', label: 'Cleanup Drives' },
    { id: 'waste', label: 'Waste Market' },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];

  const drawerItems: { id: ActiveTab; label: string }[] = [
    { id: 'home', label: 'Overview' },
    ...navItems,
    { id: 'progress', label: 'My Progress' },
  ];

  const currentLeaderboardEntry = user
    ? displayedLeaderboard.find((e) => e.uid === user.uid)
    : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 (non-sticky on mobile so mobile bottom nav stays <= 15% cap) */}
      <header className="md:sticky md:top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              navigateTab('home');
            }}
            className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Narmada Watch
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'text-teal-800 border-teal-700'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setReportPreset(null);
                  setReportModalOpen(true);
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Report Incident
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void requireAuth()}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileNavOpen((o) => !o)}
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg"
            >
              {mobileNavOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap gap-2">
            {drawerItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-6 space-y-6">
        {/* Toast / Error Alerts */}
        {toastMsg && (
          <div
            role="status"
            className="px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg text-sm flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              {toastMsg}
            </span>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-xs text-emerald-700 hover:text-emerald-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {bannerError && (
          <div
            role="alert"
            className="px-4 py-3 bg-rose-50 border border-rose-200 text-rose-900 rounded-lg text-sm flex items-center justify-between gap-3"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
              {bannerError}
            </span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-xs text-rose-700 hover:text-rose-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Cloud Seed Prompt when signed in & Firestore hotspots empty */}
        {user && hasLoadedCloud && cloudHotspots.length === 0 && (
          <div className="px-5 py-4 bg-white border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-slate-900">
                Initialize Cloud Narmada Basin Workspace
              </div>
              <p className="text-xs text-slate-600">
                Load the 5 baseline pollution hotspots and 4 scheduled ghat cleanup drives into Firestore so citizens can sign up and corroborate reports live.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedCloudBaseline()}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Syncing...' : 'Load Starter Narmada Dataset'}
            </button>
          </div>
        )}

        {/* Public Website Home View */}
        {activeTab === 'home' && (
          <WebsiteHome
            stations={liveStations}
            hotspots={displayedHotspots}
            drives={displayedDrives}
            leaderboard={displayedLeaderboard}
            wasteProducts={displayedWasteProducts}
            wasteOrders={displayedWasteOrders}
            onNavigateTab={navigateTab}
            onOpenMapSubView={(sub) => {
              setMapSubView(sub);
              navigateTab('map');
            }}
            onOpenReportModal={() => {
              setReportPreset(null);
              setReportModalOpen(true);
            }}
            onOpenGuide={() => setGuideOpen(true)}
            onStartPointers={() => goToPointerStep(0)}
            onExportFullReport={handleExportFullBasin}
          />
        )}

        {/* Basin Map View: Editorial Hero + 4-Col KPI Strip + Interactive Basin Map */}
        {activeTab === 'map' && (
          <div className="space-y-6">
            {/* Compact Hero Split */}
            <section className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[240px] flex items-end">
              {!heroImgError ? (
                <img
                  src="/src/assets/images/narmada_bhedaghat_aerial_1796707786804.jpg"
                  alt="Aerial view of the Narmada River flowing through marble gorges at Bhedaghat"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-teal-900 via-slate-900 to-slate-800" />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/70 to-slate-900/30" />

              <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-3 text-white">
                <div className="text-xs text-teal-200 font-mono">
                  Amarkantak to Bharuch · 1,312 km Basin Telemetry
                </div>
                <h1 className="text-2xl sm:text-3xl font-semibold leading-tight text-balance">
                  Monitor Narmada water quality, pinpoint pollution hotspots, and mobilize ghat cleanups
                </h1>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-tour="report-btn"
                    onClick={() => {
                      setReportPreset(null);
                      setReportModalOpen(true);
                    }}
                    className="px-4 py-2 text-sm font-medium bg-teal-600 hover:bg-teal-500 text-white rounded-lg transition-colors whitespace-nowrap"
                  >
                    Report Pollution Hotspot
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('drives')}
                    className="px-4 py-2 text-sm font-medium bg-white/10 hover:bg-white/20 text-white border border-white/25 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Join Cleanup Drive
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuideOpen(true)}
                    className="px-3 py-2 text-sm font-medium text-teal-100 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4" />
                    Usage Guide
                  </button>
                </div>
              </div>
            </section>

            {/* Full-width 4-column KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Critical Hotspots</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-rose-700 mt-1">
                  {criticalCount}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                    of {displayedHotspots.length} flagged
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Mean Basin Dissolved O₂</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                  {meanDo.toFixed(2)}
                  <span className="text-xs font-mono text-slate-400 ml-1">mg/L</span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Active Cleanup Drives</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-teal-800 mt-1">
                  {displayedDrives.filter((d) => d.status !== 'Completed').length}
                  <span className="text-xs font-sans font-normal text-slate-500 ml-1.5">
                    ghat actions
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Waste Diverted</div>
                <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 mt-1">
                  {totalWasteRecovered.toLocaleString()}
                  <span className="text-xs font-mono text-slate-400 ml-1">kg</span>
                </div>
              </div>
            </section>

            {/* Workspace Sub-View Toggle: Interactive Map vs Seasonal/Stations vs Bathing Ghats */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                data-tour="map-subview"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setMapSubView('observatory')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mapSubView === 'observatory'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Interactive Basin Map
                </button>
                <button
                  type="button"
                  onClick={() => setMapSubView('stations')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mapSubView === 'stations'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stations &amp; Seasonal Trends
                </button>
                <button
                  type="button"
                  onClick={() => setMapSubView('ghats')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    mapSubView === 'ghats'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bathing Ghats
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleExportFullBasin}
                  className="text-xs font-medium text-slate-700 hover:text-slate-950 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Basin JSON
                </button>
                <button
                  type="button"
                  onClick={() => goToPointerStep(0)}
                  className="text-xs font-medium text-teal-800 hover:text-teal-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Interactive Pointers
                </button>
              </div>
            </div>

            {mapSubView === 'observatory' && (
              <NarmadaBasinMap
                stations={liveStations}
                hotspots={displayedHotspots}
                drives={displayedDrives}
                corroboratedIds={corroboratedIds}
                joinedDriveIds={joinedDriveIds}
                onSelectHotspotForDrive={(hs) => {
                  setDriveHotspotTarget(hs);
                  setCreateDriveOpen(true);
                }}
                onCorroborateHotspot={(hs) => void handleCorroborateHotspot(hs)}
                onJoinDrive={(drv) => void handleJoinDrive(drv, 'Shoreline Cleanup')}
                onOpenReadingModal={(stId) => {
                  setReadingStationId(stId);
                  setReadingModalOpen(true);
                }}
                onOpenReportModal={(preset) => {
                  setReportPreset(preset || null);
                  setReportModalOpen(true);
                }}
              />
            )}

            {mapSubView === 'stations' && (
              <WaterStationsView
                stations={liveStations}
                readings={waterReadings}
                onOpenReadingModal={(stId) => {
                  setReadingStationId(stId);
                  setReadingModalOpen(true);
                }}
                onExportSuccess={showToast}
              />
            )}

            {mapSubView === 'ghats' && (
              <BathingGhatsView
                stations={liveStations}
                onReportAtGhat={(preset) => {
                  setReportPreset(preset);
                  setReportModalOpen(true);
                }}
                onLogReadingAtStation={(stId) => {
                  setReadingStationId(stId);
                  setReadingModalOpen(true);
                }}
                onExportSuccess={showToast}
              />
            )}
          </div>
        )}

        {activeTab === 'hotspots' && (
          <HotspotsView
            hotspots={displayedHotspots}
            drives={displayedDrives}
            currentUserId={user?.uid}
            isAdmin={isAdmin}
            corroboratedIds={corroboratedIds}
            onOpenReportModal={() => {
              setReportPreset(null);
              setReportModalOpen(true);
            }}
            onCorroborate={(hs) => void handleCorroborateHotspot(hs)}
            onCreateDriveFromHotspot={(hs) => {
              setDriveHotspotTarget(hs);
              setCreateDriveOpen(true);
            }}
            onMarkRemediated={(hs) => void handleMarkRemediated(hs)}
            onExportSuccess={showToast}
          />
        )}

        {activeTab === 'drives' && (
          <CleanupDrivesView
            drives={displayedDrives}
            userSignups={userSignups}
            onJoinDrive={(drv, role) => void handleJoinDrive(drv, role)}
            onCancelSignup={(s) => void handleCancelSignup(s)}
            onOpenCreateDrive={() => {
              setDriveHotspotTarget(null);
              setCreateDriveOpen(true);
            }}
            onOpenLogWaste={(s) => setWasteModalSignup(s)}
            onExportSuccess={showToast}
          />
        )}

        {activeTab === 'waste' && (
          <WasteMarketplaceView
            products={displayedWasteProducts}
            orders={displayedWasteOrders}
            currentUserId={user?.uid}
            isAdmin={isAdmin}
            canSeedCatalog={Boolean(
              user && hasLoadedWasteCloud && cloudWasteProducts.length === 0
            )}
            seedingCatalog={seedingWaste}
            onSeedCatalog={() => void handleSeedWasteCatalog()}
            onOpenCreateProduct={() => setCreateWasteOpen(true)}
            onSelectProductToBuy={(prod) => setBuyingProduct(prod)}
            onAdvanceOrderStatus={(ord, next) =>
              void handleAdvanceOrderStatus(ord, next)
            }
            onExportSuccess={showToast}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LocalLeaderboardView
            entries={displayedLeaderboard}
            currentUserId={user?.uid}
            userStretch={currentLeaderboardEntry?.stretch}
            userCity={currentLeaderboardEntry?.city}
            onUpdateLocalRegion={user ? handleUpdateLocalRegion : undefined}
            onExportSuccess={showToast}
          />
        )}

        {activeTab === 'progress' && (
          <CitizenProgressView
            user={user}
            profile={profile}
            userSignups={userSignups}
            hotspots={displayedHotspots}
            drives={displayedDrives}
            readings={waterReadings}
            wasteProducts={displayedWasteProducts}
            wasteOrders={displayedWasteOrders}
            onSignIn={() => void requireAuth()}
            onSignOut={() => void signOutCitizen()}
            onOpenLogWaste={(s) => setWasteModalSignup(s)}
            onCancelSignup={(s) => void handleCancelSignup(s)}
            onNavigateDrives={() => setActiveTab('drives')}
            onNavigateWasteMarket={() => setActiveTab('waste')}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation (16px*4 = 64px, <8% of mobile viewport) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-5 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveTab('map')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'map' ? 'text-teal-800' : 'text-slate-500'
          }`}
        >
          <MapIcon className="w-5 h-5" />
          <span>Map</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('hotspots')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'hotspots' ? 'text-teal-800' : 'text-slate-500'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
          <span>Hotspots</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setReportPreset(null);
            setReportModalOpen(true);
          }}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-teal-700"
        >
          <Camera className="w-5 h-5" />
          <span>Report</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('drives')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'drives' ? 'text-teal-800' : 'text-slate-500'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>Drives</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('waste')}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'waste' ? 'text-teal-800' : 'text-slate-500'
          }`}
        >
          <ShoppingBag className="w-5 h-5" />
          <span>Market</span>
        </button>
      </nav>

      {/* Website Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12 mb-16 md:mb-0">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 text-xs text-slate-500">
          <div className="lg:col-span-5 space-y-2">
            <div className="text-sm font-display font-bold text-slate-900">
              Narmada Watch
            </div>
            <p className="leading-relaxed max-w-sm">
              Citizen river basin observatory tracking water quality, GPS-verified pollution hotspots, and ghat cleanup drives from Amarkantak to Bharuch.
            </p>
          </div>

          <div className="lg:col-span-4 space-y-2">
            <div className="font-semibold text-slate-900">Observatory Sections</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {drawerItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className="text-left hover:text-slate-900 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-2">
            <div className="font-semibold text-slate-900">Field Standards &amp; Help</div>
            <p>CPCB Class A–D Water Standards · 1,312 km Corridor</p>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-teal-800 hover:text-teal-950 font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              Usage Guide &amp; Pointers
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ReportHotspotModal
        isOpen={reportModalOpen}
        preset={reportPreset}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleSubmitHotspot}
      />

      <LogWaterReadingModal
        isOpen={readingModalOpen}
        stations={liveStations}
        initialStationId={readingStationId}
        onClose={() => setReadingModalOpen(false)}
        onSubmit={handleSubmitReading}
      />

      <CreateDriveModal
        isOpen={createDriveOpen}
        linkedHotspot={driveHotspotTarget}
        hotspots={displayedHotspots}
        onClose={() => setCreateDriveOpen(false)}
        onSubmit={handleSubmitDrive}
      />

      <LogWasteModal
        signup={wasteModalSignup}
        onClose={() => setWasteModalSignup(null)}
        onSubmit={handleLogWaste}
      />

      <CreateWasteProductModal
        isOpen={createWasteOpen}
        onClose={() => setCreateWasteOpen(false)}
        onSubmit={handleCreateWasteProduct}
      />

      <BuyWasteProductModal
        product={buyingProduct}
        onClose={() => setBuyingProduct(null)}
        onConfirmPurchase={handlePurchaseWasteProduct}
      />

      <UsageGuideSheet
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        onStartPointerAt={goToPointerStep}
      />

      <InteractivePointerOverlay
        stepIndex={pointerStepIndex}
        onChangeStep={goToPointerStep}
        onClose={() => setPointerStepIndex(null)}
        onOpenOverview={() => setGuideOpen(true)}
      />
    </div>
  );
}
