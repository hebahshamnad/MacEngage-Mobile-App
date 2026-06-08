import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiFetchAdmin } from '../constants/api';
import { Colors } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import AdminMainTab from './AdminDashboardScreen';
import AdminProfileTab from './AdminProfileScreen';
import AdminAccessTab from './AdminAccessTab';
import EventManagerScreen from './AdminEventManagerScreen';
import CheckInScreen from './AdminCheckInTab';
import { ErrorBanner } from './AdminSharedComponents';
import type {
  AdminPage,
  EventLite,
  AdminProfile,
  AdminAccessUser,
  AdminAccessPayload,
  AnalyticsOverview,
} from './adminTypes';

// ─── Design Tokens ────────────────────────────────────────────────────────────
const MAROON = Colors.maroonPrimary;
const GOLD   = '#E8B84B';
const WHITE  = Colors.white;

// ─── MES Events Header ────────────────────────────────────────────────────────
function MESHeader() {
  const { logout } = useAuth() as any;
  const insets = useSafeAreaInsets();

  return (
    <View style={[headerStyles.container, { paddingTop: insets.top }]}>
      <View style={headerStyles.row}>
        {/* Left – wordmark */}
        <View style={headerStyles.left}>
          <View style={headerStyles.accentBar} />
          <View>
            <Text style={headerStyles.subtitle}>MacEngage</Text>
            <Text style={headerStyles.title}>Admin Center</Text>
          </View>
        </View>

        {/* Right – logout */}
        <TouchableOpacity
          style={headerStyles.logoutBtn}
          onPress={logout}
          activeOpacity={0.75}
          accessibilityLabel="Log out"
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={14} color={MAROON} />
          <Text style={headerStyles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const headerStyles = StyleSheet.create({
  container: {
    backgroundColor: MAROON,
    paddingBottom: 12,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6 },
      android: { elevation: 6 },
    }),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accentBar: {
    width: 3,
    height: 34,
    borderRadius: 2,
    backgroundColor: GOLD,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '600',
    color: GOLD,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    opacity: 0.9,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: WHITE,
    letterSpacing: -0.5,
    marginTop: -1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 20,
    backgroundColor: GOLD,
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '700',
    color: MAROON,
    letterSpacing: 0.1,
  },
});

// ─── Admin Portal Screen ──────────────────────────────────────────────────────
export default function AdminPortalScreen() {
  const { user, logout, forceLogout } = useAuth();
  const insets = useSafeAreaInsets();
  const [activePage, setActivePage] = useState<AdminPage>('main');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<EventLite[]>([]);
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [admins, setAdmins] = useState<AdminAccessUser[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminAccessUser[]>([]);

  // ── Load all data ────────────────────────────────────────────────────────────
  const loadAdminAccess = async () => {
    const res = await apiFetchAdmin('/api/auth/admin-access');
    if (res.status === 401) { await forceLogout(); return; }
    if (!res.ok) return;
    const data = (await res.json()) as AdminAccessPayload;
    setAdmins(Array.isArray(data.admins) ? data.admins : []);
    setAdminRequests(Array.isArray(data.requests) ? data.requests : []);
  };

  const loadAll = async () => {
    if (!user) { setLoading(false); return; }
    setError(null);
    setLoading(true);
    try {
      const [eventsRes, profileRes, accessRes] = await Promise.all([
        apiFetchAdmin('/api/analytics/overview'),
        apiFetchAdmin(`/api/auth/profile?email=${encodeURIComponent(user.email)}`),
        apiFetchAdmin('/api/auth/admin-access'),
      ]);
      if ([eventsRes, profileRes, accessRes].some((r) => r.status === 401)) {
        await forceLogout();
        return;
      }
      if (!eventsRes.ok || !profileRes.ok) throw new Error();
      const analyticsData = (await eventsRes.json()) as AnalyticsOverview;
      const profileData = (await profileRes.json()) as AdminProfile;
      const accessData = (await accessRes.json()) as AdminAccessPayload;
      setEvents(Array.isArray(analyticsData.events) ? analyticsData.events : []);
      setProfile(profileData);
      setAdmins(Array.isArray(accessData.admins) ? accessData.admins : []);
      setAdminRequests(Array.isArray(accessData.requests) ? accessData.requests : []);
    } catch {
      setError('Could not load admin data. Check mobile admin API on port 3125.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, [user?.email]);

  // ── Lightweight refresh for events only ───────────────────────────────────────
  const refreshEvents = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetchAdmin('/api/analytics/overview');
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) return;
      const data = (await res.json()) as AnalyticsOverview;
      setEvents(Array.isArray(data.events) ? data.events : []);
    } catch { /* silent */ }
  }, [user?.email]);

  // ── Refresh events when switching to events tab ───────────────────────────────
  useEffect(() => {
    if (activePage !== 'events' || !user) return;
    void refreshEvents();
  }, [activePage, user?.email, refreshEvents]);

  // ── Guard ────────────────────────────────────────────────────────────────────
  if (!user || user.role !== 'admin') {
    return (
      <View style={styles.centeredState}>
        <Text style={styles.unauthorizedTitle}>Admin Access Required</Text>
        <Text style={styles.unauthorizedBody}>This section is only available to admin accounts.</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={logout}>
          <Text style={styles.primaryBtnText}>Back to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* MES Events Header */}
      <MESHeader />

      {/* Content */}
      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        {error ? <ErrorBanner message={error} /> : null}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={Colors.maroonPrimary} />
          </View>
        ) : (
          <>
            {activePage === 'main' && (
              <AdminMainTab
                user={user}
                events={events}
                onNavigate={setActivePage}
              />
            )}
            {activePage === 'events' && (
              <EventManagerScreen
                events={events}
                onSessionExpired={forceLogout}
                onRefresh={refreshEvents}
              />
            )}
            {activePage === 'checkin' && (
              <CheckInScreen onNavigate={setActivePage} />
            )}
            {activePage === 'profile' && (
              <AdminProfileTab
                profile={profile}
                onProfileUpdated={(updated) => setProfile(updated)}
              />
            )}
            {activePage === 'access' && (
              <AdminAccessTab
                admins={admins}
                adminRequests={adminRequests}
                currentUserEmail={user.email}
                onReload={loadAdminAccess}
              />
            )}
          </>
        )}
      </ScrollView>

      {/* Bottom tab bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <BottomTabItem active={activePage === 'main'}    label="Main"    icon="home-outline"             onPress={() => setActivePage('main')} />
        <BottomTabItem active={activePage === 'events'}  label="Events"  icon="calendar-outline"         onPress={() => setActivePage('events')} />
        <BottomTabItem active={activePage === 'checkin'} label="QR"      icon="qr-code-outline"          onPress={() => setActivePage('checkin')} />
               <BottomTabItem active={activePage === 'access'}  label="Access"  icon="shield-checkmark-outline" onPress={() => setActivePage('access')} />

        <BottomTabItem active={activePage === 'profile'} label="Profile" icon="person-outline"           onPress={() => setActivePage('profile')} />
      </View>
    </View>
  );
}

// ─── Bottom Tab Item ──────────────────────────────────────────────────────────

function BottomTabItem({
  active,
  label,
  icon,
  onPress,
}: {
  active: boolean;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.bottomTabItem}>
      {active
        ? <View style={styles.bottomTabActiveIndicator} />
        : <View style={styles.bottomTabIndicatorSpacer} />
      }
      <Ionicons name={icon} size={20} color={active ? Colors.maroonPrimary : Colors.gray400} />
      <Text style={[styles.bottomTabLabel, active && styles.bottomTabLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.lightPinkBg },
  content: { flex: 1, backgroundColor: Colors.lightPinkBg },
  contentInner: { padding: 16, paddingBottom: 100, gap: 12 },
  loadingWrap: { marginTop: 24, alignItems: 'center' },
  centeredState: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: 20, backgroundColor: Colors.lightPinkBg,
  },
  unauthorizedTitle: { fontSize: 24, fontWeight: '800', color: Colors.maroonPrimary, marginBottom: 8, textAlign: 'center' },
  unauthorizedBody: { fontSize: 14, color: Colors.maroonMid, textAlign: 'center', marginBottom: 18 },
  primaryBtn: { backgroundColor: Colors.maroonPrimary, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
  primaryBtnText: { color: Colors.white, fontWeight: '700' },
  bottomBar: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderPink,
    backgroundColor: Colors.white,
    minHeight: 64,
    paddingTop: 4,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bottomTabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  bottomTabActiveIndicator: { width: 18, height: 2, borderRadius: 999, backgroundColor: Colors.maroonPrimary, marginBottom: 4 },
  bottomTabIndicatorSpacer: { width: 18, height: 2, marginBottom: 4 },
  bottomTabLabel: { color: Colors.gray400, fontWeight: '700', fontSize: 10 },
  bottomTabLabelActive: { color: Colors.maroonPrimary },
});
