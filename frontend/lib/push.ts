import api from './axios';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getPushPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function getActiveBrowserSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeBrowserToPush(): Promise<{
  subscribed: boolean;
  subscribedDevices: number;
}> {
  if (!isPushSupported()) {
    throw new Error('Push notifications are not supported in this browser.');
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission();

  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notifications are blocked in your browser settings. Please allow them and try again.'
        : 'Notification permission was dismissed.',
    );
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;

  const { data: vapidData } = await api.get('/notifications/push/vapid-key');
  const publicKey: string | undefined = vapidData?.public_key;
  if (!publicKey) {
    throw new Error('Push server key is unavailable.');
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  const endpoint = subscription.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    throw new Error('Browser did not return valid push encryption keys.');
  }

  const { data } = await api.post('/notifications/push/subscribe', {
    endpoint,
    keys: { p256dh, auth },
    user_agent: navigator.userAgent.slice(0, 250),
  });

  return {
    subscribed: Boolean(data?.subscribed),
    subscribedDevices: Number(data?.subscribed_devices || 1),
  };
}

export async function unsubscribeBrowserFromPush(): Promise<{
  subscribedDevices: number;
}> {
  const subscription = await getActiveBrowserSubscription();
  if (!subscription) {
    return { subscribedDevices: 0 };
  }

  const endpoint = subscription.endpoint;
  try {
    await subscription.unsubscribe();
  } catch {
    // Continue removing from backend even if browser already cleared it
  }

  const { data } = await api.post('/notifications/push/unsubscribe', { endpoint });
  return {
    subscribedDevices: Number(data?.subscribed_devices || 0),
  };
}

export async function sendTestPushNotification(): Promise<{ sent: number }> {
  const { data } = await api.post('/notifications/push/test');
  return { sent: Number(data?.sent || 0) };
}
