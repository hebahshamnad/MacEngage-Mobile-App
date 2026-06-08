import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { apiFetch } from '../constants/api';

type NotificationsModule = typeof import('expo-notifications');
type DeviceModule = typeof import('expo-device');

let cachedToken: string | null = null;
let handlerConfigured = false;

function getProjectId(): string | undefined {
  const fromEasConfig = (Constants as any)?.easConfig?.projectId;
  const fromExpoConfig = (Constants as any)?.expoConfig?.extra?.eas?.projectId;
  return fromEasConfig || fromExpoConfig || undefined;
}

async function loadExpoModules(): Promise<{
  Notifications: NotificationsModule;
  Device: DeviceModule;
} | null> {
  try {
    const [Notifications, Device] = await Promise.all([
      import('expo-notifications'),
      import('expo-device'),
    ]);
    return { Notifications, Device };
  } catch {
    return null;
  }
}

export async function registerPushTokenForCurrentUser(): Promise<void> {
  if (Platform.OS === 'web') return;

  const modules = await loadExpoModules();
  if (!modules) return;

  const { Notifications, Device } = modules;
  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  }
  if (!Device.isDevice) return;

  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;
  if (finalStatus !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId = getProjectId();
  const tokenResponse = projectId
    ? await Notifications.getExpoPushTokenAsync({ projectId })
    : await Notifications.getExpoPushTokenAsync();
  const pushToken = tokenResponse?.data?.trim();
  if (!pushToken) return;
  if (cachedToken === pushToken) return;

  const res = await apiFetch('/api/push/register', {
    method: 'POST',
    body: JSON.stringify({
      pushToken,
      platform: Platform.OS,
      deviceName: Device.deviceName || null,
      appOwnership: (Constants as any)?.appOwnership || null,
    }),
  });

  if (res.ok) {
    cachedToken = pushToken;
  }
}
