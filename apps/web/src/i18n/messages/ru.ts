export const ru = {
  "app.name": "Тайный Санта",
  "app.tagline": "Тянем бумажки онлайн. Кто кому дарит, знает только даритель",

  "common.back": "Назад",
  "common.save": "Сохранить",
  "common.cancel": "Отмена",
  "common.continue": "Продолжить",
  "common.loading": "Загружаем",
  "common.error": "Что-то пошло не так. Попробуй ещё раз",
  "common.tenge": "{amount} ₸",

  "time.days": "дней",
  "time.hours": "часов",
  "time.minutes": "минут",
  "time.seconds": "секунд",
  "time.left": "Осталось {d} дн. {h} ч.",

  "auth.signIn": "Войти",
  "auth.signUp": "Создать аккаунт",
  "auth.email": "Почта",
  "auth.password": "Пароль",
  "auth.passwordHint": "Минимум 8 символов",
  "auth.name": "Как тебя зовут",
  "auth.toSignUp": "Нет аккаунта? Создай",
  "auth.toSignIn": "Уже есть аккаунт? Войди",
  "auth.telegram": "Войти через Telegram",
  "auth.or": "или",

  "error.UNAUTHORIZED": "Неверная почта или пароль",
  "error.EMAIL_TAKEN": "Эта почта уже занята",
  "error.VALIDATION": "Проверь поля",
  "error.INVITE_NOT_FOUND": "Такого кода нет",
  "error.GROUP_DRAWN": "Жеребьёвка уже прошла, вступить нельзя",
  "error.EXCHANGE_BEFORE_DRAW": "Вручение должно быть позже жеребьёвки",

  "groups.title": "Мои группы",
  "groups.empty": "Пока ни одной группы. Создай свою или вступи по коду",
  "groups.create": "Создать группу",
  "groups.join": "Вступить по коду",
  "groups.members": { one: "{count} участник", few: "{count} участника", many: "{count} участников", other: "{count} участника" },
  "groups.budget": "до {amount}",
  "groups.status.open": "Ждём жеребьёвку",
  "groups.status.drawn": "Жеребьёвка прошла",
  "groups.status.revealed": "Пары открыты",
  "groups.youOrganize": "Ты организатор",

  "create.title": "Новая группа",
  "create.name": "Название",
  "create.namePlaceholder": "Например, Отдел продаж",
  "create.budget": "Бюджет на подарок, ₸",
  "create.drawAt": "Жеребьёвка",
  "create.exchangeAt": "Вручение",
  "create.reveal": "Открыть пары в день вручения",
  "create.submit": "Создать",

  "join.title": "Вступить в группу",
  "join.code": "Код из приглашения",
  "join.submit": "Вступить",
  "join.invitedTo": "Тебя зовут в группу",

  "profile.name": "Имя",
  "profile.deleteYes": "Удалить навсегда",
  "santa.moroz": "Дед Мороз",
  "santa.hood": "Незнакомец в капюшоне",
  "santa.mitten": "Варежка",
  "santa.bauble": "Ёлочный шар",
  "santa.hat": "Шапка",
  "santa.house": "Домик",
  "profile.title": "Профиль",
  "profile.language": "Язык",
  "profile.santaAvatar": "Твоя картинка Санты",
  "profile.santaAvatarHint": "Её видит твой получатель в чате",
  "profile.logout": "Выйти",
  "profile.delete": "Удалить аккаунт",
  "profile.deleteConfirm": "Аккаунт и данные удалятся навсегда. Если жеребьёвка прошла, твой получатель достанется твоему Санте",
} as const satisfies Record<string, string | Plural>;

export interface Plural {
  one: string;
  few?: string;
  many?: string;
  other: string;
}

export type MessageKey = keyof typeof ru;

export type Messages = Record<MessageKey, string | Plural>;
