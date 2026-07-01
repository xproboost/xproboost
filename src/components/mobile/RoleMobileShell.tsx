import { ReactNode } from "react";
import MobileTabBar from "@/components/mobile/MobileTabBar";
import type { RoleKey } from "@/config/mobileNav";

/**
 * Lightweight wrapper for pages that don't use a full sidebar layout
 * (like client pages). Adds bottom padding on mobile so the tab bar
 * never covers page content, and mounts the tab bar itself.
 */
const RoleMobileShell = ({ role, children }: { role: RoleKey; children: ReactNode }) => (
  <>
    <div className="pb-24 lg:pb-0 min-h-screen">{children}</div>
    <MobileTabBar role={role} />
  </>
);

export default RoleMobileShell;
