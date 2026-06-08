import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { Colors } from '../constants/theme';
import { apiFetch } from '../constants/api';

const serviceCards = [
  {
    title: 'Browse Events',
    description: 'Explore everything coming up!',
    icon: 'calendar-outline' as const,
    route: 'Events',
  },
  {
    title: 'My Events',
    description: 'View your registrations',
    icon: 'qr-code-outline' as const,
    route: 'MyEvents',
  },
  {
    title: 'My Inbox',
    description: 'View your notifications',
    icon: 'mail-outline' as const,
    route: 'Inbox',
  },
  {
    title: 'My Profile',
    description: 'Update your information',
    icon: 'person-outline' as const,
    route: 'Profile',
  },
];

type Profile = {
  firstName?: string;
  lastName?: string;
  preferredName?: string | null;
};

export default function HomeScreen({ navigation }: any) {
  const { forceLogout } = useAuth();
  const insets = useSafeAreaInsets();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  // 🔥 Fetch profile
  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await apiFetch('/api/profile');

        if (res.status === 401) {
          await forceLogout();
          return;
        }

        const data = await res.json();
        setProfile(data);
      } catch (err) {
        console.error('Failed to load profile', err);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  // ✅ Build display name
  const userName =
    profile?.preferredName ||
    `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim() ||
    'User';

  const initial = userName.charAt(0).toUpperCase();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.maroonPrimary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom - 55 },
      ]}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
    >
      {/* Welcome Card */}
      <View style={styles.welcomeCard}>
        <View style={styles.welcomeHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>

          <View style={styles.welcomeTextBlock}>
            <Text style={styles.welcomeGreeting}>Welcome back</Text>
            <Text style={styles.welcomeTitle}>{userName}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <Text style={styles.welcomeSubtitle}>
          Your events, registrations, and profile, all in one place!
        </Text>
      </View>

      {/* Section Label */}
      <Text style={styles.sectionLabel}>Quick Access</Text>

      {/* Service Cards */}
      <View style={styles.cardsGrid}>
        {serviceCards.map((card) => (
          <TouchableOpacity
            key={card.title}
            style={styles.card}
            onPress={() => navigation.navigate(card.route)}
            activeOpacity={0.75}
          >
            <View style={styles.cardIconWrapper}>
              <Ionicons
                name={card.icon}
                size={24}
                color={Colors.maroonMid}
              />
            </View>

            <View style={styles.cardTextBlock}>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardDesc}>{card.description}</Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={Colors.maroonMid}
              style={styles.cardChevron}
            />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.lightPinkBg,
  },
  content: {
    padding: 16,
    paddingTop: 20,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.lightPinkBg,
  },

  // Welcome Card
  welcomeCard: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.borderPink,
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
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
  welcomeTextBlock: {
    flex: 1,
  },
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

  // Section Label
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.maroonMid,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
    marginLeft: 4,
  },

  // Cards
  cardsGrid: {
    gap: 10,
    marginBottom: 24,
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
      android: {
        elevation: 2,
      },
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
  },
  cardTextBlock: {
    flex: 1,
  },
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
    opacity: 0.6,
  },
});