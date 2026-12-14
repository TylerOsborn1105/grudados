import AsyncStorage from '@react-native-async-storage/async-storage';

export type LocalProfile = {
  ageOk: boolean;
  /** When the 18+ box was ticked (the record of the self-declaration). */
  ageConfirmedAt?: string;
  /** Has seen the paywall's one-time welcome offer. */
  offerSeen?: boolean;
};

const KEY = 'gr_profile_v1';

export async function loadProfile(): Promise<LocalProfile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { ageOk: false, ...JSON.parse(raw) };
  } catch {
    /* fresh */
  }
  return { ageOk: false };
}

export async function storeProfile(p: LocalProfile) {
  await AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
}
