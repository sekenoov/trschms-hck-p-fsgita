import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useMe, useTelegramSignIn } from "./api/hooks";
import { miniApp } from "./lib/telegram";
import { useI18n } from "./i18n/I18nProvider";
import { AuthScreen } from "./screens/AuthScreen";
import { CreateGroupScreen } from "./screens/CreateGroupScreen";
import { GroupScreen } from "./screens/group/GroupScreen";
import { GroupsScreen } from "./screens/GroupsScreen";
import { JoinScreen } from "./screens/JoinScreen";
import { NotificationsScreen } from "./screens/NotificationsScreen";
import { ProfileScreen } from "./screens/ProfileScreen";

const PENDING_INVITE = "pendingInvite";

function useLocaleFromProfile(locale: string | undefined) {
  const { i18n, setLocale } = useI18n();
  useEffect(() => {
    if (locale && locale !== i18n.locale) setLocale(locale as typeof i18n.locale);
  }, [locale]);
}

export function App() {
  const { data: me, isLoading } = useMe();
  const { i18n } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const telegram = useTelegramSignIn();
  const telegramWaiting = Boolean(miniApp) && !me && (telegram.isIdle || telegram.isPending);
  useLocaleFromProfile(me?.locale);

  useEffect(() => {
    if (!isLoading && !me && miniApp && telegram.isIdle) telegram.mutate({ initData: miniApp.initData });
  }, [isLoading, me, telegram]);

  useEffect(() => {
    const invite = location.pathname.match(/^\/join\/([A-Za-z0-9]+)/)?.[1];
    if (!me && invite) sessionStorage.setItem(PENDING_INVITE, invite);
    if (me) {
      const pending = sessionStorage.getItem(PENDING_INVITE);
      if (pending) {
        sessionStorage.removeItem(PENDING_INVITE);
        navigate(`/join/${pending}`, { replace: true });
      }
    }
  }, [me, location.pathname, navigate]);

  if (isLoading || telegramWaiting) return <div className="splash">{i18n.t("common.loading")}</div>;
  if (!me) return <AuthScreen />;

  return (
    <Routes>
      <Route path="/" element={<GroupsScreen />} />
      <Route path="/new" element={<CreateGroupScreen />} />
      <Route path="/join" element={<JoinScreen />} />
      <Route path="/join/:code" element={<JoinScreen />} />
      <Route path="/g/:id/*" element={<GroupScreen />} />
      <Route path="/profile" element={<ProfileScreen />} />
      <Route path="/notifications" element={<NotificationsScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
