import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetchAdmin } from '../constants/api';
import { Colors } from '../constants/theme';
import { ErrorBanner, MetricBar } from './AdminSharedComponents';
import type { EventLite } from './adminTypes';
import { formatDateOnly, isWithinWeekEST, getWeekRangeEST, formatTimeOnly } from './adminTypes';

type EventAttendee = {
  id: number;
  name: string | null;
  email: string | null;
  waiverSigned: boolean;
  checkedIn: boolean;
  checkedInAt: string | null;
};

type RawAttendee = {
  id?: number | string;
  name?: string | null;
  email?: string | null;
  waiverSigned?: boolean | null;
  checkedIn?: boolean | null;
  checkedInAt?: string | null;
};

type Props = {
  events: EventLite[];
  onSessionExpired?: () => Promise<void> | void;
  onRefresh?: () => Promise<void>;
};

function attendeeLabel(attendee: EventAttendee) {
  const trimmedName = attendee.name?.trim();
  return trimmedName || attendee.email || `Attendee #${attendee.id}`;
}

export default function EventManagerScreen({ events, onSessionExpired, onRefresh }: Props) {
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [loadingEventId, setLoadingEventId] = useState<number | null>(null);
  const [attendeesByEvent, setAttendeesByEvent] = useState<Record<number, EventAttendee[]>>({});
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [checkedInCollapsed, setCheckedInCollapsed] = useState<Record<number, boolean>>({});
  const [allAttendeesCollapsed, setAllAttendeesCollapsed] = useState<Record<number, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0); // 0 = this week, -1 = last week, 1 = next week

  // ── Silent refresh of attendee data for a given event ─────────────────────
  const refreshAttendees = useCallback(async (eventId: number) => {
    try {
      const res = await apiFetchAdmin(`/api/events/${eventId}/attendees`);
      if (res.status === 401) { await onSessionExpired?.(); return; }
      if (!res.ok) return;
      const payload = await res.json();
      const attendees: EventAttendee[] = Array.isArray(payload)
        ? (payload as RawAttendee[]).map((row, index) => {
            const parsedId = Number(row.id);
            return {
              id: Number.isFinite(parsedId) ? parsedId : index + 1,
              name: typeof row.name === 'string' ? row.name : null,
              email: typeof row.email === 'string' ? row.email : null,
              waiverSigned: Boolean(row.waiverSigned),
              checkedIn: Boolean(row.checkedIn),
              checkedInAt: typeof row.checkedInAt === 'string' ? row.checkedInAt : null,
            };
          })
        : [];
      setAttendeesByEvent((prev) => ({ ...prev, [eventId]: attendees }));
    } catch { /* silent */ }
  }, [onSessionExpired]);

  // ── Auto-poll: refresh events + attendees for expanded event every 15s ────
  const selectedEventIdRef = useRef(selectedEventId);
  selectedEventIdRef.current = selectedEventId;

  const loadedEventIdsRef = useRef(attendeesByEvent);
  loadedEventIdsRef.current = attendeesByEvent;

  useEffect(() => {
    const interval = setInterval(async () => {
      // Refresh the event list
      await onRefresh?.();
      // Refresh attendee data for every event that has been loaded
      const loaded = loadedEventIdsRef.current;
      const ids = Object.keys(loaded).map(Number);
      await Promise.all(ids.map((id) => refreshAttendees(id)));
    }, 15000);
    return () => clearInterval(interval);
  }, [onRefresh, refreshAttendees]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setAttendeesByEvent({});
    try {
      await onRefresh?.();
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh]);

  const weekEvents = useMemo(
    () =>
      events
        .filter((event) => isWithinWeekEST(event.date, weekOffset))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [events, weekOffset],
  );

  const dateRangeLabel = useMemo(() => {
    const { start, end } = getWeekRangeEST(weekOffset);
    const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    return `${start.toLocaleDateString(undefined, options)} - ${end.toLocaleDateString(undefined, options)}`;
  }, [weekOffset]);

  const totalRecentAttendees = useMemo(
    () => weekEvents.reduce((sum, event) => sum + event.attendeeCount, 0),
    [weekEvents],
  );

  const loadAttendees = async (eventId: number) => {
    setLoadingEventId(eventId);
    setDetailsError(null);

    try {
      const res = await apiFetchAdmin(`/api/events/${eventId}/attendees`);
      if (res.status === 401) {
        await onSessionExpired?.();
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const payload = await res.json();
      const attendees: EventAttendee[] = Array.isArray(payload)
        ? (payload as RawAttendee[]).map((row, index) => {
            const parsedId = Number(row.id);
            return {
              id: Number.isFinite(parsedId) ? parsedId : index + 1,
              name: typeof row.name === 'string' ? row.name : null,
              email: typeof row.email === 'string' ? row.email : null,
              waiverSigned: Boolean(row.waiverSigned),
              checkedIn: Boolean(row.checkedIn),
              checkedInAt: typeof row.checkedInAt === 'string' ? row.checkedInAt : null,
            };
          })
        : [];

      setAttendeesByEvent((prev) => ({ ...prev, [eventId]: attendees }));
    } catch (error) {
      console.error('Failed to load event attendees', error);
      setDetailsError('Could not load attendee details for this event.');
    } finally {
      setLoadingEventId((current) => (current === eventId ? null : current));
    }
  };

  const handleSelectEvent = async (event: EventLite) => {
    setSelectedEventId(event.id);
    setDetailsError(null);
    setModalVisible(true);

    if (!attendeesByEvent[event.id]) {
      await loadAttendees(event.id);
    }
  };

  const handleCloseModal = () => {
    setModalVisible(false);
  };

  const selectedEvent = weekEvents.find((e) => e.id === selectedEventId) ?? null;
  const modalAttendees = selectedEvent ? (attendeesByEvent[selectedEvent.id] ?? []) : [];
  const modalHasLoaded = selectedEvent ? attendeesByEvent[selectedEvent.id] !== undefined : false;
  const modalCheckedIn = modalAttendees.filter((a) => a.checkedIn);
  const modalWaiverSigned = modalAttendees.filter((a) => a.waiverSigned);
  const modalIsLoading = loadingEventId === selectedEventId;

  const modalAttendeeCount = modalHasLoaded ? modalAttendees.length : (selectedEvent?.attendeeCount ?? 0);
  const modalCheckInCount = modalHasLoaded ? modalCheckedIn.length : (selectedEvent?.checkInCount ?? 0);
  const modalWaiverCount = modalHasLoaded ? modalWaiverSigned.length : (selectedEvent?.waiverCount ?? 0);
  const modalWaiverRate = modalAttendeeCount > 0 ? Math.round((modalWaiverCount / modalAttendeeCount) * 100) : 0;
  const modalCheckInRate = modalAttendeeCount > 0 ? Math.round((modalCheckInCount / modalAttendeeCount) * 100) : 0;

  const isCheckedInOpen = selectedEvent ? !(checkedInCollapsed[selectedEvent.id] ?? false) : true;
  const isAllAttendeesOpen = selectedEvent ? !(allAttendeesCollapsed[selectedEvent.id] ?? false) : true;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={true}
      indicatorStyle="default"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={Colors.maroonPrimary}
          colors={[Colors.maroonPrimary]}
        />
      }
    >
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.headerIconBadge}>
            <Ionicons name="calendar-outline" size={21} color={Colors.white} />
          </View>
          <View style={styles.headerTextBlock}>
            <Text style={styles.headerEyebrow}>Admin</Text>
            <Text style={styles.headerTitle}>This Week</Text>
          </View>
        </View>
        <View style={styles.divider} />
        <View style={styles.headerDateRow}>
          <TouchableOpacity
            onPress={() => setWeekOffset(weekOffset - 1)}
            style={styles.weekNavButton}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.maroonPrimary} />
          </TouchableOpacity>
          <View style={styles.dateRangeContainer}>
            <Ionicons name="time-outline" size={14} color={Colors.maroonMid} />
            <Text style={styles.headerDateText}>{dateRangeLabel}</Text>
          </View>
          <TouchableOpacity
            onPress={() => setWeekOffset(weekOffset + 1)}
            style={styles.weekNavButton}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-forward" size={20} color={Colors.maroonPrimary} />
          </TouchableOpacity>
        </View>
        <View style={styles.headerStatsRow}>
          <View style={styles.headerStat}>
            <Text style={styles.headerStatValue}>{weekEvents.length}</Text>
            <Text style={styles.headerStatLabel}>event{weekEvents.length === 1 ? '' : 's'}</Text>
          </View>
          <View style={styles.headerStatDivider} />
          <View style={styles.headerStat}>
            <Text style={styles.headerStatValue}>{totalRecentAttendees}</Text>
            <Text style={styles.headerStatLabel}>attendee{totalRecentAttendees === 1 ? '' : 's'}</Text>
          </View>
        </View>
      </View>

      {weekEvents.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="information-circle-outline" size={18} color={Colors.maroonMid} />
          <Text style={styles.emptyTitle}>No events this week</Text>
          <Text style={styles.emptyBody}>
            Use the navigation arrows to view events from other weeks.
          </Text>
        </View>
      ) : (
        <View style={styles.eventsList}>
          {weekEvents.map((event) => {
            const eventAttendees = attendeesByEvent[event.id] ?? [];
            const hasLoadedAttendees = attendeesByEvent[event.id] !== undefined;
            const eventCheckedIn = eventAttendees.filter((attendee) => attendee.checkedIn);
            const eventWaiverSigned = eventAttendees.filter((attendee) => attendee.waiverSigned);

            const attendeeCount = hasLoadedAttendees ? eventAttendees.length : event.attendeeCount;
            const checkInCount = hasLoadedAttendees ? eventCheckedIn.length : event.checkInCount;
            const waiverCount = hasLoadedAttendees ? eventWaiverSigned.length : event.waiverCount;

            return (
              <TouchableOpacity
                key={`week-${event.id}`}
                style={styles.eventCard}
                activeOpacity={0.78}
                onPress={() => { void handleSelectEvent(event); }}
              >
                <View style={styles.eventPressable}>
                  <View style={styles.eventTopRow}>
                    <View style={styles.eventInfo}>
                      <Text style={styles.eventName}>{event.name}</Text>
                      <Text style={styles.eventMeta}>
                        {formatDateOnly(event.date)} at {formatTimeOnly(event.date)} | {event.location || 'TBA'}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={Colors.maroonMid} />
                  </View>

                  <View style={styles.countRow}>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {attendeeCount} attendee{attendeeCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {checkInCount} checked in
                      </Text>
                    </View>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {waiverCount} waiver{waiverCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* ── Event Detail Modal ────────────────────────────────────────────── */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={handleCloseModal}
      >
        <SafeAreaView style={styles.modalContainer}>
          {selectedEvent && (
            <>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <TouchableOpacity
                  style={styles.modalBackButton}
                  onPress={handleCloseModal}
                  activeOpacity={0.7}
                >
                  <Ionicons name="arrow-back" size={22} color={Colors.maroonPrimary} />
                  <Text style={styles.modalBackText}>Events</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalContent}
                showsVerticalScrollIndicator={true}
                indicatorStyle="default"
              >
                {/* Event Title Card */}
                <View style={styles.modalTitleCard}>
                  <Text style={styles.modalEventName}>{selectedEvent.name}</Text>
                  <View style={styles.modalEventMetaRow}>
                    <Ionicons name="calendar-outline" size={14} color={Colors.maroonMid} />
                    <Text style={styles.modalEventMetaText}>{formatDateOnly(selectedEvent.date)}</Text>
                  </View>
                  <View style={styles.modalEventMetaRow}>
                    <Ionicons name="location-outline" size={14} color={Colors.maroonMid} />
                    <Text style={styles.modalEventMetaText}>{selectedEvent.location || 'TBA'}</Text>
                  </View>

                  <View style={styles.modalChipRow}>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {modalAttendeeCount} attendee{modalAttendeeCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {modalCheckInCount} checked in
                      </Text>
                    </View>
                    <View style={styles.countChip}>
                      <Text style={styles.countChipText}>
                        {modalWaiverCount} waiver{modalWaiverCount === 1 ? '' : 's'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Progress Section */}
                <View style={styles.modalSection}>
                  {detailsError ? <ErrorBanner message={detailsError} /> : null}
                  <MetricBar
                    label="Waiver Completion"
                    percent={modalWaiverRate}
                    rightText={`${modalWaiverRate}% (${modalWaiverCount}/${modalAttendeeCount})`}
                  />
                  <MetricBar
                    label="Check-In Progress"
                    percent={modalCheckInRate}
                    rightText={`${modalCheckInRate}% (${modalCheckInCount}/${modalAttendeeCount})`}
                  />
                </View>

                {modalIsLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={Colors.maroonPrimary} />
                    <Text style={styles.loadingText}>Loading attendee details...</Text>
                  </View>
                ) : (
                  <>
                    {/* Checked In Section */}
                    <View style={styles.modalSection}>
                      <TouchableOpacity
                        style={styles.sectionHeader}
                        activeOpacity={0.7}
                        onPress={() => setCheckedInCollapsed((prev) => ({ ...prev, [selectedEvent.id]: !prev[selectedEvent.id] }))}
                      >
                        <Text style={styles.sectionLabel}>
                          Checked In ({modalCheckedIn.length})
                        </Text>
                        <Ionicons
                          name={isCheckedInOpen ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={Colors.maroonMid}
                        />
                      </TouchableOpacity>
                      {isCheckedInOpen && (
                        modalCheckedIn.length === 0 ? (
                          <Text style={styles.sectionEmpty}>No attendees checked in for this event.</Text>
                        ) : (
                          <View style={styles.attendeeList}>
                            {modalCheckedIn.map((attendee) => (
                              <View key={`checked-in-${selectedEvent.id}-${attendee.id}`} style={styles.attendeeRow}>
                                <Ionicons name="checkmark-circle" size={15} color={Colors.success} />
                                <Text style={styles.attendeeName} numberOfLines={1}>
                                  {attendeeLabel(attendee)}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )
                      )}
                    </View>

                    {/* All Attendees Section */}
                    <View style={styles.modalSection}>
                      <TouchableOpacity
                        style={styles.sectionHeader}
                        activeOpacity={0.7}
                        onPress={() => setAllAttendeesCollapsed((prev) => ({ ...prev, [selectedEvent.id]: !prev[selectedEvent.id] }))}
                      >
                        <Text style={styles.sectionLabel}>All Attendees ({modalAttendees.length})</Text>
                        <Ionicons
                          name={isAllAttendeesOpen ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={Colors.maroonMid}
                        />
                      </TouchableOpacity>
                      {isAllAttendeesOpen && (
                        modalAttendees.length === 0 ? (
                          <Text style={styles.sectionEmpty}>No attendee records found for this event.</Text>
                        ) : (
                          <View style={styles.attendeeTable}>
                            {modalAttendees.map((attendee) => (
                              <View key={`attendee-${selectedEvent.id}-${attendee.id}`} style={styles.attendeeTableRow}>
                                <View style={styles.attendeeIdentity}>
                                  <Text style={styles.attendeeName} numberOfLines={1}>
                                    {attendeeLabel(attendee)}
                                  </Text>
                                  {attendee.email ? (
                                    <Text style={styles.attendeeEmail} numberOfLines={1}>
                                      {attendee.email}
                                    </Text>
                                  ) : null}
                                </View>
                                <View style={styles.statusRow}>
                                  <StatusPill
                                    label="Waiver"
                                    positive={attendee.waiverSigned}
                                  />
                                  <StatusPill
                                    label="Checked In"
                                    positive={attendee.checkedIn}
                                  />
                                </View>
                              </View>
                            ))}
                          </View>
                        )
                      )}
                    </View>
                  </>
                )}
              </ScrollView>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </ScrollView>
  );
}

function StatusPill({ label, positive }: { label: string; positive: boolean }) {
  return (
    <View style={[styles.statusPill, positive ? styles.statusPillYes : styles.statusPillNo]}>
      <Ionicons
        name={positive ? 'checkmark' : 'close'}
        size={12}
        color={positive ? '#166534' : '#9f1239'}
      />
      <Text style={[styles.statusPillText, positive ? styles.statusTextYes : styles.statusTextNo]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  content: {
    // padding: 16,
    // paddingTop: 20,
    // paddingBottom: 40,
    gap: 12,
  },
  headerCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 20,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  headerIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: Colors.maroonPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTextBlock: {
    flex: 1,
  },
  headerEyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.maroonPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderPink,
    marginBottom: 12,
  },
  headerDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  weekNavButton: {
    padding: 4,
  },
  dateRangeContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
  },
  headerDateText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.maroonMid,
  },
  headerStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.lightPinkBg,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  headerStat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  headerStatValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.maroonPrimary,
  },
  headerStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: Colors.borderPinkMid,
  },
  emptyCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 16,
    gap: 6,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  emptyTitle: {
    color: Colors.maroonPrimary,
    fontWeight: '700',
    fontSize: 15,
  },
  emptyBody: {
    color: Colors.maroonMid,
    fontSize: 13,
    lineHeight: 19,
  },
  eventsList: {
    gap: 10,
  },
  eventCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    overflow: 'hidden',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6 },
      android: { elevation: 2 },
    }),
  },
  eventPressable: {
    padding: 14,
    gap: 10,
  },
  eventTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  eventInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  eventName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.maroonPrimary,
  },
  eventMeta: {
    fontSize: 12,
    color: Colors.maroonMid,
  },
  countRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    backgroundColor: Colors.lightPinkBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countChipText: {
    color: Colors.maroonPrimary,
    fontSize: 11,
    fontWeight: '700',
  },
  // ── Modal styles ──────────────────────────────────────────────────────
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderPink,
  },
  modalBackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalBackText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.maroonPrimary,
  },
  modalScroll: {
    flex: 1,
  },
  modalContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
  },
  modalTitleCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 18,
    gap: 8,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  modalEventName: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.maroonPrimary,
    marginBottom: 4,
  },
  modalEventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalEventMetaText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.maroonMid,
  },
  modalChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  modalSection: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 14,
    gap: 10,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
      android: { elevation: 2 },
    }),
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.maroonMid,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  sectionEmpty: {
    fontSize: 13,
    color: Colors.maroonMid,
    lineHeight: 18,
  },
  attendeeList: {
    gap: 6,
  },
  attendeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  attendeeName: {
    color: Colors.maroonPrimary,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
  attendeeTable: {
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 12,
    backgroundColor: Colors.white,
    overflow: 'hidden',
  },
  attendeeTableRow: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderPink,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
  },
  attendeeIdentity: {
    gap: 2,
  },
  attendeeEmail: {
    color: Colors.lightPurple,
    fontSize: 12,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusPillYes: {
    backgroundColor: '#ecfdf3',
    borderColor: '#bbf7d0',
  },
  statusPillNo: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextYes: {
    color: '#166534',
  },
  statusTextNo: {
    color: '#9f1239',
  },
});
