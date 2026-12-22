import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Plus,
  Settings,
  Store as StoreIcon,
  Wrench,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  storage,
  testConnection,
} from './lib/firebase';
import { TRANSLATIONS } from './lib/i18n';
import { DEFAULT_AI_SKILLS } from './data/showcase';
import type {
  AiDecision,
  AiSkill,
  Language,
  PlaybookFlowchart,
  Report,
  Review,
  Store,
  SurfaceMode,
  UserFile,
} from './types';
import { COUNTRIES, STORE_CATEGORIES } from './types';
import { PixelEntrance } from './components/PixelEntrance';
import Grainient from './components/Grainient';
import GlassSurface, { GlassSurfaceDefs } from './components/GlassSurface';
import { CategoryRadioStrip } from './components/CategoryRadioStrip';
import { GlowingSearchBar } from './components/GlowingSearchBar';
import { StorefrontCard } from './components/StorefrontCard';
import { StoreDetailView } from './components/StoreDetailView';
import { StoreEditorModal } from './components/StoreEditorModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { MyFilesDrawer } from './components/MyFilesDrawer';
import { AiStudioModal } from './components/AiStudioModal';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import Dashboard from './pages/Dashboard';
import ProtectedRoute from './components/ProtectedRoute';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from './supabaceClient.js';
import {
  createAiDecisionRecord,
  createReportRecord,
  createReviewRecord,
  deleteStoreRecord,
  deleteUserFileRecord,
  fetchAiSkills,
  fetchApprovedStores,
  fetchMyStores,
  fetchProfile,
  fetchStoreReviews,
  fetchUserDecisions,
  fetchUserFiles,
  fetchUserReports,
  saveFilterRecord,
  saveStoreRecord,
  uploadUserFileRecord,
  upsertProfile,
} from './lib/supabaseDb';

type AuthRoute = 'login' | 'signup' | 'dashboard' | null;

const PRIVATE_PATHS = new Set(['/dashboard', '/account', '/private', '/files', '/manage']);
const PRIVATE_HASHES = new Set(['#dashboard', '#account', '#private', '#files', '#manage']);

