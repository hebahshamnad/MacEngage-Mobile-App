import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Text,
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { Colors } from '../constants/theme';
import { apiFetch } from '../constants/api';

import LoginScreen from '../screens/LoginScreen';
import HomeScreen from '../screens/HomeScreen';
import EventsScreen from '../screens/EventsScreen';
import MyEventsScreen from '../screens/MyEventsScreen';
import EventDetailsScreen from '../screens/EventDetailsScreen';
import EventRegistrationScreen from '../screens/EventRegistrationScreen';
import WaiverScreen from '../screens/WaiverScreen';
import PhotoGalleryScreen from '../screens/PhotoGalleryScreen';
import FeedbackScreen from '../screens/FeedbackScreen';
import RequestSongsScreen from '../screens/RequestSongsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import InboxScreen from '../screens/InboxScreen';
import AdminPortalScreen from '../screens/AdminPortalScreen';

// ─── Design Tokens ────────────────────────────────────────────────────────────
const MAROON = Colors.maroonPrimary;   // e.g. '#7B1C1C'
const GOLD   = '#E8B84B';              // accent
const WHITE  = Colors.white;

// ─── Main Tab Header ──────────────────────────────────────────────────────────
/**
 * Branded header shown on every main-tab screen.
 * Includes the platform title on the left and a logout button on the right.
 */
