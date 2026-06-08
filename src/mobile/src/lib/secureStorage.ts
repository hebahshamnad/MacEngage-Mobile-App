import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const WEB_PREFIX = 'macengage:';

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(`${WEB_PREFIX}${key}`);
    } catch {
      return null;
    }
  }

  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.setItem(`${WEB_PREFIX}${key}`, value);
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.localStorage.removeItem(`${WEB_PREFIX}${key}`);
    return;
  }

  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Item may already be gone.
  }
}

export const secureStorage = {
  getItem,
  setItem,
  deleteItem,
};
