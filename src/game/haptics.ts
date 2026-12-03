import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

class HapticEngine {
  private enabled = true;
  private isNative = Capacitor.isNativePlatform();

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public light(): void {
    if (!this.enabled) return;
    if (this.isNative) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  }

  public medium(): void {
    if (!this.enabled) return;
    if (this.isNative) {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
  }

  public heavy(): void {
    if (!this.enabled) return;
    if (this.isNative) {
      void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(28);
    }
  }

  public success(): void {
    if (!this.enabled) return;
    if (this.isNative) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([18, 45, 28]);
    }
  }

  public warning(): void {
    if (!this.enabled) return;
    if (this.isNative) {
      void Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([24, 30, 24]);
    }
  }
}

export const haptics = new HapticEngine();
