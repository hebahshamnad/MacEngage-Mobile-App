import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Platform,
  useWindowDimensions,
} from "react-native";
import RenderHtml from "react-native-render-html";
import { Ionicons } from "@expo/vector-icons";
import { formatDateEST, formatTimeEST } from "../lib/dateUtils";
import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { apiFetch } from "../constants/api";
import { Colors } from "../constants/theme";

// ─── Types ────────────────────────────────────────────────────────────────────

export type EventsStackParamList = {
  EventsList: undefined;
  EventRegistration: { eventId: number; eventName: string };
};

type RegistrationRouteProp = RouteProp<
  EventsStackParamList,
  "EventRegistration"
>;
type RegistrationNavProp = NativeStackNavigationProp<
  EventsStackParamList,
  "EventRegistration"
>;

interface EventItem {
  id: number;
  name: string;
  date: string;
  location: string;
  details?: string;
  maxAttendees?: number | null;
  attendeeCount?: number;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function EventRegistrationScreen() {
  const navigation = useNavigation<RegistrationNavProp>();
  const route = useRoute<RegistrationRouteProp>();
  const { eventId } = route.params;

  const { width } = useWindowDimensions();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [attendeeCount, setAttendeeCount] = useState<number>(0);
  const [showMore, setShowMore] = useState(false);

  const isHtml = (str: string) => /<[a-z][\s\S]*>/i.test(str);
  const stripHtml = (str: string) =>
    str
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  // ── Toast ─────────────────────────────────────────────────────────────────

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const toastAnim = useRef(new Animated.Value(-100)).current;

  const showToast = (message: string, type: "success" | "error") => {
    setToast({ message, type });
    Animated.sequence([
      Animated.spring(toastAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 10,
      }),
      Animated.delay(2500),
      Animated.timing(toastAnim, {
        toValue: -100,
        useNativeDriver: true,
        duration: 300,
      }),
    ]).start(() => setToast(null));
  };

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    async function loadEvent() {
      try {
        const res = await apiFetch(`/api/events/${eventId}`);
        if (!res.ok) throw new Error("Failed to load event");
        const eventData = await res.json();
        setEvent(eventData);
        if (eventData.attendeeCount !== undefined)
          setAttendeeCount(eventData.attendeeCount);
      } catch {
        showToast("Could not load event details.", "error");
        navigation.navigate("Main" as any, { screen: "Events" } as any);
      } finally {
        setLoading(false);
      }
    }

    async function checkRegistration() {
      try {
        const res = await apiFetch("/api/users/me/registrations");
        if (!res.ok) return;
        const data = await res.json();
        const ids = (data.events ?? []).map((e: any) => e.eventId);
        setIsRegistered(ids.includes(eventId));
      } catch {}
    }

