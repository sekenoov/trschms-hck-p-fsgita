interface WebApp {
  initData: string;
  initDataUnsafe: { start_param?: string };
  version: string;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  disableVerticalSwipes?(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  openTelegramLink?(url: string): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

const BOT = import.meta.env.VITE_TELEGRAM_BOT ?? "secret_santa_hackbot";
const INVITE = /^[A-Za-z0-9]{4,12}$/;
const START_USED = "tgStartUsed";

export class MiniApp {
  private constructor(private readonly app: WebApp) {}

  static detect(): MiniApp | null {
    const app = window.Telegram?.WebApp;
    return app?.initData ? new MiniApp(app) : null;
  }

  get initData(): string {
    return this.app.initData;
  }

  start(): void {
    this.app.ready();
    this.app.expand();
    if (this.app.isVersionAtLeast("7.7")) this.app.disableVerticalSwipes?.();
    if (this.app.isVersionAtLeast("6.1")) {
      this.app.setHeaderColor?.("#13241a");
      this.app.setBackgroundColor?.("#13241a");
    }
  }

  takeInvite(): string | null {
    const code = this.app.initDataUnsafe.start_param;
    if (!code || !INVITE.test(code) || sessionStorage.getItem(START_USED)) return null;
    sessionStorage.setItem(START_USED, "1");
    return code.toUpperCase();
  }

  inviteLink(code: string): string {
    return `https://t.me/${BOT}?start=join_${code}`;
  }

  share(url: string, text: string): void {
    const target = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    if (this.app.openTelegramLink) this.app.openTelegramLink(target);
    else window.open(target, "_blank");
  }
}

export const miniApp = MiniApp.detect();
