/**
 * InboxScreen
 *
 * Dependencies:
 *   npx expo install react-native-render-html react-native-webview
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import RenderHtml, { defaultSystemFonts, MixedStyleRecord } from 'react-native-render-html';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { apiFetch } from '../constants/api';
import { formatDateEST, formatTimeEST } from '../lib/dateUtils';
import { Colors } from '../constants/theme';
import { useAuth } from '../contexts/AuthContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SWIPE_THRESHOLD = SCREEN_WIDTH * 0.35;

// ─── Types ────────────────────────────────────────────────────────────────────

type NotificationItem = {
  id: number;
  eventId?: number | null;
  eventName?: string | null;
  message: string;
  createdAt: string;
  read?: boolean;
};

type FilterState = 'all' | 'unread';
type SortState = 'newest' | 'oldest';

// ─── HTML sanitiser ───────────────────────────────────────────────────────────

const ALLOWED_INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 'a', 'span']);
const ALLOWED_BLOCK_TAGS  = new Set(['p', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'div', 'br']);

function sanitiseHtml(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, '')
    .replace(
      /(?:href|src|action|formaction)\s*=\s*["']?\s*(?:javascript|data|vbscript|blob)[^"'\s>]*/gi,
      'href="#"',
    )
    .replace(/<(script|style|iframe|object|embed|form|svg|math|template|noscript)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|math|template|noscript)[^>]*\/?>/gi, '')
    .replace(/<\/?([a-z][a-z0-9]*)\b[^>]*>/gi, (match, tag: string) => {
      const t = tag.toLowerCase();
      if (ALLOWED_INLINE_TAGS.has(t) || ALLOWED_BLOCK_TAGS.has(t)) return match;
      return '';
    });
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function isHtml(str: string) {
  return /<[a-z][\s\S]*>/i.test(str);
}

// ─── react-native-render-html tag styles ─────────────────────────────────────

const HTML_TAG_STYLES: MixedStyleRecord = {
  body:   { color: '#6b7280', fontSize: 15, lineHeight: 23 },
  p:      { marginTop: 0, marginBottom: 6, color: '#6b7280', fontSize: 15, lineHeight: 23 },
  h1:     { fontSize: 20, fontWeight: '700', color: '#7A003C', marginTop: 12, marginBottom: 4 },
  h2:     { fontSize: 17, fontWeight: '700', color: '#7A003C', marginTop: 10, marginBottom: 4 },
  h3:     { fontSize: 15, fontWeight: '700', color: '#7A003C', marginTop: 8,  marginBottom: 2 },
  strong: { fontWeight: '700' },
  b:      { fontWeight: '700' },
  em:     { fontStyle: 'italic' },
  i:      { fontStyle: 'italic' },
  u:      { textDecorationLine: 'underline' },
  a:      { color: '#7A003C', fontWeight: '600', textDecorationLine: 'none' },
  ul:     { marginTop: 0, marginBottom: 6, paddingLeft: 4 },
  ol:     { marginTop: 0, marginBottom: 6, paddingLeft: 4 },
  li:     { color: '#6b7280', fontSize: 15, lineHeight: 23, marginBottom: 2 },
};

function HtmlMessage({ raw }: { raw: string }) {
  const { width } = useWindowDimensions();
  return (
    <RenderHtml
      contentWidth={width - 32}
      source={{ html: sanitiseHtml(raw) }}
      tagsStyles={HTML_TAG_STYLES}
      systemFonts={defaultSystemFonts}
      baseStyle={{ margin: 0, padding: 0 }}
      renderersProps={{ a: { onPress: () => {} } }}
    />
  );
}

function PlainMessage({ text }: { text: string }) {
  return <Text style={s.detailMessage}>{text || 'No message content.'}</Text>;
}

// ─── Filter Bottom Sheet ──────────────────────────────────────────────────────

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  filter: FilterState;
  onFilterChange: (v: FilterState) => void;
  sortOrder: SortState;
  onSortChange: (v: SortState) => void;
  eventFilter: string;
  onEventFilterChange: (v: string) => void;
  eventOptions: string[];
  unreadCount: number;
  onMarkAllRead: () => void;
  markAllActioning: boolean;
};

