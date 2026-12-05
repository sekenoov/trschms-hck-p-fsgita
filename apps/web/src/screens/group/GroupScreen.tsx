import { useMemo } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { useGroup, useMe } from "../../api/hooks";
import { useI18n } from "../../i18n/I18nProvider";
import { ChatList } from "./ChatList";
import { ChatThread } from "./ChatThread";
import { EditGroupScreen } from "./EditGroupScreen";
import { ExchangeTab } from "./ExchangeTab";
import { GroupProvider, GroupView } from "./group-view";
import { GroupTab } from "./GroupTab";
import { RecipientScreen } from "./RecipientScreen";
import { WishlistTab } from "./WishlistTab";

export function GroupScreen() {
  const { i18n } = useI18n();
  const { id = "" } = useParams();
  const { data: me } = useMe();
  const { data: group, error } = useGroup(id);
  const view = useMemo(() => (group && me ? new GroupView(group, me) : null), [group, me]);

  if (error) return <Navigate to="/" replace />;
  if (!view) return <div className="splash">{i18n.t("common.loading")}</div>;

  return (
    <GroupProvider value={view}>
      <Routes>
        <Route index element={<ExchangeTab />} />
        <Route path="recipient" element={<RecipientScreen />} />
        <Route path="chat" element={<ChatList />} />
        <Route path="chat/:with" element={<ChatThread />} />
        <Route path="wishlist" element={<WishlistTab />} />
        <Route path="group" element={<GroupTab />} />
        <Route path="edit" element={<EditGroupScreen />} />
        <Route path="*" element={<Navigate to={view.path()} replace />} />
      </Routes>
    </GroupProvider>
  );
}
