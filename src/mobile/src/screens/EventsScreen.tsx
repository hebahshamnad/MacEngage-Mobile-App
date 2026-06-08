import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatDateEST, formatTimeEST } from "../lib/dateUtils";
import { useNavigation } from "@react-navigation/native";
import { apiFetch } from "../constants/api";
import { useAuth } from "../contexts/AuthContext";
import QRModal from "../components/QRModal";
import { Colors } from '../constants/theme';


// ─── Types ────────────────────────────────────────────────────────────────────

type ModeFilter = "all" | "virtual" | "inperson";

interface EventItem {
  id: number;
  name: string;
  date: string;
  location: string;
  details?: string;
}

// ─── Confirm Dialog ───────────────────────────────────────────────────────────

function ConfirmDialog({
  visible,
  event,
  onConfirm,
  onCancel,
  isLoading,
}: {
  visible: boolean;
  event: EventItem | null;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading: boolean;
}) {
  if (!event) return null;
  const formattedDate = event.date
    ? formatDateEST(event.date, { weekday: "long", month: "long", day: "numeric" })
    : null;
  const formattedTime = event.date
    ? formatTimeEST(event.date)
    : null;
  const isVirtual =
    event.location?.toLowerCase().includes("virtual") ||
    event.location?.toLowerCase().includes("online");

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        style={dlg.overlay}
        onPress={!isLoading ? onCancel : undefined}
      >
        <Pressable style={dlg.sheet} onPress={() => {}}>
          <View style={dlg.handle} />
          <View style={dlg.header}>
            <View style={{ flex: 1 }}>
              <Text style={dlg.eyebrow}>CONFIRM REGISTRATION</Text>
              <Text style={dlg.title} numberOfLines={2}>
                {event.name}
              </Text>
            </View>
            <TouchableOpacity
              style={dlg.closeBtn}
              onPress={onCancel}
              disabled={isLoading}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={16} color="#6b7280" />
            </TouchableOpacity>
          </View>

          {(formattedDate || event.location) && (
            <View style={dlg.pillRow}>
              {formattedDate && (
                <View style={dlg.pill}>
                  <Ionicons name="calendar-outline" size={12} color="#953363" />
                  <Text style={dlg.pillText}>
                    {formattedDate}
                    {formattedTime ? ` · ${formattedTime}` : ""}
                  </Text>
                </View>
              )}
              {event.location && (
                <View style={dlg.pill}>
                  <Ionicons name="location-outline" size={12} color="#953363" />
                  <Text style={dlg.pillText}>
                    {isVirtual ? "Virtual Event" : event.location}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={dlg.body}>
            <Text style={dlg.bodyText}>
              Are you sure you want to register? Once confirmed, your spot will
              be reserved.
            </Text>
            <View style={dlg.btnRow}>
              <TouchableOpacity
                style={dlg.cancelBtn}
                onPress={onCancel}
                disabled={isLoading}
              >
                <Text style={dlg.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[dlg.confirmBtn, isLoading && { opacity: 0.6 }]}
                onPress={onConfirm}
                disabled={isLoading}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={dlg.confirmBtnText}>Yes, Register Me</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const dlg = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 20,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#e5d0da",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 4,
  },
  header: {
    backgroundColor: "#F9E9F0",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: "#953363",
    marginBottom: 5,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#7A003C",
    lineHeight: 28,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  pillRow: {
    backgroundColor: "#F9E9F0",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillText: { fontSize: 11, fontWeight: "600", color: "#4b5563" },
  body: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 36,
    gap: 20,
  },
  bodyText: {
    fontSize: 14,
    color: "#6b7280",
    lineHeight: 22,
    textAlign: "center",
  },
  btnRow: { flexDirection: "row", gap: 12 },
  cancelBtn: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#fdf2f8",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "600", color: "#4b5563" },
  confirmBtn: {
    flex: 1,
    height: 52,
    borderRadius: 16,
    backgroundColor: "#7A003C",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    shadowColor: "#7A003C",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function EventsScreen() {
  const navigation = useNavigation<any>();
  const { forceLogout } = useAuth();

  const [allEvents, setAllEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [registeredEventIds, setRegisteredEventIds] = useState<number[]>([]);

  const limit = 6;
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [nameFilter, setNameFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrValue, setQrValue] = useState("");
  const [confirmDialog, setConfirmDialog] = useState<{
    visible: boolean;
    eventId: number | null;
    event: EventItem | null;
  }>({ visible: false, eventId: null, event: null });
  const [isRegistering, setIsRegistering] = useState(false);

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filteredEvents = allEvents.filter((event) => {
    const q = searchQuery.toLowerCase();
    if (q && !event.name?.toLowerCase().includes(q) && !event.location?.toLowerCase().includes(q))
      return false;
    if (nameFilter && !event.name?.toLowerCase().includes(nameFilter.toLowerCase()))
      return false;
    if (locationFilter && !event.location?.toLowerCase().includes(locationFilter.toLowerCase()))
      return false;
    if (dateFilter) {
      const eventDay = new Date(event.date).toISOString().slice(0, 10);
      if (eventDay !== dateFilter) return false;
    }
    if (modeFilter !== "all") {
      const isVirtual =
        event.location?.toLowerCase().includes("virtual") ||
        event.location?.toLowerCase().includes("online");
      if (modeFilter === "virtual" && !isVirtual) return false;
      if (modeFilter === "inperson" && isVirtual) return false;
    }
    return true;
  });

  const totalEvents = filteredEvents.length;
  const events = filteredEvents.slice(0, page * limit);
  const hasMoreEvents = page * limit < totalEvents;

  const activeFilterCount = [
    nameFilter,
    locationFilter,
    dateFilter,
    modeFilter !== "all" ? modeFilter : "",
  ].filter(Boolean).length;

  const hasActiveFilters =
    !!searchQuery || !!nameFilter || !!locationFilter || !!dateFilter || modeFilter !== "all";

  useEffect(() => {
    setPage(1);
  }, [searchQuery, nameFilter, locationFilter, dateFilter, modeFilter]);

  // ── Load registrations ────────────────────────────────────────────────────

  const loadRegistrations = useCallback(async () => {
    try {
      const res = await apiFetch("/api/users/me/registrations");
      if (!res.ok) return;
      const data = await res.json();
      setRegisteredEventIds(data.events.map((e: any) => e.eventId));
    } catch {}
  }, []);

  // ── Load events ───────────────────────────────────────────────────────────

  const loadEvents = useCallback(async () => {
    setError(null);
    setLoading(true);
    setPage(1);
    try {
      const res = await apiFetch("/api/events/new");
      if (res.status === 401) { await forceLogout(); return; }
      if (!res.ok) throw new Error(`Events request failed: ${res.status}`);
      const data = await res.json();
      setAllEvents(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load events. Please tap Retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Initial load ──────────────────────────────────────────────────────────

  useEffect(() => {
    loadEvents();
    loadRegistrations();
  }, [loadEvents, loadRegistrations]);

  // ── Refresh on focus (returning from EventRegistration) ───────────────────

  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      loadEvents();
      loadRegistrations();
    });
    return unsubscribe;
  }, [navigation, loadEvents, loadRegistrations]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const clearFilters = () => {
    setSearchQuery("");
    setNameFilter("");
    setLocationFilter("");
    setDateFilter("");
    setModeFilter("all");
  };

  const handleRegisterClick = (event: EventItem) => {
    setConfirmDialog({ visible: true, eventId: event.id, event });
  };

  const handleConfirmRegister = async () => {
    if (!confirmDialog.eventId) return;
    setIsRegistering(true);
    try {
      const res = await apiFetch(`/api/events/${confirmDialog.eventId}/register`, { method: "POST" });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg = errBody?.error || errBody?.message || `Server error ${res.status}`;
        Alert.alert("Registration Failed", msg);
        return;
      }
      const data = await res.json();
      setRegisteredEventIds((prev) => [...prev, confirmDialog.eventId!]);
      setQrValue(data.qr ?? "");
      setConfirmDialog({ visible: false, eventId: null, event: null });
      setQrModalOpen(true);
    } catch {
      Alert.alert("Error", "Network error — please check your connection and try again.");
    } finally {
      setIsRegistering(false);
    }
  };

  const handleCancelRegister = () => {
    if (isRegistering) return;
    setConfirmDialog({ visible: false, eventId: null, event: null });
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={s.container}>
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Hero card ── */}
        <View style={s.heroCard}>
          <Text style={s.heroTitle}>Events</Text>
        </View>

        {/* ── Search + filter row ── */}
        <View style={s.searchRow}>
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={16} color="#953363" style={s.searchIcon} />
            <TextInput
              style={s.searchInput}
              placeholder="Search events…"
              placeholderTextColor={Colors.gray600}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={16} color="#9ca3af" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filters toggle */}
          <TouchableOpacity
            style={[s.filterToggle, (filtersOpen || activeFilterCount > 0) && s.filterToggleActive]}
            onPress={() => setFiltersOpen(!filtersOpen)}
          >
            <Ionicons
              name="options-outline"
              size={16}
              color={filtersOpen || activeFilterCount > 0 ? "#fff" : "#7A003C"}
            />
            {activeFilterCount > 0 && (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Active filter pills */}
        {hasActiveFilters && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.pillsRow}
          >
            {nameFilter ? <FilterPill label={`Name: ${nameFilter}`} onRemove={() => setNameFilter("")} /> : null}
            {locationFilter ? <FilterPill label={`Location: ${locationFilter}`} onRemove={() => setLocationFilter("")} /> : null}
            {dateFilter ? <FilterPill label={`Date: ${dateFilter}`} onRemove={() => setDateFilter("")} /> : null}
            {modeFilter !== "all" ? (
              <FilterPill label={modeFilter === "virtual" ? "Virtual" : "In-Person"} onRemove={() => setModeFilter("all")} />
            ) : null}
            {searchQuery ? <FilterPill label={`"${searchQuery}"`} onRemove={() => setSearchQuery("")} /> : null}
            <TouchableOpacity onPress={clearFilters} style={s.clearPill}>
              <Ionicons name="close" size={11} color="#7A003C" />
              <Text style={s.clearPillText}>Clear all</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* ── Filter panel ── */}
        {filtersOpen && (
          <View style={s.filterPanel}>
            <FilterInput label="EVENT NAME" value={nameFilter} onChangeText={setNameFilter} placeholder="e.g. Tech Summit" />
            <FilterInput label="LOCATION" value={locationFilter} onChangeText={setLocationFilter} placeholder="e.g. Thode Library" />
            <FilterInput label="DATE" value={dateFilter} onChangeText={setDateFilter} placeholder="YYYY-MM-DD" />
            <View style={s.filterGroup}>
              <Text style={s.filterGroupLabel}>FORMAT</Text>
              <View style={s.modeRow}>
                {(["all", "inperson", "virtual"] as ModeFilter[]).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[s.modeChip, modeFilter === m && s.modeChipActive]}
                    onPress={() => setModeFilter(m)}
                  >
                    <Text style={[s.modeChipText, modeFilter === m && s.modeChipTextActive]}>
                      {m === "all" ? "All" : m === "inperson" ? "In-Person" : "Virtual"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* ── Content ── */}
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color="#7A003C" />
          </View>
        ) : error ? (
          <View style={s.center}>
            <View style={s.errorCard}>
              <Ionicons name="alert-circle-outline" size={36} color="#7A003C" style={{ marginBottom: 12 }} />
              <Text style={s.errorText}>{error}</Text>
              <TouchableOpacity style={s.retryBtn} onPress={loadEvents}>
                <Text style={s.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : events.length === 0 ? (
          <View style={s.center}>
            <View style={s.emptyIconCircle}>
              <Ionicons name="search-outline" size={32} color="#7A003C" />
            </View>
            <Text style={s.emptyTitle}>No events found</Text>
            <Text style={s.emptySubtitle}>Try adjusting your search or filters</Text>
          </View>
        ) : (
          <>
            <View style={s.list}>
              {events.map((event) => {
                const isRegistered = registeredEventIds.includes(event.id);
                const dayNum = formatDateEST(event.date, { day: "2-digit" });
                const month = formatDateEST(event.date, { month: "short" }).toUpperCase();
                const year = formatDateEST(event.date, { year: "numeric" });
                const time = formatTimeEST(event.date);
                const isVirtual =
                  event.location?.toLowerCase().includes("virtual") ||
                  event.location?.toLowerCase().includes("online");

                return (
                  <View key={event.id} style={s.eventCard}>
                    <View style={s.cardTop}>
                      {/* Date block */}
                      <View style={s.dateBadge}>
                        <Text style={s.dateBadgeDay}>{dayNum}</Text>
                        <Text style={s.dateBadgeMonth}>{month}</Text>
                        <Text style={s.dateBadgeMonth}>{year}</Text>
                      </View>

                      {/* Info */}
                      <View style={s.eventInfo}>
                        <View style={s.eventNameRow}>
                          <Text style={s.eventName} numberOfLines={2}>{event.name}</Text>
                          {isVirtual && (
                            <View style={s.virtualBadge}>
                              <Text style={s.virtualBadgeText}>Virtual</Text>
                            </View>
                          )}
                          {!isVirtual && (
                            <View style={s.inPBadge}>
                              <Text style={s.inPBadgeText}>In Person</Text>
                            </View>
                          )}
                        </View>
                        
                        <View style={s.metaRow}>
                          <Ionicons name="time-outline" size={11} color="#c4607a" />
                          <Text style={s.metaText}>{time}</Text>
                        </View>
                        {event.location ? (
                          <View style={s.metaRow}>
                            <Ionicons name="location-outline" size={11} color="#c4607a" />
                            <Text style={s.metaText} numberOfLines={1}>
                              {isVirtual ? "Online" : event.location}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>

                    <View style={s.cardDivider} />

                    {/* Footer */}
                    <View style={s.cardFooter}>
                      {isRegistered ? (
                        <View style={s.registeredBadge}>
                          <Ionicons name="checkmark-circle" size={13} color="#15803d" />
                          <Text style={s.registeredBadgeText}>Registered</Text>
                        </View>
                      ) : event.recommended ? (
                        <View style={s.recommendedBadge}>
                          <Text style={s.recommendedBadgeText}>Recommended</Text>
                        </View>
                      ) : (
                        <View />
                      )}
                      <TouchableOpacity
                        style={s.detailsBtn}
                        onPress={() =>
                          navigation.navigate("EventRegistration", {
                            eventId: event.id,
                            eventName: event.name,
                          })
                        }
                      >
                        <Text style={s.detailsBtnText}>Details</Text>
                        <Ionicons name="chevron-forward" size={13} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>

            {hasMoreEvents && (
              <TouchableOpacity style={s.loadMoreBtn} onPress={() => setPage((p) => p + 1)}>
                <Text style={s.loadMoreText}>Load More</Text>
                <Ionicons name="chevron-down" size={15} color="#7A003C" />
              </TouchableOpacity>
            )}

            {!hasMoreEvents && totalEvents > limit && (
              <Text style={s.pageInfo}>All {totalEvents} events loaded</Text>
            )}
          </>
        )}
      </ScrollView>

      <ConfirmDialog
        visible={confirmDialog.visible}
        event={confirmDialog.event}
        onConfirm={handleConfirmRegister}
        onCancel={handleCancelRegister}
        isLoading={isRegistering}
      />

      <QRModal
        visible={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        qrValue={qrValue}
        isNewRegistration
      />
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function FilterInput({
  label, value, onChangeText, placeholder,
}: {
  label: string; value: string; onChangeText: (v: string) => void; placeholder: string;
}) {
  return (
    <View style={s.filterGroup}>
      <Text style={s.filterGroupLabel}>{label}</Text>
      <TextInput
        style={s.filterInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#c084a8"
      />
    </View>
  );
}

function FilterPill({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <View style={s.activePill}>
      <Text style={s.activePillText}>{label}</Text>
      <TouchableOpacity onPress={onRemove} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
        <Ionicons name="close" size={11} color="rgba(255,255,255,0.8)" />
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9E9F0",
  },
  content: {
    padding: 16,
    paddingTop: 20,
    paddingBottom: 32,
    gap: 12,
  },

  // ── Hero card ─────────────────────────────────────────────────────────────
  heroCard: {
    backgroundColor: "#7A003C",
    borderRadius: 24,
    padding: 20,
    marginBottom: 0,
    ...Platform.select({
      ios: {
        shadowColor: "#7A003C",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#fff",
  },

  // ── Search row ────────────────────────────────────────────────────────────
  searchRow: {
    flexDirection: "row",
    gap: 8,
  },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.white, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    paddingHorizontal: 12, height: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 13, color: Colors.textDark, paddingVertical: 0 },

  // Filter toggle
  filterToggle: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1, borderColor: Colors.borderPinkMid,
    alignItems: 'center', justifyContent: 'center',
  },
  filterToggleActive: {
    backgroundColor: "#7A003C",
    borderColor: "#7A003C",
  },
  filterBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#7A003C",
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
    top: -4,
    right: -4,
  },
  filterBadgeText: { fontSize: 9, fontWeight: "800", color: "#fff" },

  // Active filter pills row
  pillsRow: {
    flexDirection: "row",
    gap: 6,
    paddingVertical: 2,
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#fdf2f8",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  activePillText: { fontSize: 11, fontWeight: "700", color: "#7A003C" },
  clearPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#fdf2f8",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clearPillText: { fontSize: 11, fontWeight: "700", color: "#7A003C" },

  // ── Filter panel ──────────────────────────────────────────────────────────
  filterPanel: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#fbcfe8",
    padding: 16,
    gap: 12,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8 },
      android: { elevation: 3 },
    }),
  },
  filterGroup: { gap: 6 },
  filterGroupLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    color: "#7A003C",
  },
  filterInput: {
    backgroundColor: "#fdf2f8",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#1f2937",
  },
  modeRow: { flexDirection: "row", gap: 6 },
  modeChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fbcfe8",
  },
  modeChipActive: { backgroundColor: "#7A003C", borderColor: "#7A003C" },
  modeChipText: { fontSize: 13, fontWeight: "600", color: "#4b5563" },
  modeChipTextActive: { color: "#fff" },

  // ── Content ───────────────────────────────────────────────────────────────
  center: {
    paddingTop: 60,
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 32,
  },

  // Error card
  errorCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    width: "100%",
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 10 },
      android: { elevation: 3 },
    }),
  },
  errorText: { color: "#7A003C", fontSize: 14, textAlign: "center", marginBottom: 18, lineHeight: 20 },
  retryBtn: {
    backgroundColor: "#7A003C",
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 11,
  },
  retryBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },

  // Empty state
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#7A003C", marginBottom: 6, textAlign: "center" },
  emptySubtitle: { fontSize: 13, color: "#9ca3af", textAlign: "center", lineHeight: 19 },

  countRow: { alignItems: "flex-end" },
  countText: { fontSize: 12, fontWeight: "600", color: "#953363" },
  list: { gap: 10 },

  // ── Event card ────────────────────────────────────────────────────────────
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
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
  },

  // Date badge
  dateBadge: {
    width: 50,
    borderRadius: 12,
    paddingVertical: 8,
    backgroundColor: "#F9E9F0",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  dateBadgeDay: { fontSize: 18, fontWeight: "800", color: "#7A003C", lineHeight: 22 },
  dateBadgeMonth: { fontSize: 9, fontWeight: "700", color: "#953363", letterSpacing: 0.5, marginTop: 2 },

  eventInfo: { flex: 1 },
  eventNameRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginBottom: 6,
    flexWrap: "wrap",
  },
  eventName: { fontSize: 14, fontWeight: "700", color: "#111827", flex: 1, lineHeight: 19 },

  virtualBadge: {
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  virtualBadgeText: { fontSize: 9, fontWeight: "700", color: "#7c3aed" },

inPBadge: {
  backgroundColor: "#fef2f2",
  borderWidth: 1,
  borderColor: "#fecaca",
  borderRadius: 999,
  paddingHorizontal: 7,
  paddingVertical: 2,
},
inPBadgeText: {
  fontSize: 9,
  fontWeight: "700",
  color: "#dc2626",
},
  recommendationRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 6,
  },
  recommendedBadge: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
     flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  recommendedBadgeText: {  fontSize: 12, fontWeight: "600", color: "#b45309" },
  recommendationTag: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  recommendationTagText: { fontSize: 9, fontWeight: "700", color: "#7A003C" },
  recommendationReason: { fontSize: 10, color: "#b45309", marginBottom: 2, lineHeight: 14 },

  metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 2 },
  metaText: { fontSize: 11, color: "#9ca3af", flex: 1 },

  cardDivider: { height: 1, backgroundColor: "#fbcfe8", marginHorizontal: 14 },

  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },

  registeredBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#bbf7d0",
    backgroundColor: "#f0fdf4",
  },
  registeredBadgeText: { fontSize: 12, fontWeight: "600", color: "#15803d" },

  detailsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#7A003C",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginLeft: "auto",
  },
  detailsBtnText: { color: "#fff", fontSize: 12, fontWeight: "600" },

  // Load more
  loadMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fbcfe8",
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignSelf: "center",
    marginTop: 4,
  },
  loadMoreText: { fontSize: 13, fontWeight: "700", color: "#7A003C" },
  pageInfo: { textAlign: "center", fontSize: 11, fontWeight: "500", color: "#9ca3af", marginTop: 4 },
});