function FilterSheet({
  visible, onClose,
  filter, onFilterChange,
  sortOrder, onSortChange,
  eventFilter, onEventFilterChange,
  eventOptions, unreadCount,
  onMarkAllRead, markAllActioning,
}: FilterSheetProps) {
  const slideAnim   = useRef(new Animated.Value(400)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim,    { toValue: 0, useNativeDriver: true, tension: 65, friction: 11 }),
        Animated.timing(backdropAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim,    { toValue: 400, duration: 220, useNativeDriver: true }),
        Animated.timing(backdropAnim, { toValue: 0,   duration: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  const sheetPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove:  (_, g) => { if (g.dy > 0) slideAnim.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 80 || g.vy > 0.5) {
          onClose();
        } else {
          Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 65, friction: 11 }).start();
        }
      },
    }),
  ).current;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[s.sheetBackdrop, { opacity: backdropAnim }]} pointerEvents={visible ? 'auto' : 'none'}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[s.sheetContainer, { transform: [{ translateY: slideAnim }] }]} {...sheetPan.panHandlers}>
        <View style={s.sheetHandle} />
        <Text style={s.sheetTitle}>Filter & Sort</Text>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 20, paddingBottom: 32 }}>

          {/* Status */}
          <View style={s.sheetGroup}>
            <Text style={s.sheetGroupLabel}>Status</Text>
            <View style={s.sheetSegment}>
              {(['all', 'unread'] as const).map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[s.sheetSegmentBtn, filter === key && s.sheetSegmentBtnActive]}
                  onPress={() => onFilterChange(key)}
                  activeOpacity={0.75}
                >
                  <Text style={[s.sheetSegmentText, filter === key && s.sheetSegmentTextActive]}>
                    {key === 'all' ? 'All' : `Unread (${unreadCount})`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Sort */}
          <View style={s.sheetGroup}>
            <Text style={s.sheetGroupLabel}>Sort</Text>
            <View style={s.sheetSegment}>
              {(['newest', 'oldest'] as const).map((key) => (
                <TouchableOpacity
                  key={key}
                  style={[s.sheetSegmentBtn, sortOrder === key && s.sheetSegmentBtnActive]}
                  onPress={() => onSortChange(key)}
                  activeOpacity={0.75}
                >
                  <Ionicons
                    name={key === 'newest' ? 'arrow-down-outline' : 'arrow-up-outline'}
                    size={13}
                    color={sortOrder === key ? '#fff' : '#6b7280'}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={[s.sheetSegmentText, sortOrder === key && s.sheetSegmentTextActive]}>
                    {key === 'newest' ? 'Newest first' : 'Oldest first'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Event filter */}
          {eventOptions.length > 0 && (
            <View style={s.sheetGroup}>
              <Text style={s.sheetGroupLabel}>Event</Text>
              <View style={s.sheetEventGrid}>
                <TouchableOpacity
                  style={[s.sheetEventChip, eventFilter === 'all' && s.sheetEventChipActive]}
                  onPress={() => onEventFilterChange('all')}
                  activeOpacity={0.75}
                >
                  <Text style={[s.sheetEventChipText, eventFilter === 'all' && s.sheetEventChipTextActive]}>
                    All events
                  </Text>
                </TouchableOpacity>
                {eventOptions.map((name) => (
                  <TouchableOpacity
                    key={name}
                    style={[s.sheetEventChip, eventFilter === name && s.sheetEventChipActive]}
                    onPress={() => onEventFilterChange(name)}
                    activeOpacity={0.75}
                  >
                    <Text style={[s.sheetEventChipText, eventFilter === name && s.sheetEventChipTextActive]} numberOfLines={1}>
                      {name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

        </ScrollView>

        <TouchableOpacity style={s.sheetDoneBtn} onPress={onClose} activeOpacity={0.8}>
          <Text style={s.sheetDoneBtnText}>Done</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function InboxScreen() {
  const { forceLogout } = useAuth();
  const [notifications, setNotifications]       = useState<NotificationItem[]>([]);
  const [loading, setLoading]                   = useState(true);
  const [error, setError]                       = useState<string | null>(null);
  const [actioning, setActioning]               = useState<number | 'all' | null>(null);
  const [filter, setFilter]                     = useState<FilterState>('all');
  const [sortOrder, setSortOrder]               = useState<SortState>('newest');
  const [eventFilter, setEventFilter]           = useState<string>('all');
  const [showFilterSheet, setShowFilterSheet]   = useState(false);
  const [openNotificationId, setOpenNotificationId] = useState<number | null>(null);

  // ── Swipe-back gesture ──
  const swipeX = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove:   (_, g) => { if (g.dx > 0) swipeX.setValue(g.dx); },
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE_THRESHOLD || g.vx > 0.6) {
          Animated.timing(swipeX, { toValue: SCREEN_WIDTH, duration: 220, useNativeDriver: true })
            .start(() => { swipeX.setValue(0); setOpenNotificationId(null); });
        } else {
          Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, tension: 80, friction: 10 }).start();
        }
      },
    }),
  ).current;

  const handleBack = useCallback(() => {
    Animated.timing(swipeX, { toValue: SCREEN_WIDTH, duration: 220, useNativeDriver: true })
      .start(() => { swipeX.setValue(0); setOpenNotificationId(null); });
  }, [swipeX]);

  const unreadCount    = notifications.filter((n) => !n.read).length;
  const hasActiveFilter = filter !== 'all' || sortOrder !== 'newest' || eventFilter !== 'all';

  const eventOptions = useMemo(
    () =>
      Array.from(
        new Set(
          notifications
            .map((n) => n.eventName?.trim())
            .filter((name): name is string => Boolean(name)),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [notifications],
  );

  const filtered = useMemo(() => {
    return notifications
      .filter((n) => (filter === 'unread' ? !n.read : true))
      .filter((n) => (eventFilter === 'all' ? true : (n.eventName?.trim() || 'Notification') === eventFilter))
      .sort((a, b) => {
        const at = new Date(a.createdAt).getTime();
        const bt = new Date(b.createdAt).getTime();
        return sortOrder === 'newest' ? bt - at : at - bt;
      });
  }, [notifications, filter, eventFilter, sortOrder]);

  const openNotification =
    openNotificationId != null ? notifications.find((n) => n.id === openNotificationId) ?? null : null;

  const fetchNotifications = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent ?? false;
    setError(null);
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch('/api/inbox');
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) throw new Error('Failed to load notifications');
      const data: NotificationItem[] = await res.json();
      setNotifications(data || []);
    } catch {
      if (!silent) setError('Could not load notifications. Please tap Retry.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [forceLogout]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      void fetchNotifications();
      const id = setInterval(() => { if (mounted) void fetchNotifications({ silent: true }); }, 5000);
      return () => { mounted = false; clearInterval(id); };
    }, [fetchNotifications]),
  );

  async function markAsRead(id: number) {
    setActioning(id);
    try {
      const res = await apiFetch(`/api/inbox/${id}/read`, { method: 'PATCH' });
      if (!res.ok) throw new Error();
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    } catch { /* silent */ } finally { setActioning(null); }
  }

  async function markAsUnread(id: number) {
    setActioning(id);
    try {
      const res = await apiFetch(`/api/inbox/${id}/unread`, { method: 'PATCH' });
      if (!res.ok) throw new Error();
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: false } : n)));
    } catch { /* silent */ } finally { setActioning(null); }
  }

  async function markAllAsRead() {
    if (unreadCount === 0) return;
    setActioning('all');
    try {
      const res = await apiFetch('/api/inbox/read-all', { method: 'PATCH' });
      if (!res.ok) throw new Error();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch { /* silent */ } finally { setActioning(null); }
  }

  function formatDate(dateStr: string) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return formatDateEST(dateStr, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return formatTimeEST(dateStr);
  }

  function formatListTimestamp(dateStr: string) {
    const now = new Date();
    const d   = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return now.toDateString() === d.toDateString()
      ? formatTime(dateStr)
      : formatDateEST(dateStr, { month: 'short', day: 'numeric' });
  }

  // ── Loading ──
  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color="#7A003C" />
      </View>
    );
  }

  // ── Error ──
  if (error) {
    return (
      <View style={s.center}>
        <View style={s.errorCard}>
          <Ionicons name="alert-circle-outline" size={36} color="#7A003C" style={{ marginBottom: 12 }} />
          <Text style={s.errorText}>{error}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={() => fetchNotifications()}>
            <Text style={s.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Detail view ──
  if (openNotification) {
    const msgIsHtml = isHtml(openNotification.message);

    const listPeekX = swipeX.interpolate({
      inputRange:  [0, SCREEN_WIDTH],
      outputRange: [-SCREEN_WIDTH * 0.28, 0],
      extrapolate: 'clamp',
    });

    return (
      <View style={{ flex: 1, backgroundColor: '#F9E9F0' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: listPeekX }] }]} pointerEvents="none">
          <View style={s.peekOverlay} />
        </Animated.View>

        <Animated.View style={[{ flex: 1 }, { transform: [{ translateX: swipeX }] }]} {...panResponder.panHandlers}>
          <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

            {/* Nav row */}
            <View style={s.detailNavRow}>
              <TouchableOpacity style={s.readToggleBtn} onPress={handleBack} activeOpacity={0.75}>
                <Ionicons name="chevron-back" size={13} color="#7A003C" />
                <Text style={s.readToggleBtnText}>Inbox</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.readToggleBtn}
                onPress={() =>
                  openNotification.read
                    ? void markAsUnread(openNotification.id)
                    : void markAsRead(openNotification.id)
                }
                disabled={actioning === openNotification.id}
                activeOpacity={0.75}
              >
                {actioning === openNotification.id ? (
                  <ActivityIndicator size="small" color="#7A003C" />
                ) : (
                  <>
                    <Ionicons
                      name={openNotification.read ? 'mail-outline' : 'mail-open-outline'}
                      size={13}
                      color="#7A003C"
                    />
                    <Text style={s.readToggleBtnText}>
                      {openNotification.read ? 'Mark unread' : 'Mark read'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Detail card */}
            <View style={s.detailCard}>
              <View style={s.detailCardHeader}>
                <Text style={s.detailSubject} numberOfLines={3}>
                  {openNotification.eventName?.trim() || 'Notification'}
                </Text>
                {!openNotification.read && (
                  <View style={s.unreadPill}>
                    <View style={s.unreadPillDot} />
                    <Text style={s.unreadPillText}>Unread</Text>
                  </View>
                )}
              </View>

              <View style={s.sectionDivider} />

              <View style={s.senderRow}>
                <View style={s.senderAvatar}>
                  <Ionicons name="notifications-outline" size={18} color="#7A003C" />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={s.senderName} numberOfLines={1}>MES</Text>
                  <Text style={s.senderMeta}>to you</Text>
                </View>
                <View style={s.senderDateTimeCol}>
                  <Text style={s.senderDate}>{formatDate(openNotification.createdAt)}</Text>
                  <Text style={s.senderTime}>{formatTime(openNotification.createdAt)}</Text>
                </View>
              </View>

              <View style={s.sectionDivider} />

              <View style={s.messageBody}>
                {msgIsHtml
                  ? <HtmlMessage raw={openNotification.message} />
                  : <PlainMessage text={openNotification.message} />
                }
              </View>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    );
  }

  // ── List view ──
  return (
    <>
      <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>

        <View style={s.heroCard}>
          <View style={s.heroTitleRow}>
            <Text style={s.heroTitle}>Inbox</Text>
            {unreadCount > 0 && (
              <View style={s.heroBadge}>
                <Text style={s.heroBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </View>
        </View>

        <View style={s.controlsRow}>
          <TouchableOpacity
            style={[s.markAllBtn, (unreadCount === 0 || actioning === 'all') && s.markAllBtnDisabled]}
            onPress={markAllAsRead}
            disabled={unreadCount === 0 || actioning === 'all'}
            activeOpacity={0.75}
          >
            {actioning === 'all' ? (
              <ActivityIndicator size="small" color="#7A003C" />
            ) : (
              <>
                <Ionicons name="checkmark-done-outline" size={14} color={unreadCount === 0 ? '#c4607a' : '#7A003C'} />
                <Text style={[s.markAllBtnText, unreadCount === 0 && s.markAllBtnTextDisabled]}>
                  Mark all read
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.filterToggle, hasActiveFilter && s.filterToggleActive]}
            onPress={() => setShowFilterSheet(true)}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="options-outline" size={16} color={hasActiveFilter ? '#fff' : '#7A003C'} />
            {hasActiveFilter && (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>
                  {[filter !== 'all', sortOrder !== 'newest', eventFilter !== 'all'].filter(Boolean).length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {filtered.length === 0 ? (
          <View style={s.emptyWrap}>
            <View style={s.emptyIconCircle}>
              <Ionicons name="notifications-outline" size={28} color="#7A003C" />
            </View>
            <Text style={s.emptyTitle}>No notifications</Text>
          </View>
        ) : (
          <View style={s.listCard}>
            {filtered.map((n, idx) => (
              <React.Fragment key={n.id}>
                <TouchableOpacity
                  style={s.notifRow}
                  onPress={async () => {
                    setOpenNotificationId(n.id);
                    if (!n.read) await markAsRead(n.id);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[s.notifIconWrap, !n.read && s.notifIconWrapUnread]}>
                    <Ionicons
                      name={n.read ? 'mail-outline' : 'mail-unread-outline'}
                      size={18}
                      color="#7A003C"
                    />
                  </View>

                  <View style={s.notifContent}>
                    <Text style={[s.notifTitle, !n.read && s.notifTitleUnread]} numberOfLines={1}>
                      {n.eventName?.trim() || 'Notification'}
                    </Text>
                    <Text style={s.notifPreview} numberOfLines={1}>
                      {stripTags(n.message) || 'No message content.'}
                    </Text>
                  </View>

                  <View style={s.notifMeta}>
                    <Text style={[s.notifTimestamp, !n.read && s.notifTimestampUnread]}>
                      {formatListTimestamp(n.createdAt)}
                    </Text>
                    {!n.read ? <View style={s.unreadDot} /> : <View style={s.unreadDotPlaceholder} />}
                  </View>
                </TouchableOpacity>

                {idx < filtered.length - 1 && <View style={s.rowDivider} />}
              </React.Fragment>
            ))}
          </View>
        )}

      </ScrollView>

      <FilterSheet
        visible={showFilterSheet}
        onClose={() => setShowFilterSheet(false)}
        filter={filter}
        onFilterChange={setFilter}
        sortOrder={sortOrder}
        onSortChange={setSortOrder}
        eventFilter={eventFilter}
        onEventFilterChange={setEventFilter}
        eventOptions={eventOptions}
        unreadCount={unreadCount}
        onMarkAllRead={markAllAsRead}
        markAllActioning={actioning === 'all'}
      />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9E9F0' },
  center: {
    flex: 1, justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#F9E9F0', padding: 24,
  },
  content: { padding: 16, paddingTop: 20, paddingBottom: 40, gap: 12 },

  // ── Error ──
  errorCard: {
    backgroundColor: Colors.white, borderRadius: 20, padding: 28,
    alignItems: 'center', borderWidth: 1, borderColor: Colors.borderPinkMid, width: '100%',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  errorText: { color: '#7A003C', fontSize: 14, textAlign: 'center', marginBottom: 18, lineHeight: 20 },
  retryBtn:     { backgroundColor: '#7A003C', borderRadius: 12, paddingHorizontal: 28, paddingVertical: 11 },
  retryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  // ── Hero card ──
  heroCard: {
    backgroundColor: '#7A003C', borderRadius: 24, padding: 20,
    ...Platform.select({
      ios:     { shadowColor: '#7A003C', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 12 },
      android: { elevation: 6 },
    }),
  },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroTitle:    { fontSize: 28, fontWeight: '800', color: '#fff' },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3,
  },
  heroBadgeText: { fontSize: 13, fontWeight: '800', color: '#fff' },

  // ── Controls row ──
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  markAllBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3 },
      android: { elevation: 1 },
    }),
  },
  markAllBtnDisabled:     { opacity: 0.5 },
  markAllBtnText:         { fontSize: 13, fontWeight: '700', color: '#7A003C' },
  markAllBtnTextDisabled: { color: '#c4607a' },

  // Filter toggle — matches EventsScreen exactly
  filterToggle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterToggleActive: {
    backgroundColor: '#7A003C',
    borderColor: '#7A003C',
  },
  filterBadge: {
    position: 'absolute', top: -4, right: -4,
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#7A003C',
    alignItems: 'center', justifyContent: 'center',
  },
  filterBadgeText: { fontSize: 9, fontWeight: '800', color: '#fff' },

  // ── Notification list card ──
  listCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 18,
    overflow: 'hidden',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },

  notifRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  notifIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F9E9F0', borderWidth: 1, borderColor: Colors.borderPinkMid,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  notifIconWrapUnread: { backgroundColor: '#fdf2f8', borderColor: Colors.borderPinkMid },
  notifContent:     { flex: 1, minWidth: 0, gap: 2 },
  notifTitle:       { fontSize: 14, fontWeight: '600', color: Colors.textDark, opacity: 0.65 },
  notifTitleUnread: { fontWeight: '700', opacity: 1 },
  notifPreview:     { fontSize: 12, color: '#9ca3af', lineHeight: 17 },
  notifMeta:        { alignItems: 'flex-end', gap: 5, flexShrink: 0 },
  notifTimestamp:       { fontSize: 11, fontWeight: '600', color: '#c4607a' },
  notifTimestampUnread: { color: '#7A003C' },
  unreadDot:            { width: 8, height: 8, borderRadius: 4, backgroundColor: '#7A003C' },
  unreadDotPlaceholder: { width: 8, height: 8 },
rowDivider: {
  height: 1,
  backgroundColor: Colors.borderPinkMid,
  width: '100%',
},
  // ── Empty state ──
  emptyWrap: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 48, paddingHorizontal: 24 },
  emptyIconCircle: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPinkMid,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#7A003C', textAlign: 'center' },

  // ── Detail view ──
  peekOverlay: { flex: 1, backgroundColor: '#F9E9F0', opacity: 0.6 },

  detailNavRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 8, marginBottom: 2,
  },

  readToggleBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPinkMid,
    borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3 },
      android: { elevation: 1 },
    }),
  },
  readToggleBtnText: { color: '#7A003C', fontSize: 12, fontWeight: '700' },

  detailCard: {
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPinkMid,
    borderRadius: 18, overflow: 'hidden',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },

  detailCardHeader: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between',
    gap: 10, padding: 16, paddingBottom: 14,
    backgroundColor: '#F9E9F0',
  },
  detailSubject: { flex: 1, fontSize: 22, fontWeight: '800', color: '#7A003C', lineHeight: 28 },

  unreadPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.borderPinkMid,
    borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, flexShrink: 0,
  },
  unreadPillDot:  { width: 6, height: 6, borderRadius: 3, backgroundColor: '#7A003C' },
  unreadPillText: { fontSize: 10, fontWeight: '700', color: '#7A003C' },

  sectionDivider: { height: 1, backgroundColor: Colors.borderPinkMid },

  senderRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
  },
  senderAvatar: {
    width: 36, height: 36, borderRadius: 12,
    backgroundColor: '#F9E9F0', borderWidth: 1, borderColor: Colors.borderPinkMid,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  senderName: { fontSize: 13, fontWeight: '700', color: '#7A003C' },
  senderMeta: { fontSize: 11, color: '#9ca3af', marginTop: 1 },
  senderDateTimeCol: { alignItems: 'flex-end', flexShrink: 0 },
  senderDate: { fontSize: 11, fontWeight: '600', color: '#9ca3af' },
  senderTime: { fontSize: 11, fontWeight: '500', color: '#c4607a', marginTop: 2 },

  messageBody:   { padding: 16 },
  detailMessage: { fontSize: 15, color: '#6b7280', lineHeight: 23 },

  // ── Filter bottom sheet ──
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheetContainer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.white,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingHorizontal: 24, paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 34 : 24,
    maxHeight: '85%',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.15, shadowRadius: 20 },
      android: { elevation: 20 },
    }),
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: '#e5d0da', alignSelf: 'center', marginBottom: 16,
  },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: '#7A003C', marginBottom: 20 },

  sheetGroup:      { gap: 8 },
  sheetGroupLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1, color: '#7A003C', textTransform: 'uppercase' },

  sheetSegment:    { flexDirection: 'row', gap: 8 },
  sheetSegmentBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    paddingVertical: 12, borderRadius: 12,
    backgroundColor: '#fdf2f8', borderWidth: 1, borderColor: Colors.borderPinkMid,
  },
  sheetSegmentBtnActive:  { backgroundColor: '#7A003C', borderColor: '#7A003C' },
  sheetSegmentText:       { fontSize: 14, fontWeight: '600', color: '#4b5563' },
  sheetSegmentTextActive: { color: '#fff' },

  sheetEventGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetEventChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    backgroundColor: '#fdf2f8', borderWidth: 1, borderColor: Colors.borderPinkMid,
  },
  sheetEventChipActive:     { backgroundColor: '#7A003C', borderColor: '#7A003C' },
  sheetEventChipText:       { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  sheetEventChipTextActive: { color: '#fff' },

  sheetDoneBtn: {
    backgroundColor: '#7A003C', borderRadius: 16,
    paddingVertical: 15, alignItems: 'center', marginTop: 8,
    ...Platform.select({
      ios:     { shadowColor: '#7A003C', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8 },
      android: { elevation: 6 },
    }),
  },
  sheetDoneBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});