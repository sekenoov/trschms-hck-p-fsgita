import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "./Icon";

export interface DockItem {
  to: string;
  icon: IconName;
  label: string;
  badge?: number;
  end?: boolean;
}

export function Dock({ items, label }: { items: DockItem[]; label: string }) {
  return (
    <nav className="dock" aria-label={label} data-catch-snow>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `dock__item ${isActive ? "dock__item--on" : ""}`}>
          <span className="dock__icon">
            <Icon name={item.icon} size={24} />
            {Boolean(item.badge) && <span className="dock__badge tabular">{item.badge! > 99 ? "99+" : item.badge}</span>}
          </span>
          <span className="dock__label">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