    loadEvent();
    checkRegistration();
  }, [eventId]);

  // ── Register ──────────────────────────────────────────────────────────────

  const handleRegister = async () => {
    setIsRegistering(true);
    try {
      const res = await apiFetch(`/api/events/${eventId}/register`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err?.error || `Registration failed (${res.status})`, "error");
        return;
      }
      setIsRegistered(true);
      showToast(`Registered for ${event?.name}!`, "success");
      setTimeout(() => {
        navigation.navigate("Main" as any, { screen: "Events" } as any);
      }, 2200);
    } catch {
      showToast("Network error — please try again.", "error");
    } finally {
      setIsRegistering(false);
    }
  };

  if (loading) {
    return (
      <View style={[s.container, s.center]}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  if (!event) return null;

  const day = formatDateEST(event.date, { day: "2-digit" });
  const month = formatDateEST(event.date, { month: "short" }).toUpperCase();
  const year = formatDateEST(event.date, { year: "numeric" });
  const fullDate = formatDateEST(event.date, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const time = formatTimeEST(event.date);
  const isVirtual =
    event.location?.toLowerCase().includes("virtual") ||
    event.location?.toLowerCase().includes("online");

  return (
    <View style={s.container}>
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.mainCard}>
          <View style={s.cardTop}>
            <View style={s.dateBadge}>
              <Text style={s.dateBadgeDay}>{day}</Text>
              <Text style={s.dateBadgeMonth}>{month}</Text>
              <Text style={s.dateBadgeMonth}>{year}</Text>
            </View>

            <View style={s.eventHeaderInfo}>
              <Text style={s.eventName}>{event.name}</Text>
           <View style={s.badgeRow}>
  {/* {isRegistered && (
    <View style={s.registeredBadge}>
      <Ionicons
        name="checkmark-circle"
        size={11}
        color="#15803d"
      />
      <Text style={s.registeredBadgeText}>Registered</Text>
    </View>
  )} */}
  {isVirtual ? (
    <View style={s.virtualBadge}>
      <Text style={s.virtualBadgeText}>Virtual Event</Text>
    </View>
  ) : (
    <View style={s.inPersonBadge}>
      <Text style={s.inPersonBadgeText}>In-Person</Text>
    </View>
  )}
</View>
            </View>
          </View>

          <View style={s.cardDivider} />

          <View style={s.metaSection}>
            <View style={s.metaRow}>
              <View style={s.metaIconWrap}>
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={Colors.maroonPrimary}
                />
              </View>
              <View>
                <Text style={s.metaLabel}>DATE</Text>
                <Text style={s.metaValue}>{fullDate}</Text>
              </View>
            </View>

            <View style={s.metaRow}>
              <View style={s.metaIconWrap}>
                <Ionicons
                  name="time-outline"
                  size={14}
                  color={Colors.maroonPrimary}
                />
              </View>
              <View>
                <Text style={s.metaLabel}>TIME</Text>
                <Text style={s.metaValue}>{time}</Text>
              </View>
            </View>

            <View style={s.metaRow}>
              <View style={s.metaIconWrap}>
                <Ionicons
                  name="location-outline"
                  size={14}
                  color={Colors.maroonPrimary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.metaLabel}>LOCATION</Text>
                <Text style={s.metaValue}>
                  {isVirtual ? "Virtual Event" : event.location || "TBA"}
                </Text>
                {isVirtual && (
                  <Text style={s.metaSubValue}>
                    Join link sent after registration
                  </Text>
                )}
              </View>
            </View>

            {event.details ? (
              <View style={s.aboutSection}>
                <View style={s.aboutHeaderRow}>
                  <View style={s.metaIconWrap}>
                    <Ionicons
                      name="document-text-outline"
                      size={14}
                      color={Colors.maroonPrimary}
                    />
                  </View>
                  <Text style={s.metaLabel}>ABOUT</Text>
                </View>

                <View style={s.aboutBox}>
                  {isHtml(event.details) ? (
                    <>
                      <View style={showMore ? undefined : s.detailsClamp}>
                        <RenderHtml
                          contentWidth={width - 72}
                          source={{ html: event.details }}
                          tagsStyles={{
                            p: {
                              color: "#374151",
                              fontSize: 13,
                              lineHeight: 20,
                              marginTop: 0,
                              marginBottom: 6,
                            },
                            li: {
                              color: "#374151",
                              fontSize: 13,
                              lineHeight: 20,
                            },
                            strong: {
                              color: Colors.maroonPrimary,
                              fontWeight: "700",
                            },
                            a: { color: Colors.maroonPrimary },
                            h1: {
                              color: Colors.maroonPrimary,
                              fontSize: 16,
                              fontWeight: "700",
                            },
                            h2: {
                              color: Colors.maroonPrimary,
                              fontSize: 15,
                              fontWeight: "700",
                            },
                            h3: {
                              color: Colors.maroonPrimary,
                              fontSize: 14,
                              fontWeight: "700",
                            },
                          }}
                          baseStyle={{ color: "#374151", fontSize: 13 }}
                        />
                      </View>
                      {stripHtml(event.details).length > 120 && (
                        <TouchableOpacity
                          onPress={() => setShowMore(!showMore)}
                          style={s.seeMoreBtn}
                          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        >
                          <Text style={s.seeMoreText}>
                            {showMore ? "See less" : "See more"}
                          </Text>
                          <Ionicons
                            name={showMore ? "chevron-up" : "chevron-down"}
                            size={12}
                            color={Colors.maroonPrimary}
                          />
                        </TouchableOpacity>
                      )}
                    </>
                  ) : (
                    <>
                      <Text
                        style={s.metaValue}
                        numberOfLines={showMore ? undefined : 4}
                      >
                        {event.details}
                      </Text>
                      {event.details.length > 120 && (
                        <TouchableOpacity
                          onPress={() => setShowMore(!showMore)}
                          style={s.seeMoreBtn}
                          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                        >
                          <Text style={s.seeMoreText}>
                            {showMore ? "See less" : "See more"}
                          </Text>
                          <Ionicons
                            name={showMore ? "chevron-up" : "chevron-down"}
                            size={12}
                            color={Colors.maroonPrimary}
                          />
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              </View>
            ) : null}
          </View>

          <View style={s.cardDivider} />

          <View style={s.cardFooter}>
            {/* {isRegistered ? (
              <View style={s.registeredFooterWrap}>
                <Ionicons name="checkmark-circle" size={15} color="#15803d" />
                <Text style={s.registeredFooterText}>
                  You're registered for this event
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[s.registerBtn, isRegistering && s.registerBtnLoading]}
                onPress={handleRegister}
                disabled={isRegistering}
                activeOpacity={0.8}
              >
                {isRegistering ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons
                      name="person-add-outline"
                      size={16}
                      color="#fff"
                    />
                    <Text style={s.registerBtnText}>
                      Register for this Event
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )} */}
            {isRegistered ? (
              <View style={s.registeredFooterWrap}>
                <Ionicons name="checkmark-circle" size={15} color="#15803d" />
                <Text style={s.registeredFooterText}>
                  You're registered for this event
                </Text>
              </View>
            ) : event.maxAttendees != null &&
              attendeeCount >= event.maxAttendees ? (
              <View style={s.soldOutWrap}>
                <Text style={s.soldOutText}>This event is sold out</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[s.registerBtn, isRegistering && s.registerBtnLoading]}
                onPress={handleRegister}
                disabled={isRegistering}
                activeOpacity={0.8}
              >
                {isRegistering ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons
                      name="person-add-outline"
                      size={16}
                      color="#fff"
                    />
                    <Text style={s.registerBtnText}>
                      Register for this Event
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>

      {toast && (
        <Animated.View
          style={[
            s.toast,
            toast.type === "success" ? s.toastSuccess : s.toastError,
            { transform: [{ translateY: toastAnim }] },
          ]}
        >
          <Ionicons
            name={
              toast.type === "success" ? "checkmark-circle" : "alert-circle"
            }
            size={16}
            color={toast.type === "success" ? "#15803d" : "#b91c1c"}
          />
          <Text
            style={[
              s.toastText,
              toast.type === "success" ? s.toastSuccessText : s.toastErrorText,
            ]}
          >
            {toast.message}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.lightPinkBg },
  center: { alignItems: "center", justifyContent: "center" },
  scroll: { padding: 16, paddingTop: 12, paddingBottom: 40 },

  mainCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 18,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },

  cardTop: {
    flexDirection: "row",
    alignItems: "center", // Changed from flex-start to improve title alignment
    gap: 12,
    padding: 14,
  },

  dateBadge: {
    width: 50,
    borderRadius: 12,
    paddingVertical: 8,
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  dateBadgeDay: {
    fontSize: 18,
    fontWeight: "800",
    color: Colors.maroonPrimary,
    lineHeight: 22,
  },
  dateBadgeMonth: {
    fontSize: 9,
    fontWeight: "700",
    color: Colors.maroonMid,
    letterSpacing: 0.5,
  },

  eventHeaderInfo: { flex: 1, gap: 6 },
  eventName: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.textDark,
    lineHeight: 21,
  },

  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },

  virtualBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#f5f3ff",
    borderWidth: 1,
    borderColor: "#ddd6fe",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  virtualBadgeText: { fontSize: 10, fontWeight: "700", color: "#7c3aed" },
registeredBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 3,
  },
  registeredBadgeText: { 
    fontSize: 10, 
    fontWeight: "700", 
    color: "#15803d" 
  },
  inPersonBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#ffedd5",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  inPersonBadgeText: { fontSize: 10, fontWeight: "700", color: "#c2410c" },

  cardDivider: { height: 1, backgroundColor: Colors.borderPink, marginHorizontal: 14 },

  metaSection: { padding: 14, gap: 14 },
  metaRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  metaIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    color: Colors.maroonMid,
    marginBottom: 2,
  },
  metaValue: {
    fontSize: 15,
    fontWeight: "600",
    color: Colors.textDark,
    lineHeight: 18,
    flexShrink: 1,
  },
  metaSubValue: { fontSize: 11, color: Colors.gray600, marginTop: 2 },

  aboutSection: { gap: 8 },
  aboutHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  aboutBox: {
    backgroundColor: Colors.lightPinkBg,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 3,
    borderLeftColor: Colors.maroonPrimary,
  },

  cardFooter: { paddingHorizontal: 14, paddingVertical: 12 },

  registeredFooterWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  registeredFooterText: { fontSize: 13, fontWeight: "600", color: "#15803d" },

  registerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: Colors.maroonPrimary,
    borderRadius: 14,
    paddingVertical: 13,
    ...Platform.select({
      ios: {
        shadowColor: Colors.maroonPrimary,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
      },
      android: { elevation: 4 },
    }),
  },
  registerBtnLoading: { opacity: 0.7 },
  registerBtnText: { color: Colors.white, fontSize: 14, fontWeight: "700" },

  toast: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    zIndex: 100,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: { elevation: 6 },
    }),
  },
  toastSuccess: { backgroundColor: "#f0fdf4", borderColor: "#86efac" },
  toastError: { backgroundColor: "#fef2f2", borderColor: "#fca5a5" },
  toastText: { flex: 1, fontSize: 13, fontWeight: "600" },
  toastSuccessText: { color: "#15803d" },
  toastErrorText: { color: "#b91c1c" },

  seeMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 6,
  },
  seeMoreText: { fontSize: 12, fontWeight: "700", color: Colors.maroonPrimary },
  detailsClamp: { maxHeight: 100, overflow: "hidden" },
  soldOutWrap: {
    backgroundColor: "#f3f4f6",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  soldOutText: { fontSize: 13, fontWeight: "600", color: "#9ca3af" },
});
