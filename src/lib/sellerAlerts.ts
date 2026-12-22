import { Order, formatVND } from '../types/app';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function unlockSellerAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore autoplay errors prior to gesture
  }
}

export function playNewOrderChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 659.25, start: 0, duration: 0.16 }, // E5
      { freq: 880.0, start: 0.14, duration: 0.28 }, // A5
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }
  } catch {
    // Ignore audio errors in restricted browsers
  }
}

export type BrowserNotifyPermission = 'unsupported' | 'default' | 'granted' | 'denied';

export function getBrowserNotifyPermission(): BrowserNotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestSellerNotificationPermission(): Promise<BrowserNotifyPermission> {
  unlockSellerAudio();
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function fireSellerBrowserNotification(
  order: Order,
  onClickOrder?: () => void
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const itemSummary = order.items
    .slice(0, 3)
    .map((i) => `${i.name} ×${i.quantity}`)
    .join(', ');
  const moreCount = order.items.length > 3 ? ` (+${order.items.length - 3} món)` : '';
  const title = `Đơn mới ${order.orderCode} · ${formatVND(order.totalAmount)}`;
  const body = `${order.customerName} (${order.customerPhone}) — ${order.branchName}\n${itemSummary}${moreCount}`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          icon: '/favicon.svg',
          badge: '/favicon.svg',
          tag: `beppho-order-${order.id}`,
          renotify: true,
        } as NotificationOptions);
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    const notif = new Notification(title, {
      body,
      icon: '/favicon.svg',
      tag: `beppho-order-${order.id}`,
    });
    notif.onclick = () => {
      window.focus();
      onClickOrder?.();
      notif.close();
    };
  } catch {
    // Ignore environments where window.Notification constructor is disallowed
  }
}