function MainHeader() {
  const { logout } = useAuth() as any;
  const insets = useSafeAreaInsets();

  return (
    <View style={[mainHeaderStyles.container, { paddingTop: insets.top }]}>
      <View style={mainHeaderStyles.row}>
        {/* Left – wordmark */}
        <View style={mainHeaderStyles.left}>
          <View style={mainHeaderStyles.accentBar} />
          <View>
            <Text style={mainHeaderStyles.subtitle}>McMaster Engineering</Text>
            <Text style={mainHeaderStyles.title}>MacEngage</Text>
          </View>
        </View>

        {/* Right – logout */}
        <TouchableOpacity
          style={mainHeaderStyles.logoutBtn}
          onPress={logout}
          activeOpacity={0.75}
          accessibilityLabel="Log out"
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={14} color={MAROON} />
          <Text style={mainHeaderStyles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const mainHeaderStyles = StyleSheet.create({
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

// ─── Back Header (EventDetails, EventRegistration, etc.) ─────────────────────
/**
 * Header for "detail" screens that need a back button.
 * Shows a pill-shaped back button + the screen title, all in the maroon bar.
 */
interface BackHeaderProps {
  title: string;
}
function BackHeader({ title }: BackHeaderProps) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  return (
    <View style={[backHeaderStyles.container, { paddingTop: insets.top }]}>
      {/* Content row — everything on the same vertical centre */}
      <View style={backHeaderStyles.row}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
          accessibilityLabel="Go back"
          accessibilityRole="button"
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={28} color={WHITE} />
        </TouchableOpacity>

        <View style={backHeaderStyles.wordmark}>
          <Text style={backHeaderStyles.subtitle}>McMaster Engineering</Text>
          <Text style={backHeaderStyles.title} numberOfLines={1}>{title}</Text>
        </View>
      </View>
    </View>
  );
}

const backHeaderStyles = StyleSheet.create({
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
  wordmark: {
    flex: 1,
    alignItems: 'center',
    paddingRight: 28, // mirrors chevron icon width to keep text truly centred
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
});

// ─── MyEvents Stack ───────────────────────────────────────────────────────────
export type MyEventsStackParamList = {
  MyEventsList: undefined;
  EventDetails: { eventId: string };
  Waiver: { eventId: string };
  PhotoGallery: { eventId: string };
  Feedback: { eventId: string };
  RequestSongs: { eventId: string };
};

const MyEventsStack = createNativeStackNavigator<MyEventsStackParamList>();

function MyEventsStackNavigator() {
  return (
    <MyEventsStack.Navigator screenOptions={{ headerShown: false }}>
      <MyEventsStack.Screen
        name="MyEventsList"
        component={MyEventsScreen}
        options={{
          headerShown: true,
          header: () => <MainHeader />,
        }}
      />
      <MyEventsStack.Screen
        name="EventDetails"
        component={EventDetailsScreen}
        options={{
          headerShown: true,
          header: () => <BackHeader title="Event Details" />,
        }}
      />
      <MyEventsStack.Screen
        name="Waiver"
        component={WaiverScreen}
        options={{
          headerShown: true,
          header: () => <BackHeader title="Waiver" />,
        }}
      />
      <MyEventsStack.Screen
        name="PhotoGallery"
        component={PhotoGalleryScreen}
        options={{
          headerShown: true,
          header: () => <BackHeader title="Photo Gallery" />,
        }}
      />
      <MyEventsStack.Screen
        name="Feedback"
        component={FeedbackScreen}
        options={{
          headerShown: true,
          header: () => <BackHeader title="Feedback" />,
        }}
      />
      <MyEventsStack.Screen
        name="RequestSongs"
        component={RequestSongsScreen}
        options={{
          headerShown: true,
          header: () => <BackHeader title="Request Songs" />,
        }}
      />
    </MyEventsStack.Navigator>
  );
}

// ─── Main Tabs ────────────────────────────────────────────────────────────────
const Tab = createBottomTabNavigator();

function MainTabs() {
  const [unreadCount, setUnreadCount] = useState(0);
  const insets = useSafeAreaInsets();
  const tabBarHeight = 50 + insets.bottom;

  useEffect(() => {
    let mounted = true;

    const loadUnreadCount = async () => {
      try {
        const res = await apiFetch('/api/inbox');
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted || !Array.isArray(data)) return;
        setUnreadCount(data.filter((n: any) => !n?.read).length);
      } catch {
        // Keep UI stable if inbox endpoint is temporarily unavailable.
      }
    };

    loadUnreadCount();
    const intervalId = setInterval(loadUnreadCount, 5000);
    return () => { mounted = false; clearInterval(intervalId); };
  }, []);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        // ── Custom branded header for every tab ──
        header: () => <MainHeader />,

        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            Home: 'home',
            Events: 'calendar',
            MyEvents: 'qr-code',
            Inbox: 'notifications',
            Profile: 'person',
          };
          const iconName = icons[route.name] ?? 'home';

          if (route.name === 'Inbox') {
            const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);
            return (
              <View style={{ width: size + 10, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={iconName} size={size} color={color} />
                {unreadCount > 0 && (
                  <View style={tabBadgeStyles.badge}>
                    <Text style={tabBadgeStyles.badgeText}>{badgeText}</Text>
                  </View>
                )}
              </View>
            );
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },

        tabBarActiveTintColor: MAROON,
        tabBarInactiveTintColor: Colors.gray400,
        tabBarStyle: {
          backgroundColor: WHITE,
          borderTopColor: Colors.borderPink,
          height: tabBarHeight,
          paddingBottom: insets.bottom + 4,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}
    >
      <Tab.Screen name="Home"     component={HomeScreen}            options={{ title: 'Home' }} />
      <Tab.Screen name="Events"   component={EventsScreen}          options={{ title: 'Events' }} />
      <Tab.Screen name="MyEvents" component={MyEventsStackNavigator} options={{ title: 'My Events', headerShown: false /* stack manages its own headers */ }} />
      <Tab.Screen name="Inbox"    component={InboxScreen}           options={{ title: 'Inbox' }} />
      <Tab.Screen name="Profile"  component={ProfileScreen}         options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

const tabBadgeStyles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -3,
    right: -1,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#dc2626',
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: WHITE, fontSize: 9, fontWeight: '800' },
});

// ─── Root Navigator ───────────────────────────────────────────────────────────
const RootStack = createNativeStackNavigator();

export default function AppNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.lightPinkBg }}>
        <ActivityIndicator size="large" color={MAROON} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <RootStack.Screen
              name="Main"
              component={user.role === 'admin' ? AdminPortalScreen : MainTabs}
            />
            {/* EventRegistration gets its own back header */}
            <RootStack.Screen
              name="EventRegistration"
              component={EventRegistrationScreen}
              options={{
                headerShown: true,
                header: () => <BackHeader title="Event Registration" />,
              }}
            />
          </>
        ) : (
          <RootStack.Screen name="Login" component={LoginScreen} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}