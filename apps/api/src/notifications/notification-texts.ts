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
  loginAsk: string;
  loginButton: string;
  loginDone: string;
  loginExpired: string;
}

const dictionaries: Record<Locale, Dictionary> = {
  ru: {
    events: {
      draw_done: "<b>{group}</b>: жеребьёвка прошла. Открой приложение и потяни бумажку",
      new_message: "<b>{group}</b>: новое сообщение в чате Тайного Санты",
      reminder: "<b>{group}</b>: организатор напоминает про подарок. Он ещё не отмечен купленным",
      exchange_soon: "<b>{group}</b>: вручение подарков {date}. Проверь, что подарок готов",
      member_joined: "<b>{group}</b>: новый участник, {name}",
      wishlist_needed: "<b>{group}</b>: добавь в вишлист хотя бы один подарок до {budget}. Жеребьёвка {date}",
      wishlists_missing: "<b>{group}</b>: вишлист не готов у {names}. Жеребьёвка {date}",
      buy_soon: "<b>{group}</b>: вручение {date}, а подарок ещё не отмечен купленным",
      receive_check: "<b>{group}</b>: получил подарок? Отметь это в чате с Сантой и скажи спасибо",
    },
    open: "Открыть",
    linked: "Готово. Сюда придут уведомления о жеребьёвке, новых сообщениях и дне вручения",
    howToLink: "Чтобы получать уведомления, открой приложение: Профиль, Уведомления в Telegram",
    taken: "Этот Telegram уже привязан к другому аккаунту",
    stopped: "Уведомления выключены. Включить снова можно в профиле",
    welcome: "Тайный Санта прямо в Telegram. Создай группу или вступи по коду из приглашения",
    invited: "Тебя позвали в группу Тайного Санты. Открой приложение, чтобы вступить",
    openApp: "Открыть Тайного Санту",
    loginAsk: "Вход в Тайного Санту. Код <b>{code}</b>. Проверь, что на экране тот же код, и подтверди. Если входишь не ты, ничего не нажимай",
    loginButton: "Подтвердить вход",
    loginDone: "Вход подтверждён. Вернись в браузер, он откроется сам",
    loginExpired: "Ссылка для входа устарела. Нажми «Войти через Telegram» ещё раз",
  },
  kk: {
    events: {
      draw_done: "<b>{group}</b>: жеребе тартылды. Қосымшаны ашып, қағазыңды тарт",
      new_message: "<b>{group}</b>: Құпия Санта чатында жаңа хабарлама",
      reminder: "<b>{group}</b>: ұйымдастырушы сыйлықты еске салады. Ол әлі сатып алынған деп белгіленбеген",
      exchange_soon: "<b>{group}</b>: сыйлық беру уақыты: {date}. Сыйлығың дайын ба, тексер",
      member_joined: "<b>{group}</b>: жаңа қатысушы, {name}",
      wishlist_needed: "<b>{group}</b>: вишлистке {budget} дейінгі кемінде бір сыйлық қос. Жеребе: {date}",
      wishlists_missing: "<b>{group}</b>: {names} вишлисті дайын емес. Жеребе: {date}",
      buy_soon: "<b>{group}</b>: сыйлық беру {date}, ал сыйлық әлі сатып алынған деп белгіленбеген",
      receive_check: "<b>{group}</b>: сыйлықты алдың ба? Сантамен чатта белгіле де, рахмет айт",
    },
    open: "Ашу",
    linked: "Дайын. Жеребе, жаңа хабарламалар және сыйлық беру күні туралы хабарландырулар осында келеді",
    howToLink: "Хабарландыру алу үшін қосымшаны аш: Профиль, Telegram хабарландырулары",
    taken: "Бұл Telegram басқа аккаунтқа байланған",
    stopped: "Хабарландырулар өшірілді. Профильде қайта қосуға болады",
    welcome: "Құпия Санта енді Telegram ішінде. Топ құр немесе шақырудағы кодпен қосыл",
    invited: "Сені Құпия Санта тобына шақырды. Қосылу үшін қосымшаны аш",
    openApp: "Құпия Сантаны ашу",
    loginAsk: "Құпия Сантаға кіру. Код <b>{code}</b>. Экрандағы код сол екенін тексеріп, растаңыз. Егер кіріп жатқан сен болмасаң, ештеңе баспа",
    loginButton: "Кіруді растау",
    loginDone: "Кіру расталды. Браузерге орал, ол өзі ашылады",
    loginExpired: "Кіру сілтемесінің мерзімі өтті. «Telegram арқылы кіру» батырмасын қайта бас",
  },
  en: {
    events: {
      draw_done: "<b>{group}</b>: the draw is done. Open the app and pull your slip",
      new_message: "<b>{group}</b>: new message in your Secret Santa chat",
      reminder: "<b>{group}</b>: a nudge from the organizer. Your gift isn't marked as bought yet",
      exchange_soon: "<b>{group}</b>: gift exchange on {date}. Make sure your gift is ready",
      member_joined: "<b>{group}</b>: {name} joined the group",
      wishlist_needed: "<b>{group}</b>: add at least one gift up to {budget} to your wishlist. Draw on {date}",
      wishlists_missing: "<b>{group}</b>: wishlist isn't ready for {names}. Draw on {date}",
      buy_soon: "<b>{group}</b>: exchange on {date}, and your gift isn't marked as bought yet",
      receive_check: "<b>{group}</b>: got your gift? Mark it in the Santa chat and say thanks",
    },
    open: "Open",
    linked: "Done. You'll get notifications here about the draw, new messages and exchange day",
    howToLink: "To get notifications, open the app: Profile, Telegram notifications",
    taken: "This Telegram is already linked to another account",
    stopped: "Notifications are off. You can turn them on again in your profile",
    welcome: "Secret Santa right inside Telegram. Create a group or join with a code from an invite",
    invited: "You're invited to a Secret Santa group. Open the app to join",
    openApp: "Open Secret Santa",
    loginAsk: "Sign in to Secret Santa. Code <b>{code}</b>. Check that your screen shows the same code and confirm. If this isn't you, don't tap anything",
    loginButton: "Confirm sign in",
    loginDone: "Signed in. Go back to your browser, it will open by itself",
    loginExpired: "This sign-in link has expired. Tap “Sign in with Telegram” again",
  },
};

const tags: Record<Locale, string> = { ru: "ru-RU", kk: "kk-KZ", en: "en-GB" };

export class NotificationTexts {
  static locale(value: string | null | undefined): Locale {
    return value === "kk" || value === "en" ? value : "ru";
  }

  event(event: NotificationEvent, locale: Locale): string {
    const at = "exchangeAt" in event ? event.exchangeAt : "drawAt" in event ? event.drawAt : null;
    const values: Record<string, string> = {
      group: event.groupName,
      date: at ? this.date(at, locale) : "",
      name: "memberName" in event ? event.memberName : "",
      names: "names" in event ? event.names.join(", ") : "",
      budget: "budget" in event ? this.money(event.budget, locale) : "",
    };
    return dictionaries[locale].events[event.kind].replace(/\{(\w+)\}/g, (_, key: string) => NotificationTexts.escape(values[key] ?? ""));
  }

  private money(amount: number, locale: Locale): string {
    return `${new Intl.NumberFormat(tags[locale]).format(amount).replace(/\u00a0|,/g, " ")} ₸`;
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