function getAuthRouteFromUrl(): AuthRoute {
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (hash === '#login' || hash === '#signin' || path === '/login' || path === '/signin') {
    return 'login';
  }
  if (hash === '#signup' || path === '/signup') {
    return 'signup';
  }
  if (PRIVATE_HASHES.has(hash) || PRIVATE_PATHS.has(path)) {
    return 'dashboard';
  }
  return null;
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export default function App() {
  const [entranceDone, setEntranceDone] = useState(false);

  // Preferences
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('cb_lang');
    return saved === 'ml' || saved === 'hi' ? saved : 'en';
  });
  const [surface, setSurface] = useState<SurfaceMode>(() => {
    const saved = localStorage.getItem('cb_surface_v2');
    return saved === 'sand' || saved === 'paper' || saved === 'lilac' || saved === 'custom' ? saved : 'mix';
  });
  const [customSurfaceColor, setCustomSurfaceColor] = useState<string>(() => {
    const saved = localStorage.getItem('cb_custom_surface_color');
    return saved && /^#[0-9a-fA-F]{6}$/.test(saved) ? saved : '#A6A6A9';
  });
  const [ageConfirmedOver12, setAgeConfirmedOver12] = useState<boolean>(() => {
    return localStorage.getItem('cb_over12') === 'true';
  });

  // Auth & readiness
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [supabaseEmail, setSupabaseEmail] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    return localStorage.getItem('cb_guest_mode') === 'true';
  });
  const isAdmin = Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);

  // Data
  const [liveStores, setLiveStores] = useState<Store[]>([]);
  const [myStores, setMyStores] = useState<Store[]>([]);
  const [heldStores, setHeldStores] = useState<Store[]>([]);
  const [storeReviews, setStoreReviews] = useState<Review[]>([]);
  const [heldReviews, setHeldReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [userFiles, setUserFiles] = useState<UserFile[]>([]);
  const [aiSkills, setAiSkills] = useState<AiSkill[]>(DEFAULT_AI_SKILLS);
  const [aiDecisions, setAiDecisions] = useState<AiDecision[]>([]);
  const [playbook, setPlaybook] = useState<PlaybookFlowchart | null>(null);

  // Street filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');

  // Routing (#store/<id>, #signin, #signup)
  const [activeStoreId, setActiveStoreId] = useState<string | null>(() => {
    const m = window.location.hash.match(/^#store\/(.+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  });
  const [authRoute, setAuthRoute] = useState<AuthRoute>(() => getAuthRouteFromUrl());

  // Overlays & menus
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<'add' | 'manage' | null>(null);
  const [filesOpen, setFilesOpen] = useState(false);
  const [aiStudioOpen, setAiStudioOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const t = TRANSLATIONS[language];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  // Sync surface theme attribute & custom surface colour on documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (surface === 'mix') {
      root.removeAttribute('data-surface');
    } else {
      root.setAttribute('data-surface', surface);
    }
    if (surface === 'custom' && /^#[0-9a-fA-F]{6}$/.test(customSurfaceColor)) {
      root.style.setProperty('--cb-custom-bg', customSurfaceColor);
      const r = parseInt(customSurfaceColor.slice(1, 3), 16);
      const g = parseInt(customSurfaceColor.slice(3, 5), 16);
      const b = parseInt(customSurfaceColor.slice(5, 7), 16);
      const isDark = (r * 299 + g * 587 + b * 114) / 1000 < 140;
      root.style.setProperty('--cb-custom-chrome-bg', isDark ? 'rgba(14, 11, 20, 0.5)' : 'rgba(255, 255, 255, 0.82)');
      root.style.setProperty('--cb-custom-chrome-border', isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(30, 27, 24, 0.12)');
      root.style.setProperty('--cb-custom-chrome-ink', isDark ? '#faf8f5' : '#1e1b18');
      root.style.setProperty('--cb-custom-chrome-muted', isDark ? 'rgba(248, 245, 252, 0.82)' : '#5c5550');
    }
    localStorage.setItem('cb_surface_v2', surface);
    if (/^#[0-9a-fA-F]{6}$/.test(customSurfaceColor)) {
      localStorage.setItem('cb_custom_surface_color', customSurfaceColor);
    }
  }, [surface, customSurfaceColor]);

  useEffect(() => {
    localStorage.setItem('cb_lang', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('cb_over12', String(ageConfirmedOver12));
  }, [ageConfirmedOver12]);

  useEffect(() => {
    localStorage.setItem('cb_guest_mode', String(isGuest));
  }, [isGuest]);

  // Listen to URL hash changes for #store/<id>, #signin, #signup
  useEffect(() => {
    const onHash = () => {
      const m = window.location.hash.match(/^#store\/(.+)$/);
      setActiveStoreId(m ? decodeURIComponent(m[1]) : null);
      setAuthRoute(getAuthRouteFromUrl());
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);

  // Boot connection test & Auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u) {
        try {
          const userRef = doc(db, 'users', u.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            if (data.preferredLanguage === 'ml' || data.preferredLanguage === 'hi' || data.preferredLanguage === 'en') {
              setLanguage(data.preferredLanguage);
            }
            if (data.preferredSurface === 'sand' || data.preferredSurface === 'paper' || data.preferredSurface === 'lilac' || data.preferredSurface === 'mix') {
              setSurface(data.preferredSurface);
            }
            if (typeof data.ageConfirmedOver12 === 'boolean') {
              setAgeConfirmedOver12(data.ageConfirmedOver12);
            }
          } else if (u.emailVerified) {
            await setDoc(userRef, {
              uid: u.uid,
              displayName: (u.displayName || 'ClientBucket Member').slice(0, 100),
              email: (u.email || '').slice(0, 160),
              preferredLanguage: language,
              preferredSurface: surface,
              ageConfirmedOver12,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.warn('User profile sync skipped:', err);
        }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track Supabase email/password session and hydrate profile preferences
  useEffect(() => {
    const applySupabaseSession = async (sessionUser: SupabaseUser | null) => {
      setSupabaseUser(sessionUser);
      const email = sessionUser?.email ?? null;
      setSupabaseEmail(email);
      if (!sessionUser) return;
      setIsGuest(false);
      try {
        const profile = await fetchProfile(sessionUser.id);
        if (profile) {
          if (profile.preferred_language === 'ml' || profile.preferred_language === 'hi' || profile.preferred_language === 'en') {
            setLanguage(profile.preferred_language);
          }
          if (profile.preferred_surface === 'sand' || profile.preferred_surface === 'paper' || profile.preferred_surface === 'lilac' || profile.preferred_surface === 'mix') {
            setSurface(profile.preferred_surface);
          }
          if (typeof profile.age_confirmed_over_12 === 'boolean') {
            setAgeConfirmedOver12(profile.age_confirmed_over_12);
          }
        } else {
          await upsertProfile(sessionUser.id, {
            email: sessionUser.email ?? '',
            displayName: (sessionUser.email?.split('@')[0] || 'ClientBucket Member').slice(0, 100),
            preferredLanguage: language,
            preferredSurface: surface,
            ageConfirmedOver12,
          });
        }
      } catch (err) {
        console.warn('Supabase profile sync skipped (run supabase/schema.sql in SQL Editor):', err);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      applySupabaseSession(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applySupabaseSession(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load approved public stores & public AI skills from Supabase (fallback to Firestore/defaults)
  const loadPublicData = useCallback(async () => {
    try {
      const supaStores = await fetchApprovedStores();
      setLiveStores(supaStores);
    } catch {
      try {
        const qStores = query(
          collection(db, 'stores'),
          where('status', '==', 'approved'),
          limit(40)
        );
        const snap = await getDocs(qStores);
        const fetched: Store[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Store, 'id'>),
        }));
        setLiveStores(fetched);
      } catch (err) {
        console.warn('Public stores load skipped:', err);
      }
    }

    try {
      const supaSkills = await fetchAiSkills();
      if (supaSkills.length > 0) {
        setAiSkills(supaSkills);
        return;
      }
    } catch {
      /* fall through to Firestore / default skills */
    }

    try {
      const qSkills = query(collection(db, 'aiSkills'), limit(40));
      const snap = await getDocs(qSkills);
      if (!snap.empty) {
        setAiSkills(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AiSkill, 'id'>),
          }))
        );
      } else {
        setAiSkills(DEFAULT_AI_SKILLS);
      }
    } catch (err) {
      console.warn('Using default skill tree:', err);
      setAiSkills(DEFAULT_AI_SKILLS);
    }
  }, []);

  useEffect(() => {
    loadPublicData().catch(() => {});
  }, [loadPublicData]);

  // Load signed-in user's private stores, files, and reports/decisions
  const loadPrivateData = useCallback(async () => {
    if (supabaseUser) {
      try {
        const [supaMyStores, supaFiles, supaReports, supaDecisions] = await Promise.all([
          fetchMyStores(supabaseUser.id),
          fetchUserFiles(supabaseUser.id),
          fetchUserReports(supabaseUser.id),
          fetchUserDecisions(supabaseUser.id),
        ]);
        setMyStores(supaMyStores);
        setUserFiles(supaFiles);
        setReports(supaReports);
        setAiDecisions(supaDecisions);
      } catch (err) {
        console.warn('Supabase private data load skipped (run supabase/schema.sql):', err);
      }
      return;
    }

    if (!authReady || !user) {
      setMyStores([]);
      setUserFiles([]);
      setHeldStores([]);
      setHeldReviews([]);
      setReports([]);
      setAiDecisions([]);
      return;
    }

    try {
      const qMyStores = query(
        collection(db, 'stores'),
        where('ownerId', '==', user.uid),
        limit(30)
      );
      const snap = await getDocs(qMyStores);
      setMyStores(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'stores');
    }

    try {
      const qFiles = query(
        collection(db, 'userFiles'),
        where('ownerId', '==', user.uid),
        limit(50)
      );
      const snap = await getDocs(qFiles);
      setUserFiles(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserFile, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'userFiles');
    }

    if (isAdmin) {
      try {
        const [hStores, hReviews, rSnap, dSnap] = await Promise.all([
          getDocs(query(collection(db, 'stores'), where('status', '==', 'hold'), limit(40))),
          getDocs(query(collection(db, 'reviews'), where('status', '==', 'hold'), limit(40))),
          getDocs(query(collection(db, 'reports'), limit(40))),
          getDocs(query(collection(db, 'aiDecisions'), limit(50))),
        ]);
        setHeldStores(hStores.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Store, 'id'>) })));
        setHeldReviews(hReviews.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
        setReports(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Report, 'id'>) })));
        setAiDecisions(dSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiDecision, 'id'>) })));
      } catch (err) {
        console.warn('Admin queue load error:', err);
      }
    }
  }, [authReady, user, supabaseUser, isAdmin]);

  useEffect(() => {
    loadPrivateData().catch(() => {});
  }, [loadPrivateData]);

  // Combined Shop Street catalog (live approved stores + user's own hold stores)
  const allStreetStores = useMemo(() => {
    const map = new Map<string, Store>();
    for (const s of liveStores) map.set(s.id, s);
    for (const s of myStores) {
      if (s.status === 'approved' || s.status === 'hold') {
        map.set(s.id, s);
      }
    }
    return Array.from(map.values());
  }, [liveStores, myStores]);

  const activeStore = useMemo(
    () => (activeStoreId ? allStreetStores.find((s) => s.id === activeStoreId) || null : null),
    [activeStoreId, allStreetStores]
  );

  // Load reviews when viewing a store (Supabase first, fallback to Firestore)
  useEffect(() => {
    if (!activeStoreId) {
      setStoreReviews([]);
      return;
    }
    const loadReviews = async () => {
      try {
        const supaReviews = await fetchStoreReviews(activeStoreId);
        setStoreReviews(supaReviews);
        return;
      } catch {
        /* fall through to Firestore */
      }
      try {
        const qRev = query(
          collection(db, 'reviews'),
          where('storeId', '==', activeStoreId),
          where('status', '==', 'approved'),
          limit(40)
        );
        const snap = await getDocs(qRev);
        const approved = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
        setStoreReviews(approved);
      } catch {
        setStoreReviews([]);
      }
    };
    loadReviews();
  }, [activeStoreId]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStreetStores.filter((s) => {
      if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
      if (countryFilter !== 'ALL' && s.country !== countryFilter) return false;
      if (!q) return true;
      const inItems = (s.items || []).some(
        (it) => it.name.toLowerCase().includes(q) || it.description.toLowerCase().includes(q)
      );
      return (
        s.name.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        inItems
      );
    });
  }, [allStreetStores, categoryFilter, countryFilter, searchQuery]);

  // Auth actions
  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in with Google.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    notify('Signed out.');
  };

  const persistUserPref = async (patch: {
    preferredLanguage?: Language;
    preferredSurface?: SurfaceMode;
    ageConfirmedOver12?: boolean;
  }) => {
    if (supabaseUser) {
      try {
        await upsertProfile(supabaseUser.id, patch);
      } catch {
        /* ignore if profile table not yet created */
      }
      return;
    }
    if (!user || !user.emailVerified) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch {
      /* ignore if profile doc missing */
    }
  };

  const navigateToAuth = useCallback((route: 'login' | 'signup' | 'dashboard', replace = false) => {
    const nextPath = route === 'login' ? '/login' : route === 'signup' ? '/signup' : '/dashboard';
    if (replace) {
      window.history.replaceState(null, '', nextPath);
    } else if (window.location.pathname !== nextPath || window.location.hash) {
      window.history.pushState(null, '', nextPath);
    }
    setActiveStoreId(null);
    setAuthRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openStore = (store: Store) => {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    window.location.hash = `#store/${encodeURIComponent(store.id)}`;
    setAuthRoute(null);
    setActiveStoreId(store.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToStreet = useCallback(() => {
    if (window.location.pathname !== '/' || window.location.hash) {
      window.history.pushState(null, '', '/');
    }
    setActiveStoreId(null);
    setAuthRoute(null);
  }, []);

  const handleContinueAsGuest = useCallback(() => {
    setIsGuest(true);
    backToStreet();
    notify('Browsing as guest. Sign in anytime from Settings.');
  }, [backToStreet, notify]);

  // Call AI Moderation server endpoint
  const callAiModerate = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/ai/moderate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        existingSkills: aiSkills,
        pastDecisions: aiDecisions.slice(0, 12),
      }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'AI moderation check unavailable.');
    }
    return res.json();
  };

  // Save new or edited Store
  const handleSaveStore = async (
    payload: Omit<Store, 'id' | 'ownerId' | 'ownerName' | 'createdAt' | 'updatedAt' | 'status'>,
    existingStoreId?: string
  ) => {
    if (!supabaseUser && !user) throw new Error('Please sign in to save a store.');

    let aiResult: {
      verdict?: string;
      routedSkillName?: string;
      reason?: string;
      adminQuestion?: string;
      riskFlags?: string[];
    } = {
      verdict: 'hold',
      routedSkillName: 'Hero Router Skill',
      reason: 'Queued for admin review.',
    };

    try {
      aiResult = await callAiModerate({
        targetType: 'store',
        name: payload.name,
        tagline: payload.tagline,
        description: payload.description,
        category: payload.category,
        itemsText: (payload.items || []).map((i) => `${i.name}: ${i.description}`).join('; '),
        ageConfirmedOver12: payload.ageConfirmedOver12,
      });
    } catch (err) {
      aiResult.reason = `Held safely for manual review (${err instanceof Error ? err.message : 'AI unavailable'}).`;
    }

    // Autonomous AI decides: approved (live immediately), hold (review queue), or remove (blocked)
    if (aiResult.verdict === 'remove') {
      throw new Error(
        `AI blocked this shop (${aiResult.routedSkillName || 'Safety Guard'}): ${aiResult.reason || 'Policy violation detected.'}`
      );
    }

    const finalStatus: Store['status'] =
      aiResult.verdict === 'approved' ? 'approved' : 'hold';

    const storeId = existingStoreId || makeId('store');
    const storeRef = doc(db, 'stores', storeId);

    const riskSummary = [
      ...(aiResult.riskFlags || []),
      aiResult.reason || '',
    ]
      .filter(Boolean)
      .join(' · ')
      .slice(0, 500);

    // Save to Supabase when signed in via Supabase
    if (supabaseUser) {
      const savedStore = await saveStoreRecord(
        supabaseUser.id,
        (supabaseUser.email?.split('@')[0] || 'Seller').slice(0, 100),
        payload,
        {
          status: finalStatus,
          aiRiskReason: riskSummary,
          aiMatchedSkill: (aiResult.routedSkillName || 'Hero Router Skill').slice(0, 120),
        },
        existingStoreId
      );

      try {
        await createAiDecisionRecord(supabaseUser.id, {
          targetType: aiResult.verdict === 'ask_admin' ? 'question' : 'store',
          targetId: savedStore.id,
          targetName: payload.name,
          category: payload.category,
          contentSnippet: `${payload.tagline} — ${payload.description}`,
          routedSkillName: aiResult.routedSkillName || 'Hero Router Skill',
          aiRecommendation: finalStatus === 'approved' ? 'Autonomous approve' : 'Autonomous hold',
          adminQuestion: aiResult.adminQuestion || undefined,
          adminDecision: finalStatus === 'approved' ? 'approve' : 'hold',
          adminNote: aiResult.reason || undefined,
        });
      } catch {
        /* non-fatal */
      }

      await Promise.all([loadPublicData(), loadPrivateData()]);
      return {
        status: savedStore.status,
        aiMatchedSkill: aiResult.routedSkillName,
        aiRiskReason: riskSummary,
        adminQuestion: aiResult.adminQuestion,
      };
    }

    if (!user) throw new Error('Please sign in to save a store.');

    const docData: Record<string, unknown> = {
      ownerId: user.uid,
      ownerName: (user.displayName || 'Seller').slice(0, 100),
      name: payload.name,
      tagline: payload.tagline,
      description: payload.description,
      category: payload.category,
      country: payload.country,
      interiorTheme: payload.interiorTheme,
      hasOfflineStore: payload.hasOfflineStore,
      items: payload.items || [],
      categoryClips: payload.categoryClips || [],
      status: isAdmin ? finalStatus : 'hold',
      aiRiskReason: riskSummary,
      aiMatchedSkill: (aiResult.routedSkillName || 'Hero Router Skill').slice(0, 120),
      ageConfirmedOver12: true,
      updatedAt: serverTimestamp(),
    };

    if (payload.region) docData.region = payload.region;
    if (payload.imageUrl) docData.imageUrl = payload.imageUrl;
    if (payload.accentColor) docData.accentColor = payload.accentColor;
    if (payload.contactEmail) docData.contactEmail = payload.contactEmail;
    if (payload.contactPhone) docData.contactPhone = payload.contactPhone;
    if (payload.websiteUrl) docData.websiteUrl = payload.websiteUrl;
    if (payload.socialHandle) docData.socialHandle = payload.socialHandle;
    if (payload.locationAddress) docData.locationAddress = payload.locationAddress;
    if (payload.locationCity) docData.locationCity = payload.locationCity;
    if (typeof payload.locationLat === 'number') docData.locationLat = payload.locationLat;
    if (typeof payload.locationLng === 'number') docData.locationLng = payload.locationLng;

    try {
      if (existingStoreId) {
        await updateDoc(storeRef, docData);
      } else {
        await setDoc(storeRef, { ...docData, createdAt: serverTimestamp() });
      }
    } catch (err) {
      handleFirestoreError(err, existingStoreId ? OperationType.UPDATE : OperationType.CREATE, `stores/${storeId}`);
    }

    // If AI needs to ask the admin what to do, log a pending question in aiDecisions
    if (aiResult.verdict === 'ask_admin' && aiResult.adminQuestion) {
      const qId = makeId('q');
      try {
        await setDoc(doc(db, 'aiDecisions', qId), {
          targetType: 'question',
          targetId: storeId,
          targetName: payload.name.slice(0, 140),
          category: payload.category,
          contentSnippet: `${payload.tagline} — ${payload.description}`.slice(0, 800),
          routedSkillName: (aiResult.routedSkillName || 'Hero Router Skill').slice(0, 120),
          aiRecommendation: 'Ask admin for new rule',
          adminQuestion: aiResult.adminQuestion.slice(0, 500),
          adminDecision: 'pending',
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Could not log AI question:', err);
      }
    }

    await Promise.all([loadPublicData(), loadPrivateData()]);
    return {
      status: finalStatus,
      aiMatchedSkill: aiResult.routedSkillName,
      aiRiskReason: riskSummary,
      adminQuestion: aiResult.adminQuestion,
    };
  };

  const handleDeleteStore = async (storeId: string) => {
    if (supabaseUser) {
      try {
        await deleteStoreRecord(supabaseUser.id, storeId);
        notify('Store removed.');
        await Promise.all([loadPublicData(), loadPrivateData()]);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to delete store.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'stores', storeId));
      notify('Store removed.');
      await Promise.all([loadPublicData(), loadPrivateData()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `stores/${storeId}`);
    }
  };

  // Submit review through AI moderation
  const handleSubmitReview = async (
    store: Store,
    rating: number,
    comment: string
  ): Promise<{ status: Review['status']; reason?: string }> => {
    const activeSupaUser = supabaseUser || (await supabase.auth.getSession()).data.session?.user || null;
    if (!activeSupaUser && !user) {
      throw new Error('Please sign in to post a review.');
    }

    let aiResult: { verdict?: string; routedSkillName?: string; reason?: string; riskFlags?: string[]; adminQuestion?: string } = {
      verdict: 'approved',
      routedSkillName: 'Hero Router → Community Review Guard',
      reason: 'Autonomously approved: passed safety guidelines.',
    };
    try {
      aiResult = await callAiModerate({
        targetType: 'review',
        name: store.name,
        category: 'Reviews',
        description: comment,
      });
    } catch {
      aiResult = {
        verdict: 'hold',
        routedSkillName: 'Hero Router → Community Review Guard',
        reason: 'Queued safely for review moderation.',
      };
    }

    if (aiResult.verdict === 'remove') {
      throw new Error(
        `AI blocked this review (${aiResult.routedSkillName || 'Review Guard'}): ${aiResult.reason || 'Policy violation detected.'}`
      );
    }

    const reviewDecisionStatus: Review['status'] =
      aiResult.verdict === 'approved' ? 'approved' : 'hold';

    const riskText = [...(aiResult.riskFlags || []), aiResult.reason || ''].filter(Boolean).join(' · ').slice(0, 400);
    const skillName = (aiResult.routedSkillName || 'Community Review Guard').slice(0, 120);

    if (activeSupaUser) {
      const created = await createReviewRecord(
        activeSupaUser.id,
        (activeSupaUser.email?.split('@')[0] || 'Visitor').slice(0, 100),
        {
          storeId: store.id,
          rating,
          comment,
          status: reviewDecisionStatus,
          aiRiskReason: riskText,
          aiMatchedSkill: skillName,
        }
      );

      try {
        await createAiDecisionRecord(activeSupaUser.id, {
          targetType: 'review',
          targetId: created.id,
          targetName: `Review on ${store.name}`,
          category: 'Reviews',
          contentSnippet: comment,
          routedSkillName: skillName,
          aiRecommendation: reviewDecisionStatus === 'approved' ? 'Autonomous approve' : 'Autonomous hold',
          adminDecision: reviewDecisionStatus === 'approved' ? 'approve' : 'hold',
          adminNote: aiResult.reason || undefined,
        });
      } catch {
        /* non-fatal */
      }

      if (reviewDecisionStatus === 'approved') {
        setStoreReviews((prev) => [created, ...prev]);
        notify('Review published.');
      } else {
        notify('Review placed in hold queue.');
      }
      await loadPrivateData();
      return { status: reviewDecisionStatus, reason: aiResult.reason };
    }

    if (!user) throw new Error('Please sign in to post a review.');

    const reviewId = makeId('rev');
    // Firestore security rules require non-admin reviews to enter 'hold'
    const finalStatus: Review['status'] = isAdmin ? reviewDecisionStatus : 'hold';

    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        storeId: store.id,
        authorId: user.uid,
        authorName: (user.displayName || 'Visitor').slice(0, 100),
        rating,
        comment: comment.slice(0, 800),
        status: finalStatus,
        aiRiskReason: riskText,
        aiMatchedSkill: skillName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
    }

    if (finalStatus === 'approved') {
      setStoreReviews((prev) => [
        {
          id: reviewId,
          storeId: store.id,
          authorId: user.uid,
          authorName: user.displayName || 'Visitor',
          rating,
          comment,
          status: 'approved',
        },
        ...prev,
      ]);
      notify('Review published.');
    } else {
      notify('Review submitted for moderation.');
    }
    await loadPrivateData();
    return { status: finalStatus, reason: aiResult.reason };
  };

  // Report listing
  const handleSubmitReport = async (
    targetType: 'store' | 'review',
    targetId: string,
    targetName: string,
    reason: string,
    details: string
  ) => {
    const activeSupaUser = supabaseUser || (await supabase.auth.getSession()).data.session?.user || null;
    if (activeSupaUser) {
      await createReportRecord(activeSupaUser.id, { targetType, targetId, targetName, reason, details });
      notify('Report submitted for moderation review.');
      await loadPrivateData();
      return;
    }
    if (!user) throw new Error('Please sign in to report a listing.');
    const reportId = makeId('rep');
    try {
      await setDoc(doc(db, 'reports', reportId), {
        targetType,
        targetId: targetId.slice(0, 128),
        targetName: targetName.slice(0, 140),
        reason: reason.slice(0, 100),
        details: details.slice(0, 600),
        reporterId: user.uid,
        status: 'open',
        createdAt: serverTimestamp(),
      });
      notify('Report submitted for moderation review.');
      await loadPrivateData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
    }
  };

  // Save current shop street filter into user_files
  const handleSaveFilter = async () => {
    if (!supabaseUser && !user) {
      navigateToAuth('login');
      return;
    }
    const filterPayload = JSON.stringify({
      searchQuery,
      categoryFilter,
      countryFilter,
    });
    const nameParts = [
      categoryFilter !== 'ALL' ? categoryFilter : 'All',
      countryFilter !== 'ALL' ? countryFilter : 'Global',
      searchQuery ? `"${searchQuery}"` : '',
    ].filter(Boolean);
    const fileName = `Filter: ${nameParts.join(' · ')}`.slice(0, 150);

    if (supabaseUser) {
      try {
        await saveFilterRecord(supabaseUser.id, fileName, filterPayload);
        notify('Saved filter to My Files & Filters.');
        await loadPrivateData();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save filter.');
      }
      return;
    }

    if (!user) return;
    const fileId = makeId('flt');
    try {
      await setDoc(doc(db, 'userFiles', fileId), {
        ownerId: user.uid,
        fileName,
        mimeType: 'application/json',
        sizeBytes: filterPayload.length,
        fileKind: 'filter',
        contentPreview: filterPayload,
        createdAt: serverTimestamp(),
      });
      notify('Saved filter to My Files & Filters.');
      await loadPrivateData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `userFiles/${fileId}`);
    }
  };

  // Upload user file to private Supabase Storage ('app-files') + user_files table
  const handleUploadFile = async (file: File) => {
    const activeSupaUser = supabaseUser || (await supabase.auth.getSession()).data.session?.user || null;
    if (activeSupaUser) {
      const created = await uploadUserFileRecord(activeSupaUser.id, file, 'user-files');
      setUserFiles((prev) => [created, ...prev.filter((f) => f.id !== created.id)]);
      return;
    }
    if (!user) throw new Error('Please sign in to upload files.');
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Maximum file size is 10 MB.');
    }
    const fileId = makeId('file');
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
    const path = `users/${user.uid}/${fileId}_${safeName}`;
    let storageUrl = '';
    let storagePath = '';

    try {
      const sRef = storageRef(storage, path);
      await uploadBytes(sRef, file);
      storageUrl = await getDownloadURL(sRef);
      storagePath = path;
    } catch {
      if (file.size > 4000) {
        throw new Error('Firebase Storage needs rules enabled in the console for large binary uploads. Small text/JSON files under 4KB can still be saved.');
      }
    }

    let contentPreview = '';
    if (!storageUrl && file.size <= 3500) {
      contentPreview = await file.text().catch(() => '');
    }

    try {
      await setDoc(doc(db, 'userFiles', fileId), {
        ownerId: user.uid,
        fileName: file.name.slice(0, 160),
        mimeType: (file.type || 'application/octet-stream').slice(0, 100),
        sizeBytes: file.size,
        fileKind: file.type.startsWith('image/') ? 'image' : 'document',
        ...(storageUrl ? { storageUrl, storagePath } : {}),
        ...(contentPreview ? { contentPreview: contentPreview.slice(0, 4000) } : {}),
        createdAt: serverTimestamp(),
      });
      await loadPrivateData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `userFiles/${fileId}`);
    }
  };

  const handleDeleteFile = async (record: UserFile) => {
    const activeSupaUser = supabaseUser || (await supabase.auth.getSession()).data.session?.user || null;
    if (activeSupaUser) {
      try {
        await deleteUserFileRecord(activeSupaUser.id, record);
        setUserFiles((prev) => prev.filter((f) => f.id !== record.id));
        notify('Deleted file.');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to delete file.');
      }
      return;
    }
    if (record.storagePath) {
      try {
        await deleteObject(storageRef(storage, record.storagePath));
      } catch {
        /* ignore if already removed from storage */
      }
    }
    try {
      await deleteDoc(doc(db, 'userFiles', record.id));
      setUserFiles((prev) => prev.filter((f) => f.id !== record.id));
      notify('Deleted file.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `userFiles/${record.id}`);
    }
  };

  // Admin moderation handlers (log into aiDecisions so AI learns!)
  const handleModerateStore = async (
    store: Store,
    action: 'approve' | 'hold' | 'remove' | 'ban',
    note: string
  ) => {
    if (!user || !isAdmin) return;
    const statusMap = {
      approve: 'approved',
      hold: 'hold',
      remove: 'removed',
      ban: 'banned',
    } as const;

    try {
      await updateDoc(doc(db, 'stores', store.id), {
        status: statusMap[action],
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'aiDecisions', makeId('dec')), {
        targetType: 'store',
        targetId: store.id,
        targetName: store.name.slice(0, 140),
        category: store.category,
        contentSnippet: `${store.tagline} — ${store.description}`.slice(0, 800),
        routedSkillName: (store.aiMatchedSkill || 'Hero Router Skill').slice(0, 120),
        adminDecision: action,
        adminNote: note.slice(0, 600),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify(`Store "${store.name}" updated to ${statusMap[action]}.`);
      await Promise.all([loadPublicData(), loadPrivateData()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `stores/${store.id}`);
    }
  };

  const handleModerateReview = async (
    review: Review,
    action: 'approve' | 'hold' | 'remove',
    note: string
  ) => {
    if (!user || !isAdmin) return;
    const statusMap = {
      approve: 'approved',
      hold: 'hold',
      remove: 'removed',
    } as const;
    try {
      await updateDoc(doc(db, 'reviews', review.id), {
        status: statusMap[action],
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'aiDecisions', makeId('dec')), {
        targetType: 'review',
        targetId: review.id,
        targetName: `Review by ${review.authorName}`.slice(0, 140),
        category: 'Reviews',
        contentSnippet: review.comment.slice(0, 800),
        routedSkillName: (review.aiMatchedSkill || 'Community Review Guard').slice(0, 120),
        adminDecision: action,
        adminNote: note.slice(0, 600),
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify(`Review updated to ${statusMap[action]}.`);
      await loadPrivateData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${review.id}`);
    }
  };

  const handleAnswerQuestion = async (
    decision: AiDecision,
    answer: 'approve' | 'hold' | 'remove' | 'ban',
    note: string
  ) => {
    if (!user || !isAdmin) return;
    const res = await fetch('/api/ai/learn-skill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: decision.category,
        adminQuestion: decision.adminQuestion,
        contentSnippet: decision.contentSnippet,
        adminDecision: answer,
        adminNote: note,
      }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Could not generate learned skill.');
    }
    const skill = await res.json();
    const skillId = makeId('skill');
    await setDoc(doc(db, 'aiSkills', skillId), {
      name: String(skill.name).slice(0, 120),
      category: String(skill.category).slice(0, 80),
      isHero: false,
      description: String(skill.description).slice(0, 600),
      playbookRule: String(skill.playbookRule).slice(0, 800),
      defaultAction: skill.defaultAction,
      keywords: Array.isArray(skill.keywords) ? skill.keywords.slice(0, 15) : [],
      examplesCount: 1,
      source: 'learned',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'aiDecisions', decision.id), {
      adminDecision: answer,
      adminNote: note.slice(0, 600),
      learnedSkillName: String(skill.name).slice(0, 120),
      updatedAt: serverTimestamp(),
    });
    await Promise.all([loadPublicData(), loadPrivateData()]);
  };

  const handleBuildPlaybook = async () => {
    if (!user || !isAdmin) return;
    const res = await fetch('/api/ai/build-playbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pastDecisions: aiDecisions.slice(0, 25),
        existingSkills: aiSkills,
        categories: [...STORE_CATEGORIES, 'Reviews'],
      }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || 'Unable to rebuild playbook.');
    }
    const data: PlaybookFlowchart = await res.json();
    setPlaybook(data);

    // Save hero & newly recommended skills to Firestore
    for (const sk of (data.recommendedSkills || []).slice(0, 10)) {
      const skillId = makeId('skill');
      try {
        await setDoc(doc(db, 'aiSkills', skillId), {
          name: sk.name.slice(0, 120),
          category: sk.category.slice(0, 80),
          isHero: false,
          description: sk.description.slice(0, 600),
          playbookRule: sk.playbookRule.slice(0, 800),
          defaultAction: sk.defaultAction,
          keywords: (sk.keywords || []).slice(0, 15),
          examplesCount: aiDecisions.length,
          source: 'learned',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Skill save skipped:', err);
      }
    }
    await loadPublicData();
  };

  const handleResolveReport = async (reportId: string, status: 'resolved' | 'dismissed') => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'reports', reportId), { status });
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
    }
  };

  const grainientTheme = useMemo(() => {
    const shade = (hex: string, factor: number) => {
      const r = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(1, 3), 16) * factor)));
      const g = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(3, 5), 16) * factor)));
      const b = Math.min(255, Math.max(0, Math.round(parseInt(hex.slice(5, 7), 16) * factor)));
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    };
    const tint = (hex: string, amount: number) => {
      const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) + (255 - parseInt(hex.slice(1, 3), 16)) * amount));
      const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) + (255 - parseInt(hex.slice(3, 5), 16)) * amount));
      const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) + (255 - parseInt(hex.slice(5, 7), 16)) * amount));
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    };

    if (surface === 'sand') {
      return {
        colors: ['#cbb493', '#e0d1ba', '#ede3d1', '#f5eee0', '#fcf8f0'],
        lightMode: true,
      };
    }
    if (surface === 'paper') {
      return {
        colors: ['#cbd5e1', '#e2e8f0', '#f1f5f9', '#f8fafc', '#ffffff'],
        lightMode: true,
      };
    }
    if (surface === 'lilac') {
      return {
        colors: ['#8b5cf6', '#c4b5fd', '#ddd6fe', '#ede9fe', '#f5f3ff'],
        lightMode: true,
      };
    }
    if (surface === 'custom' && /^#[0-9a-fA-F]{6}$/.test(customSurfaceColor)) {
      const r = parseInt(customSurfaceColor.slice(1, 3), 16);
      const g = parseInt(customSurfaceColor.slice(3, 5), 16);
      const b = parseInt(customSurfaceColor.slice(5, 7), 16);
      const isDark = (r * 299 + g * 587 + b * 114) / 1000 < 140;
      return {
        colors: [
          shade(customSurfaceColor, 0.45),
          shade(customSurfaceColor, 0.72),
          customSurfaceColor,
          tint(customSurfaceColor, 0.35),
          tint(customSurfaceColor, 0.72),
        ],
        lightMode: !isDark,
      };
    }
    return {
      colors: ['#240459', '#828db3', '#3b82f6', '#94a3b8', '#aab4fe'],
      lightMode: false,
    };
  }, [surface, customSurfaceColor]);

  return (
    <div className="min-h-screen flex flex-col relative isolate">
      <GlassSurfaceDefs />
      {/* Full-bleed fixed website background */}
      <div className="cb-wallpaper-layer" aria-hidden="true" />
      <Grainient
        colors={grainientTheme.colors}
        angle={55}
        flow={0.8}
        silk={0.35}
        grainAmount={0.08}
        lightMode={grainientTheme.lightMode}
        className="fixed inset-0 z-0"
      />

      {/* 2-second center-outward pixel grid entrance reveal */}
      {!entranceDone && <PixelEntrance onDone={() => setEntranceDone(true)} />}

      {/* Top Border Bar: [Settings (left)] — [ClientBucket (center)] — [Plus Button (right)] */}
      <header className="sticky top-0 z-40 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-[var(--cb-chrome-border)] bg-[var(--cb-chrome-bg)] backdrop-blur-xl">
        {/* Top-Left: Settings button */}
        <GlassSurface
          width={44}
          height={44}
          borderRadius={16}
          distortionScale={-180}
          displace={0.5}
          backgroundOpacity={0.1}
          className="shrink-0 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
        >
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label={t.settings}
            className="w-full h-full inline-flex items-center justify-center text-[var(--cb-chrome-ink)] cursor-pointer rounded-2xl"
          >
            <Settings className="w-4 h-4" />
          </button>
        </GlassSurface>

        {/* Top Border Brand Name: ClientBucket */}
        <a
          href="#"
          onClick={(e) => {
            e.preventDefault();
            backToStreet();
          }}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[var(--cb-chrome-ink)] whitespace-nowrap shrink-0 h-[34.9875px] border-[0px] [border-style:dotted]"
        >
          {t.brand}
        </a>

        {/* Top-Right: Plus button popping up Manage Store & Add Store */}
        <div className="relative shrink-0">
          <GlassSurface
            width={44}
            height={44}
            borderRadius={16}
            distortionScale={-180}
            displace={0.5}
            backgroundOpacity={0.1}
            className="transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
          >
            <button
              type="button"
              onClick={() => setPlusMenuOpen((prev) => !prev)}
              aria-label="Store menu"
              aria-expanded={plusMenuOpen}
              className="w-full h-full inline-flex items-center justify-center text-[var(--cb-chrome-ink)] cursor-pointer rounded-2xl"
            >
              <Plus className="w-5 h-5" />
            </button>
          </GlassSurface>

          {plusMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setPlusMenuOpen(false)}
              />
              <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[var(--cb-surface-solid)] border border-[var(--cb-border-strong)] shadow-xl p-1.5 z-40 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    if (!supabaseUser && !user) {
                      notify('Please sign in to manage or create a shop.');
                      navigateToAuth('login');
                      return;
                    }
                    setEditorMode('manage');
                  }}
                  className="frosted-btn w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-4 h-4 text-[var(--cb-accent)]" />
                  {t.manageStore}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlusMenuOpen(false);
                    if (!supabaseUser && !user) {
                      notify('Please sign in to create a shop.');
                      navigateToAuth('login');
                      return;
                    }
                    setEditorMode('add');
                  }}
                  className="frosted-btn w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left cursor-pointer whitespace-nowrap"
                >
                  <StoreIcon className="w-4 h-4 text-[var(--cb-accent)]" />
                  {t.addStore}
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative z-10">
        {authRoute === 'login' ? (
          <SignIn
            onAuthSuccess={() => {
              setIsGuest(false);
              backToStreet();
            }}
            onNavigateSignUp={() => navigateToAuth('signup')}
            onContinueAsGuest={handleContinueAsGuest}
          />
        ) : authRoute === 'signup' ? (
          <SignUp
            onAuthSuccess={() => {
              setIsGuest(false);
              backToStreet();
            }}
            onNavigateLogin={() => navigateToAuth('login')}
            onContinueAsGuest={handleContinueAsGuest}
          />
        ) : authRoute === 'dashboard' ? (
          <ProtectedRoute onRedirectToLogin={() => navigateToAuth('login', true)}>
            {(session) => (
              <Dashboard
                session={session}
                onBackHome={backToStreet}
                onSignedOut={() => {
                  setSupabaseEmail(null);
                  navigateToAuth('login', true);
                  notify('Signed out.');
                }}
              />
            )}
          </ProtectedRoute>
        ) : activeStore ? (
          <StoreDetailView
            store={activeStore}
            reviews={storeReviews}
            t={t}
            user={user}
            isAuthenticated={Boolean(supabaseUser || user)}
            onBack={backToStreet}
            onSubmitReview={handleSubmitReview}
            onSubmitReport={handleSubmitReport}
            onRequireAuth={() => {
              notify('Please sign in to submit a review or report.');
              navigateToAuth('login');
            }}
          />
        ) : (
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-16 space-y-8 bg-transparent">
            {/* Editorial Street Hero & Search Controls */}
            <section className="relative z-10 space-y-6">
              <div className="max-w-3xl space-y-2.5">
                <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-balance text-[#ece8e1]">
                  {t.streetHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#f3eaea] leading-relaxed max-w-2xl">
                  {t.streetSubtitle}
                </p>
              </div>

              {/* Search, Country Filter, and Save Filter Bar */}
              <div className="flex flex-wrap items-center gap-3">
                <GlowingSearchBar
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder={t.searchPlaceholder}
                />

                <GlassSurface
                  height={44}
                  borderRadius={16}
                  distortionScale={-180}
                  displace={0.5}
                  backgroundOpacity={0.1}
                  className="shrink-0 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <select
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    aria-label={t.countryFilter}
                    className="h-full pl-4 pr-8 bg-transparent text-sm font-medium text-[var(--cb-chrome-ink)] cursor-pointer focus:outline-none appearance-none"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">
                      {t.allCountries}
                    </option>
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c} className="bg-slate-900 text-white">
                        {c}
                      </option>
                    ))}
                  </select>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 text-[10px] text-[var(--cb-chrome-ink)] opacity-80"
                  >
                    ▾
                  </span>
                </GlassSurface>

                <button
                  type="button"
                  onClick={handleSaveFilter}
                  className="frosted-btn-chrome inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-4 h-4 text-[var(--cb-chrome-accent)]" />
                  {t.saveFilter}
                </button>
              </div>

              {/* Category Filter Strip */}
              <CategoryRadioStrip
                allLabel={t.allCategories}
                categories={STORE_CATEGORIES}
                value={categoryFilter}
                onChange={setCategoryFilter}
              />
            </section>

            {/* Shop Street Grid */}
            <section className="relative z-10 space-y-4">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--cb-chrome-subtle)]">
                <span>
                  {t.showcaseNote} · <span className="tabular-nums">{filteredStores.length}</span>{' '}
                  {filteredStores.length === 1 ? 'storefront' : 'storefronts'}
                </span>
                {(categoryFilter !== 'ALL' || countryFilter !== 'ALL' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('ALL');
                      setCountryFilter('ALL');
                      setSearchQuery('');
                    }}
                    className="font-medium text-[var(--cb-chrome-accent)] hover:underline cursor-pointer"
                  >
                    {t.resetFilters}
                  </button>
                )}
              </div>

              {filteredStores.length === 0 ? (
                <div className="frosted-panel rounded-3xl p-12 text-center space-y-3">
                  {allStreetStores.length === 0 ? (
                    <>
                      <p className="text-sm text-[var(--cb-ink-muted)]">
                        No storefronts published yet. Be the first to open a shop.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (!supabaseUser && !user) {
                            notify('Please sign in to create a shop.');
                            navigateToAuth('login');
                            return;
                          }
                          setEditorMode('add');
                        }}
                        className="frosted-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <StoreIcon className="w-3.5 h-3.5" />
                        {t.addStore}
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-[var(--cb-ink-muted)]">{t.noStoresMatch}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setCategoryFilter('ALL');
                          setCountryFilter('ALL');
                          setSearchQuery('');
                        }}
                        className="frosted-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        {t.resetFilters}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredStores.map((store, index) => (
                      <StorefrontCard
                        key={store.id}
                        store={store}
                        stepInsideLabel={t.stepInside}
                        holdBadge={t.holdBadge}
                        onEnter={openStore}
                        isFirst={index === 0}
                      />
                    ))}
                  </div>
                  {/* Subtle Shop Street Curb Line */}
                  <div className="h-1 cb-street-curb opacity-70 mt-4" aria-hidden="true" />
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Footer with Mandatory Disclaimer & Policies */}
      <footer className="relative z-10 border-t border-[var(--cb-chrome-border)] bg-[var(--cb-chrome-footer-bg)] backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 text-xs text-[var(--cb-chrome-muted)] leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-[var(--cb-chrome-ink)]">{t.disclaimerTitle}</h3>
            <p>{t.disclaimerBody}</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-[var(--cb-chrome-ink)]">{t.guidelinesTitle}</h3>
            <p>{t.guidelinesBody}</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-[var(--cb-chrome-ink)]">{t.termsTitle}</h3>
            <p>{t.termsBody}</p>
          </div>
          <div className="space-y-1.5">
            <h3 className="font-semibold text-[var(--cb-chrome-ink)]">{t.crossBorderTitle}</h3>
            <p>{t.crossBorderBody}</p>
          </div>
        </div>
        <div className="border-t border-[var(--cb-chrome-border)] px-4 sm:px-6 py-4 max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--cb-chrome-subtle)]">
          <span className="font-display font-semibold text-[var(--cb-chrome-ink)]">{t.brand}</span>
          <span>Global storefront discovery directory · English / മലയാളം / हिन्दी</span>
        </div>
      </footer>

      {/* Settings Drawer (Top Left) */}
      <SettingsDrawer
        open={settingsOpen}
        t={t}
        user={user}
        supabaseEmail={supabaseEmail}
        isGuest={isGuest}
        isAdmin={isAdmin}
        language={language}
        surface={surface}
        customSurfaceColor={customSurfaceColor}
        ageConfirmedOver12={ageConfirmedOver12}
        onClose={() => setSettingsOpen(false)}
        onChangeLanguage={(lang) => {
          setLanguage(lang);
          persistUserPref({ preferredLanguage: lang });
        }}
        onChangeSurface={(s) => {
          setSurface(s);
          persistUserPref({ preferredSurface: s });
        }}
        onChangeCustomSurfaceColor={(color) => {
          setCustomSurfaceColor(color);
          setSurface('custom');
        }}
        onToggleAgeConfirmed={(val) => {
          setAgeConfirmedOver12(val);
          persistUserPref({ ageConfirmedOver12: val });
        }}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onOpenSignIn={() => navigateToAuth('login')}
        onOpenSignUp={() => navigateToAuth('signup')}
        onContinueAsGuest={handleContinueAsGuest}
        onOpenDashboard={() => navigateToAuth('dashboard')}
        onSignOutSupabase={async () => {
          await supabase.auth.signOut();
          setSupabaseUser(null);
          setSupabaseEmail(null);
          notify('Signed out.');
        }}
        onOpenFiles={() => {
          if (!supabaseUser && !user) {
            navigateToAuth('login');
            return;
          }
          setFilesOpen(true);
        }}
        onOpenAiStudio={() => setAiStudioOpen(true)}
      />

      {/* Add / Manage Store Modal (Only logged-in users can create or manage a shop) */}
      {editorMode && (supabaseUser || user) && (
        <StoreEditorModal
          mode={editorMode}
          myStores={myStores}
          t={t}
          ageConfirmedDefault={ageConfirmedOver12}
          onClose={() => setEditorMode(null)}
          onSaveStore={handleSaveStore}
          onDeleteStore={handleDeleteStore}
        />
      )}

      {/* Personal File Storage & Saved Filters Drawer */}
      <MyFilesDrawer
        open={filesOpen}
        files={userFiles}
        t={t}
        onClose={() => setFilesOpen(false)}
        onUploadFile={handleUploadFile}
        onDeleteFile={handleDeleteFile}
        onApplyFilter={(json) => {
          try {
            const parsed = JSON.parse(json);
            if (typeof parsed.searchQuery === 'string') setSearchQuery(parsed.searchQuery);
            if (typeof parsed.categoryFilter === 'string') setCategoryFilter(parsed.categoryFilter);
            if (typeof parsed.countryFilter === 'string') setCountryFilter(parsed.countryFilter);
            backToStreet();
            notify('Applied saved street filter.');
          } catch {
            notify('Could not parse saved filter.');
          }
        }}
      />

      {/* Adaptive AI Safety Hold Queue & Skill Playbook Studio */}
      <AiStudioModal
        open={aiStudioOpen}
        isAdmin={isAdmin}
        t={t}
        heldStores={heldStores}
        heldReviews={heldReviews}
        reports={reports}
        skills={aiSkills}
        decisions={aiDecisions}
        playbook={playbook}
        onClose={() => setAiStudioOpen(false)}
        onModerateStore={handleModerateStore}
        onModerateReview={handleModerateReview}
        onAnswerQuestion={handleAnswerQuestion}
        onResolveReport={handleResolveReport}
        onBuildPlaybook={handleBuildPlaybook}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] px-5 py-3 rounded-2xl bg-[var(--cb-ink)] text-white text-xs font-medium shadow-xl max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
