import { LocalNotifications } from '@capacitor/local-notifications';
import { ALERT_VERB } from './rules';
import type { AlertType, TokenId } from '../types';

export type PermissionValue = 'granted' | 'denied' | 'prompt';

let nextNotificationId = 1;

function normalize(value: string): PermissionValue {
  if (value === 'granted') return 'granted';
  if (value === 'denied') return 'denied';
  return 'prompt';
}

export async function checkNotificationPermission(): Promise<PermissionValue> {
  try {
    const result = await LocalNotifications.checkPermissions();
    return normalize(result.display);
  } catch {
    if (typeof Notification === 'undefined') return 'denied';
    return normalize(Notification.permission);
  }
}

export async function requestNotificationPermission(): Promise<PermissionValue> {
  try {
    const result = await LocalNotifications.requestPermissions();
    return normalize(result.display);
  } catch {
    if (typeof Notification === 'undefined') return 'denied';
    return normalize(await Notification.requestPermission());
  }
}

/** 文案严格使用「XX 买进！！！」/「XX 卖出！！！」。 */
export async function sendAlertNotification(
  token: TokenId,
  type: AlertType,
  price: number,
): Promise<void> {
  await LocalNotifications.schedule({
    notifications: [
      {
        id: nextNotificationId++,
        title: `${token} ${ALERT_VERB[type]}！！！`,
        body: `触发价 $${price.toPrecision(6)}，已达到你设置的阈值`,
        schedule: { at: new Date(Date.now() + 300) },
        sound: 'default',
        extra: { token, type, price },
      },
    ],
  });
}
