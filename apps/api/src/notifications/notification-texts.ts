import type { NotificationEvent } from "./notifier.js";

export type Locale = "ru" | "kk" | "en";

type EventTexts = Record<NotificationEvent["kind"], string>;

interface Dictionary {
  events: EventTexts;
  open: string;
  linked: string;
  howToLink: string;
  taken: string;
  stopped: string;
  welcome: string;
  invited: string;
  openApp: string;
}

const dictionaries: Record<Locale, Dictionary> = {
  ru: {
    events: {
      draw_done: "<b>{group}</b>: жеребьёвка прошла. Открой приложение и потяни бумажку",
      new_message: "<b>{group}</b>: новое сообщение в чате Тайного Санты",
      reminder: "<b>{group}</b>: организатор напоминает про подарок. Он ещё не отмечен купленным",
      exchange_soon: "<b>{group}</b>: вручение подарков {date}. Проверь, что подарок готов",
    },
    open: "Открыть",
    linked: "Готово. Сюда придут уведомления о жеребьёвке, новых сообщениях и дне вручения",
    howToLink: "Чтобы получать уведомления, открой приложение: Профиль, Уведомления в Telegram",
    taken: "Этот Telegram уже привязан к другому аккаунту",
    stopped: "Уведомления выключены. Включить снова можно в профиле",
    welcome: "Тайный Санта прямо в Telegram. Создай группу или вступи по коду из приглашения",
    invited: "Тебя позвали в группу Тайного Санты. Открой приложение, чтобы вступить",
    openApp: "Открыть Тайного Санту",
  },
  kk: {
    events: {
      draw_done: "<b>{group}</b>: жеребе тартылды. Қосымшаны ашып, қағазыңды тарт",
      new_message: "<b>{group}</b>: Құпия Санта чатында жаңа хабарлама",
      reminder: "<b>{group}</b>: ұйымдастырушы сыйлықты еске салады. Ол әлі сатып алынған деп белгіленбеген",
      exchange_soon: "<b>{group}</b>: сыйлық беру уақыты: {date}. Сыйлығың дайын ба, тексер",
    },
    open: "Ашу",
    linked: "Дайын. Жеребе, жаңа хабарламалар және сыйлық беру күні туралы хабарландырулар осында келеді",
    howToLink: "Хабарландыру алу үшін қосымшаны аш: Профиль, Telegram хабарландырулары",
    taken: "Бұл Telegram басқа аккаунтқа байланған",
    stopped: "Хабарландырулар өшірілді. Профильде қайта қосуға болады",
    welcome: "Құпия Санта енді Telegram ішінде. Топ құр немесе шақырудағы кодпен қосыл",
    invited: "Сені Құпия Санта тобына шақырды. Қосылу үшін қосымшаны аш",
    openApp: "Құпия Сантаны ашу",
  },
  en: {
    events: {
      draw_done: "<b>{group}</b>: the draw is done. Open the app and pull your slip",
      new_message: "<b>{group}</b>: new message in your Secret Santa chat",
      reminder: "<b>{group}</b>: a nudge from the organizer. Your gift isn't marked as bought yet",
      exchange_soon: "<b>{group}</b>: gift exchange on {date}. Make sure your gift is ready",
    },
    open: "Open",
    linked: "Done. You'll get notifications here about the draw, new messages and exchange day",
    howToLink: "To get notifications, open the app: Profile, Telegram notifications",
    taken: "This Telegram is already linked to another account",
    stopped: "Notifications are off. You can turn them on again in your profile",
    welcome: "Secret Santa right inside Telegram. Create a group or join with a code from an invite",
    invited: "You're invited to a Secret Santa group. Open the app to join",
    openApp: "Open Secret Santa",
  },
};

const tags: Record<Locale, string> = { ru: "ru-RU", kk: "kk-KZ", en: "en-GB" };

export class NotificationTexts {
  static locale(value: string | null | undefined): Locale {
    return value === "kk" || value === "en" ? value : "ru";
  }

  event(event: NotificationEvent, locale: Locale): string {
    const date = event.kind === "exchange_soon" ? this.date(event.exchangeAt, locale) : "";
    return dictionaries[locale].events[event.kind].replace("{group}", NotificationTexts.escape(event.groupName)).replace("{date}", date);
  }

  reply(key: Exclude<keyof Dictionary, "events">, locale: Locale): string {
    return dictionaries[locale][key];
  }

  private date(value: Date, locale: Locale): string {
    return new Intl.DateTimeFormat(tags[locale], { timeZone: "Asia/Almaty", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value);
  }

  private static escape(text: string): string {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
}
