import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { apiFetch } from '../constants/api';
import { formatDateEST, formatTimeEST } from '../lib/dateUtils';
import { Colors } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';
import QRModal from '../components/QRModal';
import { MyEventsStackParamList } from '../navigation/AppNavigator';

type Props = {
  navigation: NativeStackNavigationProp<MyEventsStackParamList, 'MyEventsList'>;
};

type Tab = 'upcoming' | 'past';
type SortBy = 'date-asc' | 'date-desc' | 'name-asc';

const SORT_LABELS: Record<SortBy, string> = {
  'date-asc': 'Earliest first',
  'date-desc': 'Latest first',
  'name-asc': 'Name (A–Z)',
};

export default function MyEventsScreen({ navigation }: Props) {
  const { forceLogout } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrValue, setQrValue] = useState('');
  const [tab, setTab] = useState<Tab>('upcoming');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('date-asc');
  const [showSortMenu, setShowSortMenu] = useState(false);

  const fetchUserEvents = async () => {
    setError(null);
    try {
      const res = await apiFetch('/api/users/me/registrations');
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) throw new Error('Failed to fetch events');
      const data = await res.json();
      setEvents(data.events || []);
    } catch (err) {
      console.error(err);
      setError('Could not load your events. Please tap Retry.');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchUserEvents();
    }, [])
  );

  const now = new Date();

  const upcomingEvents = useMemo(
    () => events.filter((e) => new Date(e.eventDate) >= now),
    [events]
  );
  const pastEvents = useMemo(
    () => events.filter((e) => new Date(e.eventDate) < now),
    [events]
  );

  const displayedEvents = useMemo(() => {
    let base = tab === 'upcoming' ? upcomingEvents : pastEvents;
    if (search.trim()) {
      const q = search.toLowerCase();
      base = base.filter(
        (e) =>
          e.eventName?.toLowerCase().includes(q) ||
          e.eventLocation?.toLowerCase().includes(q)
      );
    }
    return [...base].sort((a, b) => {
      if (sortBy === 'date-asc')
        return new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
      if (sortBy === 'date-desc')
        return new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime();
      if (sortBy === 'name-asc')
        return (a.eventName || '').localeCompare(b.eventName || '');
      return 0;
    });
  }, [tab, upcomingEvents, pastEvents, search, sortBy]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={36} color={Colors.maroonPrimary} style={{ marginBottom: 12 }} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => { setLoading(true); fetchUserEvents(); }}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Hero header card (rounded rect) ── */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              {/* <Text style={styles.heroLabel}>REGISTERED</Text> */}
              <Text style={styles.heroTitle}>My Events</Text>
            </View>
            {/* Stat pills — also act as tab switchers */}
            <View style={styles.statRow}>
              {/* <TouchableOpacity
                style={[styles.statPill, tab === 'upcoming' && styles.statPillActive]}
                onPress={() => setTab('upcoming')}
                activeOpacity={0.8}
              >
                <Text style={[styles.statNumber, tab === 'upcoming' ? styles.statNumberActive : styles.statNumberDim]}>
                  {upcomingEvents.length}
                </Text>
                <Text style={[styles.statLabel, tab === 'upcoming' ? styles.statLabelActive : styles.statLabelDim]}>
                  Upcoming
                </Text>
              </TouchableOpacity> */}
              {/* <TouchableOpacity
                style={[styles.statPill, tab === 'past' && styles.statPillActive]}
                onPress={() => setTab('past')}
                activeOpacity={0.8}
              >
                <Text style={[styles.statNumber, tab === 'past' ? styles.statNumberActive : styles.statNumberDim]}>
                  {pastEvents.length}
                </Text>
                <Text style={[styles.statLabel, tab === 'past' ? styles.statLabelActive : styles.statLabelDim]}>
                  Past
                </Text>
              </TouchableOpacity> */}
            </View>
          </View>
        </View>

        {events.length > 0 && (
          <>
            {/* ── Search + sort row ── */}
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={16} color={Colors.maroonMid} style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search name or location…"
                  placeholderTextColor={Colors.gray600}
                  value={search}
                  onChangeText={setSearch}
                  returnKeyType="search"
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle" size={16} color={Colors.gray600} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={[styles.sortBtn, showSortMenu && styles.sortBtnActive]}
                onPress={() => setShowSortMenu((v) => !v)}
                activeOpacity={0.75}
              >
                <Ionicons name="funnel-outline" size={16} color={showSortMenu ? Colors.white : Colors.maroonPrimary} />
              </TouchableOpacity>
            </View>

            {/* ── Sort dropdown ── */}
            {showSortMenu && (
              <View style={styles.sortMenu}>
                {(Object.entries(SORT_LABELS) as [SortBy, string][]).map(([key, label], i, arr) => (
                  <TouchableOpacity
                    key={key}
                    style={[
                      styles.sortMenuItem,
                      sortBy === key && styles.sortMenuItemActive,
                      i < arr.length - 1 && styles.sortMenuItemBorder,
                    ]}
                    onPress={() => { setSortBy(key); setShowSortMenu(false); }}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.sortMenuItemText, sortBy === key && styles.sortMenuItemTextActive]}>
                      {label}
                    </Text>
                    {sortBy === key && (
                      <Ionicons name="checkmark" size={14} color={Colors.maroonPrimary} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* ── Tab toggle ── */}
            <View style={styles.tabRow}>
              {(['upcoming', 'past'] as Tab[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                  onPress={() => setTab(t)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={t === 'upcoming' ? 'time-outline' : 'calendar-outline'}
                    size={13}
                    color={tab === t ? Colors.white : Colors.gray600}
                  />
                  <Text style={[styles.tabBtnText, tab === t && styles.tabBtnTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                  <View style={[styles.tabCount, tab === t && styles.tabCountActive]}>
                    <Text style={[styles.tabCountText, tab === t && styles.tabCountTextActive]}>
                      {t === 'upcoming' ? upcomingEvents.length : pastEvents.length}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* ── Empty / no-results state ── */}
        {events.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="calendar-outline" size={32} color={Colors.maroonPrimary} />
            </View>
            <Text style={styles.emptyTitle}>No events yet</Text>
            <Text style={styles.emptySubtitle}>
              Browse upcoming events and register to see them here.
            </Text>
            <TouchableOpacity
              style={styles.emptyBrowseBtn}
              onPress={() => navigation.getParent()?.navigate('Events')}
            >
              <Text style={styles.emptyBrowseBtnText}>Find Events</Text>
            </TouchableOpacity>
          </View>
        ) : displayedEvents.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>
              {search
                ? `No results for "${search}"`
                : tab === 'upcoming'
                ? 'No upcoming events'
                : 'No past events'}
            </Text>
            {search && (
              <TouchableOpacity onPress={() => setSearch('')} style={{ marginTop: 8 }}>
                <Text style={{ color: Colors.maroonPrimary, fontWeight: '600', fontSize: 13 }}>
                  Clear search
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          /* ── Event list ── */
          <View style={styles.list}>
            {displayedEvents.map((event) => {
              const isUpcoming = new Date(event.eventDate) >= now;
              const day = formatDateEST(event.eventDate, { day: '2-digit' });
              const month = formatDateEST(event.eventDate, { month: 'short' }).toUpperCase();
              const year = formatDateEST(event.eventDate, { year: 'numeric' });
              const time = formatTimeEST(event.eventDate);

              return (
                <View
                  key={event.eventId}
                  style={[styles.eventCard, !isUpcoming && styles.eventCardPast]}
                >
                  {/* Card top: date badge + info */}
                  <View style={styles.cardTop}>
                    <View style={[styles.dateBadge, !isUpcoming && styles.dateBadgePast]}>
                      <Text style={[styles.dateBadgeDay, !isUpcoming && styles.dateBadgeDayPast]}>{day}</Text>
                      <Text style={[styles.dateBadgeMonth, !isUpcoming && styles.dateBadgeMonthPast]}>{month}</Text>
                      <Text style={[styles.dateBadgeMonth, !isUpcoming && styles.dateBadgeMonthPast]}>{year}</Text>
                    </View>

                    <View style={styles.eventInfo}>
                      <View style={styles.eventNameRow}>
                        <Text
                          style={[styles.eventName, !isUpcoming && styles.eventNamePast]}
                          numberOfLines={2}
                        >
                          {event.eventName}
                        </Text>
                        <View style={[styles.statusBadge, !isUpcoming && styles.statusBadgePast]}>
                          <Text style={[styles.statusBadgeText, !isUpcoming && styles.statusBadgeTextPast]}>
                            {isUpcoming ? 'Upcoming' : 'Past'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.metaRow}>
                        <Ionicons name="time-outline" size={11} color={Colors.pink800} />
                        <Text style={styles.metaText}>{time}</Text>
                      </View>
                      <View style={styles.metaRow}>
                        <Ionicons name="location-outline" size={11} color={Colors.pink800} />
                        <Text style={styles.metaText} numberOfLines={1}>
                          {event.eventLocation || 'Virtual Event'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Divider */}
                  <View style={styles.cardDivider} />

                  {/* Card footer: single QR + Details */}
                  <View style={styles.cardFooter}>
                    {event.qr ? (
                      <TouchableOpacity
                        style={styles.qrBtn}
                        onPress={() => { setQrValue(event.qr); setQrModalOpen(true); }}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="qr-code-outline" size={14} color={Colors.maroonPrimary} />
                        <Text style={styles.qrBtnText}>Show QR</Text>
                      </TouchableOpacity>
                    ) : (
                      <View />
                    )}
                    <TouchableOpacity
                      style={styles.detailsBtn}
                      onPress={() =>
                        navigation.navigate('EventDetails', { eventId: String(event.eventId) })
                      }
                      activeOpacity={0.75}
                    >
                      <Text style={styles.detailsBtnText}>Details</Text>
                      <Ionicons name="chevron-forward" size={13} color={Colors.white} />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <QRModal
        visible={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        qrValue={qrValue}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  center: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: Colors.lightPinkBg, padding: 24,
  },

  // Error
  errorCard: {
    backgroundColor: Colors.white, borderRadius: 20, padding: 28,
    alignItems: 'center', borderWidth: 1, borderColor: Colors.borderPink, width: '100%',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  errorText: { color: Colors.maroonPrimary, fontSize: 14, textAlign: 'center', marginBottom: 18, lineHeight: 20 },
  retryBtn: { backgroundColor: Colors.maroonPrimary, borderRadius: 12, paddingHorizontal: 28, paddingVertical: 11 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  content: { padding: 16, paddingTop: 20, paddingBottom: 32 },

  // ── Hero header ──
  heroCard: {
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: Colors.maroonPrimary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: {
    fontSize: 10, fontWeight: '700',
    color: 'rgba(255,255,255,0.6)',
    letterSpacing: 1.4, marginBottom: 2,
  },
  heroTitle: { fontSize: 28, fontWeight: '800', color: '#fff' },
  statRow: { flexDirection: 'row', gap: 8 },
  statPill: {
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8,
    alignItems: 'center', minWidth: 66,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  statPillActive: { backgroundColor: Colors.white },
  statNumber: { fontSize: 20, fontWeight: '800', lineHeight: 24 },
  statNumberActive: { color: Colors.maroonPrimary },
  statNumberDim: { color: 'rgba(255,255,255,0.5)' },
  statLabel: { fontSize: 10, fontWeight: '600', marginTop: 1 },
  statLabelActive: { color: Colors.maroonMid },
  statLabelDim: { color: 'rgba(255,255,255,0.4)' },

  // ── Search ──
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    paddingHorizontal: 12, height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 13, color: Colors.textDark, paddingVertical: 0 },
  sortBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    alignItems: 'center', justifyContent: 'center',
  },
  sortBtnActive: {
    backgroundColor: Colors.maroonPrimary,
    borderColor: Colors.maroonPrimary,
  },

  // ── Sort menu ──
  sortMenu: {
    backgroundColor: Colors.white, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    marginBottom: 10, overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
      android: { elevation: 3 },
    }),
  },
  sortMenuItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 13,
  },
  sortMenuItemBorder: { borderBottomWidth: 1, borderBottomColor: Colors.borderPink },
  sortMenuItemActive: { backgroundColor: Colors.lightPinkBg },
  sortMenuItemText: { fontSize: 13, color: Colors.gray600, fontWeight: '500' },
  sortMenuItemTextActive: { color: Colors.maroonPrimary, fontWeight: '700' },

  // ── Tabs ──
  tabRow: {
    flexDirection: 'row', gap: 6,
    backgroundColor: Colors.white,
    borderRadius: 14, borderWidth: 1, borderColor: Colors.borderPinkMid,
    padding: 4, marginBottom: 14,
  },
  tabBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5,
    paddingVertical: 9, borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: Colors.maroonPrimary },
  tabBtnText: { fontSize: 13, fontWeight: '600', color: Colors.gray600 },
  tabBtnTextActive: { color: Colors.white },
  tabCount: {
    backgroundColor: Colors.lightPinkBg, borderRadius: 999,
    paddingHorizontal: 6, paddingVertical: 1,
  },
  tabCountActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  tabCountText: { fontSize: 10, fontWeight: '700', color: Colors.maroonPrimary },
  tabCountTextActive: { color: Colors.white },

  // ── Empty ──
  emptyState: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 24 },
  emptyIconCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPink,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.maroonPrimary, marginBottom: 6, textAlign: 'center' },
  emptySubtitle: { fontSize: 13, color: Colors.lightPurple, textAlign: 'center', lineHeight: 19, marginBottom: 24 },
  emptyBrowseBtn: { backgroundColor: Colors.maroonPrimary, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 12 },
  emptyBrowseBtnText: { color: Colors.white, fontWeight: '700', fontSize: 14 },

  // ── List ──
  list: { gap: 10 },

  // ── Event card ──
  eventCard: {
    backgroundColor: Colors.white,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    borderRadius: 18, overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  eventCardPast: { opacity: 0.72 },

  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14 },

  dateBadge: {
    width: 50, borderRadius: 12, paddingVertical: 8,
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1, borderColor: Colors.borderPink,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  dateBadgePast: { backgroundColor: '#f5f5f5', borderColor: '#e5e5e5' },
  dateBadgeDay: { fontSize: 18, fontWeight: '800', color: Colors.maroonPrimary, lineHeight: 22 },
  dateBadgeDayPast: { color: '#9ca3af' },
  dateBadgeMonth: { fontSize: 9, fontWeight: '700', color: Colors.maroonMid, letterSpacing: 0.5 },
  dateBadgeMonthPast: { color: '#9ca3af' },

  eventInfo: { flex: 1 },
  eventNameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 6, flexWrap: 'wrap' },
  eventName: { fontSize: 14, fontWeight: '700', color: Colors.textDark, flex: 1, lineHeight: 19 },
  eventNamePast: { color: '#6b7280' },

  statusBadge: {
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1, borderColor: 'rgba(122,0,60,0.15)',
    borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2,
  },
  statusBadgePast: { backgroundColor: '#f5f5f5', borderColor: '#e5e5e5' },
  statusBadgeText: { fontSize: 9, fontWeight: '700', color: Colors.maroonPrimary },
  statusBadgeTextPast: { color: '#9ca3af' },

  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 2 },
  metaText: { fontSize: 11, color: Colors.pink800, flex: 1 },

  cardDivider: { height: 1, backgroundColor: Colors.borderPink, marginHorizontal: 14 },

  cardFooter: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 10,
  },
  qrBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 999, borderWidth: 1, borderColor: Colors.borderPinkMid,
    backgroundColor: Colors.lightPinkBg,
  },
  qrBtnText: { fontSize: 12, fontWeight: '600', color: Colors.maroonPrimary },
  detailsBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7,
    marginLeft: 'auto',
  },
  detailsBtnText: { color: Colors.white, fontSize: 12, fontWeight: '600' },
});