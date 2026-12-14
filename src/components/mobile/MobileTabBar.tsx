import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { canSeeAdminNavPath } from "@/lib/adminPermissions";
import { primaryNav, secondaryNav, moreItem, type RoleKey } from "@/config/mobileNav";
import MobileMoreDrawer from "./MobileMoreDrawer";

interface Props {
  role: RoleKey;
}

const MobileTabBar = ({ role }: Props) => {
  const { pathname } = useLocation();
  const { roles, adminAccess, adminAccessStatus } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const canSee = (path: string) => role !== "admin" || canSeeAdminNavPath(path, adminAccess, adminAccessStatus, roles.includes("admin"));
  const items = (primaryNav[role] ?? []).filter((item) => canSee(item.path));
  const hasSecondary = role !== "admin" || (secondaryNav[role] ?? []).some((item) => canSee(item.path));
  const allItems = [...items, ...(hasSecondary ? [moreItem] : [])];

  return (
    <>
      <nav
        dir="rtl"
        className="fixed bottom-0 inset-x-0 z-50 lg:hidden pb-[env(safe-area-inset-bottom)]"
      >
        {/* Neon top divider */}
        <div className="h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent shadow-[0_0_12px_hsl(0_85%_50%/0.7)]" />

        <div className="relative bg-background/85 backdrop-blur-2xl border-t border-border/40">
          {/* Ambient glow */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-primary/[0.06] to-transparent" />

          <ul className="relative grid grid-cols-5 px-1">
            {allItems.map((item) => {
              const isMore = item.path === "__more__";
              const isActive = isMore
                ? drawerOpen
                : pathname === item.path ||
                  (item.path !== "/" && pathname.startsWith(item.path + "/"));

              const Icon = item.icon;
              const content = (
                <button
                  type="button"
                  onClick={isMore ? () => setDrawerOpen(true) : undefined}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 py-2.5 w-full transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tabBarActive"
                      className="absolute -top-px left-1/2 -translate-x-1/2 h-[3px] w-10 rounded-full bg-primary"
                      style={{ boxShadow: "0 0 10px hsl(0 85% 50% / 0.9)" }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  )}
                  <div
                    className={cn(
                      "flex items-center justify-center h-9 w-9 rounded-xl transition-all",
                      isActive && "bg-primary/15 shadow-[0_0_18px_hsl(0_85%_50%/0.35)]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-5 w-5 transition-transform",
                        isActive && "drop-shadow-[0_0_6px_hsl(0_85%_50%/0.9)] scale-110"
                      )}
                    />
                  </div>
                  <span className={cn("text-[10px] font-medium leading-none", isActive && "font-bold")}>
                    {item.label}
                  </span>
                </button>
              );

              return (
                <li key={item.path} className="flex">
                  {isMore ? content : <Link to={item.path} className="flex-1 flex">{content}</Link>}
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <MobileMoreDrawer role={role} open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
};

export default MobileTabBar;
