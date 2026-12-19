import { Platform } from 'react-native';
import { requireOptionalNativeModule, type EventSubscription } from 'expo';

export type RawSms = { id: string; address: string; body: string; date: number };

type SmsReaderNative = {
  getMessages(sinceMs: number, limit: number, addresses: string[]): Promise<RawSms[]>;
  addListener(event: 'onSmsReceived', listener: (sms: RawSms) => void): EventSubscription;
};

// Null on iOS, web and Expo Go: callers must handle "not available".
const native = Platform.OS === 'android' ? requireOptionalNativeModule<SmsReaderNative>('SmsReader') : null;

export const isSmsAvailable = native !== null;

export async function getMessages(sinceMs: number, limit = 5000, addresses: string[] = []): Promise<RawSms[]> {
  if (!native) return [];
  return native.getMessages(sinceMs, limit, addresses);
}

export function addSmsListener(listener: (sms: RawSms) => void): { remove(): void } {
  if (!native) return { remove() {} };
  return native.addListener('onSmsReceived', listener);
}
