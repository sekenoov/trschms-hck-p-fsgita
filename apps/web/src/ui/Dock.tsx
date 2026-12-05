import { NavLink } from "react-router-dom";
import { Icon, type IconName } from "./Icon";

export interface DockItem {
  to: string;
  icon: IconName;
  label: string;
  badge?: boolean;
  end?: boolean;
}

export function Dock({ items, label }: { items: DockItem[]; label: string }) {
  return (
    <nav className="dock" aria-label={label} data-catch-snow>
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `dock__item ${isActive ? "dock__item--on" : ""}`} aria-label={item.label}>
          {({ isActive }) => (
            <>
              <Icon name={item.icon} />
              {isActive && <span>{item.label}</span>}
              {item.badge && !isActive && <span className="ibtn__dot" />}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
