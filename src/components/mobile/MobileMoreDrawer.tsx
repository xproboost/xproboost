import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import CurrencyToggle from "@/components/CurrencyToggle";
import { cn } from "@/lib/utils";
import { canSeeAdminNavPath } from "@/lib/adminPermissions";
import { primaryNav, secondaryNav, type RoleKey } from "@/config/mobileNav";
import xproLogo from "@/assets/xpro-logo.png";

interface Props {
  role: RoleKey;
  open: boolean;
  onClose: () => void;
}

const MobileMoreDrawer = ({ role, open, onClose }: Props) => {
  const { signOut, roles, adminAccess, adminAccessStatus } = useAuth();
  const { pathname } = useLocation();
  const canSee = (path: string) => role !== "admin" || canSeeAdminNavPath(path, adminAccess, adminAccessStatus, roles.includes("admin"));
  const all = [...(primaryNav[role] ?? []), ...(secondaryNav[role] ?? [])].filter((item) => canSee(item.path));

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-md lg:hidden"
            onClick={onClose}
          />
          <motion.aside
            dir="rtl"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-[70] max-h-[85vh] rounded-t-3xl border-t border-primary/30 bg-card shadow-[0_-20px_60px_-10px_hsl(0_85%_50%/0.4)] lg:hidden overflow-hidden flex flex-col"
          >
            {/* Grab handle */}
            <div className="pt-3 pb-1 flex justify-center">
              <div className="h-1.5 w-12 rounded-full bg-muted-foreground/30" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-1 pb-3 border-b border-border/40">
              <div className="flex items-center gap-3">
                <img src={xproLogo} alt="XproBOOST" className="h-9 w-auto" />
                <CurrencyToggle />
              </div>
              <Button variant="ghost" size="icon" onClick={onClose}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Grid of items */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {all.map((item) => {
                  const isActive = pathname === item.path;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.path + item.label}
                      to={item.path}
                      onClick={onClose}
                      className={cn(
                        "group flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all",
                        "hover:border-primary/60 hover:bg-primary/5 hover:-translate-y-0.5",
                        isActive
                          ? "border-primary/70 bg-primary/10 shadow-[0_0_20px_hsl(0_85%_50%/0.3)]"
                          : "border-border/50 bg-background/40"
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-11 w-11 items-center justify-center rounded-xl transition-all",
                          isActive
                            ? "bg-primary/20 text-primary"
                            : "bg-muted/50 text-foreground group-hover:bg-primary/10 group-hover:text-primary"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-[11px] font-medium leading-tight line-clamp-2">
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-border/40 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <Button
                variant="outline"
                className="w-full gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => {
                  onClose();
                  signOut();
                }}
              >
                <LogOut className="h-4 w-4" />
                تسجيل الخروج
              </Button>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

export default MobileMoreDrawer;
