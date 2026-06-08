import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/theme';
import { MetricBar } from './AdminSharedComponents';
import type { EventLite, AdminPage } from './adminTypes';
import { formatDateOnly, isWithinUpcomingWeeks, displayNameFromEmail } from './adminTypes';

type Props = {
  user: { email: string };
  events: EventLite[];
  onNavigate: (page: AdminPage) => void;
};

export default function AdminMainTab({ user, events, onNavigate }: Props) {
  const [selectedWeekEventId, setSelectedWeekEventId] = useState<number | null>(null);

  const weekEvents = useMemo(
    () => events.filter((e) => isWithinUpcomingWeeks(e.date, 1)),
    [events],
  );

  const selectedWeekEvent = useMemo(
    () => weekEvents.find((e) => e.id === selectedWeekEventId) ?? weekEvents[0] ?? null,
    [weekEvents, selectedWeekEventId],
  );

  const displayName = displayNameFromEmail(user.email);
  const avatarLetter = displayName.charAt(0).toUpperCase();

  return (
    <View style={styles.wrap}>

      {/* Welcome Card — matches HomeScreen welcomeCard */}
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={styles.welcomeTextBlock}>
            <Text style={styles.welcomeGreeting}>Admin Dashboard</Text>
            <Text style={styles.welcomeTitle}>{displayName}</Text>
          </View>
        </View>
        <View style={styles.divider} />
        <Text style={styles.welcomeSubtitle}>
          {new Date().toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
      </View>

      {/* Section Label */}
      <Text style={styles.sectionLabel}>Quick Access</Text>

      {/* Action Cards — row-style matching HomeScreen cards */}
      <View style={styles.cardsGrid}>
        <ActionCard
          icon="calendar-outline"
          title="Events of the Week"
          description="View events happening this week and their key stats."
          onPress={() => onNavigate('events')}
        />
      
        <ActionCard
          icon="qr-code-outline"
          title="Event Check-In"
          description="Use QR code scanning to check in event attendees."
          onPress={() => onNavigate('checkin')}
        />
        <ActionCard
          icon="shield-checkmark-outline"
          title="Admin Access"
          description="Review admin users and approve or deny requests."
          onPress={() => onNavigate('access')}
        />
      </View>

      
    </View>
  );
}

// ─── Action Card — row layout matching HomeScreen cards ───────────────────────

function ActionCard({
  icon,
  title,
  description,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.cardIconWrapper}>
        <Ionicons name={icon} size={24} color={Colors.maroonMid} />
      </View>
      <View style={styles.cardTextBlock}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardDesc}>{description}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={18}
        color={Colors.maroonMid}
        style={styles.cardChevron}
      />
    </TouchableOpacity>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  wrap: { gap: 10 },

  // ── Welcome Card (mirrors HomeScreen welcomeCard) ──
  welcomeCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 20,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: { elevation: 3 },
    }),
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 14,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.maroonPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.white,
    fontSize: 20,
    fontWeight: '700',
  },
  welcomeTextBlock: { flex: 1 },
  welcomeGreeting: {
    fontSize: 12,
    color: Colors.maroonMid,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.maroonPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderPink,
    marginBottom: 14,
  },
  welcomeSubtitle: {
    fontSize: 13,
    color: Colors.maroonMid,
    lineHeight: 20,
  },

  // ── Section Label (mirrors HomeScreen sectionLabel) ──
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 2,
    marginLeft: 4,
  },

  // ── Action Cards (mirrors HomeScreen card rows) ──
  cardsGrid: {
    gap: 10,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },
  cardIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.lightPinkBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderPink,
    flexShrink: 0,
  },
  cardTextBlock: { flex: 1 },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.maroonPrimary,
    marginBottom: 3,
  },
  cardDesc: {
    fontSize: 12,
    color: Colors.lightPurple,
    lineHeight: 17,
  },
  cardChevron: {
    flexShrink: 0,
    opacity: 0.6,
  },

  // ── Week at a Glance card ──
  glanceCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
      },
      android: { elevation: 2 },
    }),
  },
  mutedText: { color: Colors.gray600, fontSize: 14 },

  weekEventsWrap: { gap: 12 },
  weekChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  weekChip: {
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Colors.white,
    maxWidth: '100%',
  },
  weekChipActive: { backgroundColor: Colors.maroonMid, borderColor: Colors.maroonMid },
  weekChipText: { color: Colors.maroonPrimary, fontWeight: '700', fontSize: 13 },
  weekChipTextActive: { color: Colors.white },

  eventDetailCard: {
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    backgroundColor: Colors.lightPinkBg,
  },
  eventTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  eventTopInfo: { flex: 1, minWidth: 0, gap: 2 },
  eventTitle: { fontSize: 15, fontWeight: '700', color: Colors.maroonPrimary },
  eventMeta: { fontSize: 12, color: Colors.maroonMid },
  attendeeBadge: {
    borderWidth: 1,
    borderColor: Colors.borderPinkMid,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: Colors.white,
  },
  attendeeBadgeText: { color: Colors.maroonPrimary, fontWeight: '700', fontSize: 12 },
});