/** Older versions of Safari only have these names. */
interface OldSafariDocument {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
}
interface OldSafariElement {
  webkitRequestFullscreen?: () => void;
}

/** The button that fills the whole screen. It hides itself where the browser can't do it, as on iPhones. */
export class Fullscreen {
  private readonly doc = document as Document & OldSafariDocument;

  constructor(private readonly button: HTMLElement) {
    button.hidden = !(document.fullscreenEnabled || this.doc.webkitFullscreenEnabled);
    button.addEventListener('click', () => {
      this.toggle();
      button.blur();
    });
    for (const name of ['fullscreenchange', 'webkitfullscreenchange']) {
      document.addEventListener(name, () => this.paint());
    }
  }

  private get active(): boolean {
    return Boolean(document.fullscreenElement ?? this.doc.webkitFullscreenElement);
  }

  private toggle(): void {
    const page = document.documentElement as HTMLElement & OldSafariElement;
    if (this.active) {
      if (document.exitFullscreen) void document.exitFullscreen();
      else this.doc.webkitExitFullscreen?.();
    } else if (page.requestFullscreen) {
      page.requestFullscreen({ navigationUI: 'hide' }).catch(() => {
        // The browser said no. The game carries on in its window.
      });
    } else page.webkitRequestFullscreen?.();
  }

  private paint(): void {
    this.button.classList.toggle('active', this.active);
    this.button.setAttribute('aria-label', this.active ? 'Salir de pantalla completa' : 'Pantalla completa');
  }
}

/** Playing with a controller doesn't count as activity, so without this the screen could switch off. */
export class ScreenAwake {
  private wanted = false;
  private lock: WakeLockSentinel | null = null;

  constructor() {
    // The browser drops the lock whenever the page is hidden.
    document.addEventListener('visibilitychange', () => void this.apply());
  }

  set(wanted: boolean): void {
    this.wanted = wanted;
    void this.apply();
  }

  private async apply(): Promise<void> {
    if (!this.wanted) {
      const lock = this.lock;
      this.lock = null;
      await lock?.release();
      return;
    }
    if (document.visibilityState !== 'visible' || (this.lock && !this.lock.released)) return;
    try {
      this.lock = await navigator.wakeLock.request('screen');
      if (!this.wanted) await this.apply();
    } catch {
      // Not supported, or saving battery.
    }
  }
}
