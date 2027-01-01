// PROTOTYPE — throwaway. Bell / panel / arrival-toast variants for the wayfinder
// ticket "What the bell, notification panel and arrival toast look like".
// Append ?variant=A|B|C|D to any app page to mount it. Never merges to main.
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { Dialog, Popover } from "radix-ui";
import { toast } from "sonner";
import {
  Bell,
  CheckCheck,
  ChevronRight,
  Inbox,
  X,
  Zap,
} from "lucide-react";
import { cn, formatRelativeTime } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
  PROTOTYPE_CONTROL_CLASS as CONTROL,
  PrototypeSwitcher,
} from "~/components/ui/prototype-switcher";
import {
  arrivalPoolFor,
  initialItemsFor,
  olderItemsFor,
  type MockNotification,
  type PrototypeRole,
  type PrototypeVariant,
  type ReadOn,
} from "./mock-data";

export const PROTOTYPE_VARIANTS: {
  key: PrototypeVariant;
  name: string;
}[] = [
  { key: "A", name: "Sidebar popover" },
  { key: "B", name: "Top bar dropdown" },
  { key: "C", name: "Slide-over" },
  { key: "D", name: "Full page" },
];

export function getPrototypeVariant(
  raw: string | null
): PrototypeVariant | null {
  if (process.env.NODE_ENV === "production") return null;
  return PROTOTYPE_VARIANTS.find((v) => v.key === raw)?.key ?? null;
}

// ----------------------------------------------------------------- state

interface PrototypeState {
  variant: PrototypeVariant | null;
  items: MockNotification[];
  unread: number;
  readOn: ReadOn;
  hasMore: boolean;
  setReadOn: (next: ReadOn) => void;
  markAllRead: () => void;
  openItem: (item: MockNotification) => void;
  hoverIn: (id: string) => void;
  hoverOut: () => void;
  panelOpened: () => void;
  panelClosed: () => void;
  simulateArrival: (mode: "action" | "anywhere") => void;
  clearAll: () => void;
  reset: () => void;
  loadMore: () => void;
  withVariant: (link: string) => string;
}

const PrototypeContext = createContext<PrototypeState | null>(null);

export function usePrototype() {
  const value = useContext(PrototypeContext);
  if (!value) throw new Error("usePrototype must be used inside NotificationPrototypeProvider");
  return value;
}

const DAY_MS = 86_400_000;
type Timer = ReturnType<typeof setTimeout> | null;

function clearTimer(timer: { current: Timer }) {
  if (timer.current) {
    clearTimeout(timer.current);
    timer.current = null;
  }
}

export function NotificationPrototypeProvider({
  variant,
  role,
  isTeamAdmin,
  children,
}: {
  variant: PrototypeVariant | null;
  role: PrototypeRole;
  isTeamAdmin: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [items, setItems] = useState(() => initialItemsFor(role, isTeamAdmin));
  const [readOn, setReadOn] = useState<ReadOn>("click");
  const [hasMore, setHasMore] = useState(true);
  const arrivalIndex = useRef(0);
  const roleKey = useRef(`${role ?? "none"}:${isTeamAdmin}`);
  const panelTimer = useRef<Timer>(null);
  const hoverTimer = useRef<Timer>(null);

  // Switching person in the DevUI swaps in that person's mock Notifications.
  useEffect(() => {
    const key = `${role ?? "none"}:${isTeamAdmin}`;
    if (roleKey.current === key) return;
    roleKey.current = key;
    setItems(initialItemsFor(role, isTeamAdmin));
    setHasMore(true);
  }, [role, isTeamAdmin]);

  useEffect(
    () => () => {
      clearTimer(panelTimer);
      clearTimer(hoverTimer);
    },
    []
  );

  const unread = items.filter((item) => !item.read).length;

  function markRead(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    );
  }

  function markAllRead() {
    setItems((prev) =>
      prev.map((item) => (item.read ? item : { ...item, read: true }))
    );
  }

  function withVariant(link: string) {
    if (!variant) return link;
    const url = new URL(link, "http://prototype.local");
    url.searchParams.set("variant", variant);
    return url.pathname + url.search + url.hash;
  }

  function openItem(item: MockNotification) {
    markRead(item.id);
    navigate(withVariant(item.link));
  }

  // "open": everything is marked read shortly after the panel opens.
  function panelOpened() {
    clearTimer(panelTimer);
    if (readOn !== "open") return;
    panelTimer.current = setTimeout(markAllRead, 1500);
  }

  function panelClosed() {
    clearTimer(panelTimer);
  }

  // "hover": an item is marked read after the pointer rests on it.
  function hoverIn(id: string) {
    clearTimer(hoverTimer);
    if (readOn !== "hover") return;
    hoverTimer.current = setTimeout(() => markRead(id), 800);
  }

  function hoverOut() {
    clearTimer(hoverTimer);
  }

  function simulateArrival(mode: "action" | "anywhere") {
    const pool = arrivalPoolFor(role, isTeamAdmin);
    if (pool.length === 0) return;
    const template = pool[arrivalIndex.current % pool.length];
    arrivalIndex.current += 1;
    const item: MockNotification = {
      ...template,
      id: `arr-${arrivalIndex.current}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setItems((prev) => [item, ...prev]);
    const go = () => navigate(withVariant(item.link));

    if (mode === "anywhere") {
      // Clicking anywhere on the toast opens the Notification. sonner's built-in
      // toast has no onClick for the body, so this one is custom JSX.
      toast.custom(
        (id) => (
          <button
            type="button"
            onClick={() => {
              toast.dismiss(id);
              go();
            }}
            className="flex w-[356px] items-start gap-3 rounded-lg border bg-popover p-4 text-left text-popover-foreground shadow-lg"
          >
            <Bell className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {item.body}
              </span>
            </span>
          </button>
        ),
        { duration: 8000 }
      );
      return;
    }

    // Built-in sonner toast: neutral card (no richColors), bell icon, Open action.
    toast(item.title, {
      description: item.body,
      icon: <Bell className="size-4" />,
      duration: 8000,
      action: { label: "Open", onClick: go },
    });
  }

  function clearAll() {
    setItems([]);
    setHasMore(false);
  }

  function reset() {
    setItems(initialItemsFor(role, isTeamAdmin));
    setHasMore(true);
    arrivalIndex.current = 0;
  }

  function loadMore() {
    setItems((prev) => [...prev, ...olderItemsFor(role, isTeamAdmin)]);
    setHasMore(false);
  }

  const value: PrototypeState = {
    variant,
    items,
    unread,
    readOn,
    hasMore,
    setReadOn,
    markAllRead,
    openItem,
    hoverIn,
    hoverOut,
    panelOpened,
    panelClosed,
    simulateArrival,
    clearAll,
    reset,
    loadMore,
    withVariant,
  };

  return (
    <PrototypeContext.Provider value={value}>
      {children}
    </PrototypeContext.Provider>
  );
}

// ---------------------------------------------------------- shared pieces

export function badgeText(count: number) {
  return count > 9 ? "9+" : String(count);
}

export function MarkAllReadButton({
  onMarkAll,
  disabled,
  className,
}: {
  onMarkAll: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onMarkAll}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50",
        className
      )}
    >
      <CheckCheck className="size-3.5" />
      Mark all as read
    </button>
  );
}

export function EmptyState({ hint }: { hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="size-5" />
      </span>
      <p className="text-sm font-medium">You're all caught up</p>
      <p className="text-xs text-muted-foreground">
        {hint ?? "New notifications will show up here."}
      </p>
    </div>
  );
}

export function ItemRow({
  item,
  compact,
  onOpen,
  onHoverIn,
  onHoverOut,
}: {
  item: MockNotification;
  compact?: boolean;
  onOpen: () => void;
  onHoverIn: () => void;
  onHoverOut: () => void;
}) {
  const Icon = item.Icon;
  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={onHoverIn}
      onMouseLeave={onHoverOut}
      onFocus={onHoverIn}
      onBlur={onHoverOut}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none",
        !item.read && "bg-primary/5 dark:bg-primary/10"
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted",
          item.read ? "text-muted-foreground" : "text-foreground"
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 text-sm leading-5",
              compact ? "truncate" : "break-words",
              !item.read && "font-semibold"
            )}
          >
            {item.title}
          </span>
          <span
            className="shrink-0 text-xs leading-5 text-muted-foreground"
            suppressHydrationWarning
          >
            {formatRelativeTime(item.createdAt)}
          </span>
        </span>
        <span
          className={cn(
            "mt-0.5 block text-sm leading-5 text-muted-foreground",
            compact ? "truncate" : "line-clamp-2"
          )}
        >
          {item.body}
        </span>
      </span>
      <span className="flex w-2 shrink-0 justify-end pt-2" aria-hidden>
        {!item.read && <span className="block size-2 rounded-full bg-primary" />}
      </span>
    </button>
  );
}

function PanelHeader({
  unread,
  onMarkAll,
}: {
  unread: number;
  onMarkAll: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
      <div className="flex items-baseline gap-2">
        <h2 className="text-sm font-semibold">Notifications</h2>
        {unread > 0 && (
          <span className="text-xs text-muted-foreground">{unread} unread</span>
        )}
      </div>
      <MarkAllReadButton onMarkAll={onMarkAll} disabled={unread === 0} />
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}

function groupByDay(
  items: MockNotification[]
): [string, MockNotification[]][] {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterday = today - DAY_MS;
  const groups: [string, MockNotification[]][] = [];
  for (const item of items) {
    const time = new Date(item.createdAt).getTime();
    const label = time >= today ? "Today" : time >= yesterday ? "Yesterday" : "Earlier";
    const last = groups[groups.length - 1];
    if (last && last[0] === label) last[1].push(item);
    else groups.push([label, [item]]);
  }
  return groups;
}

const POPOVER_MOTION =
  "outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95";

// --------------------------------------- A: sidebar bell + popover (+ page)

function SidebarBellPopover() {
  const s = usePrototype();
  const [open, setOpen] = useState(false);
  const recent = s.items.slice(0, 8);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) s.panelOpened();
        else s.panelClosed();
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={
            s.unread ? `${s.unread} unread notifications` : "Notifications"
          }
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
        >
          <span className="relative">
            <Bell className="size-4" />
            {s.unread > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                {badgeText(s.unread)}
              </span>
            )}
          </span>
          Notifications
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="start"
          sideOffset={8}
          aria-label="Notifications"
          className={cn(
            "z-50 w-96 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg data-[side=right]:slide-in-from-left-2 data-[side=left]:slide-in-from-right-2",
            POPOVER_MOTION
          )}
        >
          <PanelHeader unread={s.unread} onMarkAll={s.markAllRead} />
          <div className="max-h-[60vh] overflow-y-auto">
            {recent.length === 0 ? (
              <EmptyState />
            ) : (
              recent.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  onOpen={() => s.openItem(item)}
                  onHoverIn={() => s.hoverIn(item.id)}
                  onHoverOut={s.hoverOut}
                />
              ))
            )}
          </div>
          <div className="border-t p-2">
            <Link
              to={s.withVariant("/prototype/notifications")}
              className="flex w-full items-center justify-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              View all notifications
              <ChevronRight className="size-3" />
            </Link>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// ------------------------------------------- B: new top bar + wide dropdown

const PAGE_TITLES: [RegExp, string][] = [
  [/^\/dashboard/, "Dashboard"],
  [/^\/instructor\/analytics/, "Analytics"],
  [/^\/instructor\/questions/, "Questions"],
  [/^\/instructor/, "My Courses"],
  [/^\/admin\/users/, "Manage Users"],
  [/^\/admin\/courses/, "Manage Courses"],
  [/^\/admin\/categories/, "Categories"],
  [/^\/admin\/refunds/, "Refund Requests"],
  [/^\/settings/, "Settings"],
  [/^\/team/, "Team"],
  [/^\/courses/, "Courses"],
  [/^\/prototype\/notifications/, "Notifications"],
];

function TopBarBellDropdown() {
  const s = usePrototype();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const unreadItems = s.items.filter((item) => !item.read);
  const earlier = s.items.filter((item) => item.read).slice(0, 6);
  const title =
    PAGE_TITLES.find(([pattern]) => pattern.test(location.pathname))?.[1] ??
    "Cadence";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-6 backdrop-blur">
      <span className="text-sm font-medium text-muted-foreground">{title}</span>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) s.panelOpened();
          else s.panelClosed();
        }}
      >
        <Popover.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={
              unreadItems.length
                ? `${unreadItems.length} unread notifications`
                : "Notifications"
            }
          >
            <Bell className="size-5" />
            {unreadItems.length > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                {badgeText(unreadItems.length)}
              </span>
            )}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={8}
            aria-label="Notifications"
            className={cn(
              "z-50 w-[440px] overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg data-[side=bottom]:slide-in-from-top-2",
              POPOVER_MOTION
            )}
          >
            <PanelHeader unread={s.unread} onMarkAll={s.markAllRead} />
            <div className="max-h-[70vh] overflow-y-auto">
              {s.items.length === 0 ? (
                <EmptyState />
              ) : (
                <>
                  {unreadItems.length > 0 && (
                    <section>
                      <SectionLabel>Unread</SectionLabel>
                      {unreadItems.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          compact
                          onOpen={() => s.openItem(item)}
                          onHoverIn={() => s.hoverIn(item.id)}
                          onHoverOut={s.hoverOut}
                        />
                      ))}
                    </section>
                  )}
                  {earlier.length > 0 && (
                    <section>
                      <SectionLabel>Earlier</SectionLabel>
                      {earlier.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          compact
                          onOpen={() => s.openItem(item)}
                          onHoverIn={() => s.hoverIn(item.id)}
                          onHoverOut={s.hoverOut}
                        />
                      ))}
                    </section>
                  )}
                </>
              )}
            </div>
            <p className="border-t px-4 py-2 text-center text-xs text-muted-foreground">
              Showing the latest {s.items.length}
            </p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </header>
  );
}

// --------------------------------- C: sidebar footer bell + slide-over panel

function FooterBellSlideOver() {
  const s = usePrototype();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"all" | "unread">("all");
  const visible =
    tab === "all" ? s.items : s.items.filter((item) => !item.read);
  const groups = groupByDay(visible);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) s.panelOpened();
        else s.panelClosed();
      }}
    >
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={
            s.unread ? `${s.unread} unread notifications` : "Notifications"
          }
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
        >
          <Bell className="size-4" />
          Notifications
          {s.unread > 0 && (
            <span className="ml-auto rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-4 text-primary-foreground">
              {badgeText(s.unread)}
            </span>
          )}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-label="Notifications"
          className="fixed inset-y-0 right-0 z-50 flex w-[440px] max-w-full flex-col border-l bg-background text-foreground shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=closed]:fade-out-0"
        >
          <Dialog.Title className="px-4 pt-4 text-base font-semibold">
            Notifications
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            {s.unread} unread notifications
          </Dialog.Description>
          <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-1">
            <span className="px-2 text-xs text-muted-foreground">
              {s.unread} unread
            </span>
            <div className="flex items-center gap-1">
              <MarkAllReadButton
                onMarkAll={s.markAllRead}
                disabled={s.unread === 0}
              />
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Close">
                  <X className="size-4" />
                </Button>
              </Dialog.Close>
            </div>
          </div>
          <Tabs
            value={tab}
            onValueChange={(next) => setTab(next === "unread" ? "unread" : "all")}
            className="px-4 pt-2"
          >
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unread">
                Unread{s.unread > 0 ? ` (${s.unread})` : ""}
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex-1 overflow-y-auto py-2">
            {visible.length === 0 ? (
              <EmptyState hint={tab === "unread" ? "Nothing unread." : undefined} />
            ) : (
              groups.map(([label, items]) => (
                <section key={label}>
                  <SectionLabel>{label}</SectionLabel>
                  {items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      onOpen={() => {
                        setOpen(false);
                        s.openItem(item);
                      }}
                      onHoverIn={() => s.hoverIn(item.id)}
                      onHoverOut={s.hoverOut}
                    />
                  ))}
                </section>
              ))
            )}
          </div>
          <div className="flex items-center justify-between border-t px-4 py-2">
            <span className="text-xs text-muted-foreground">
              {s.items.length} notifications
            </span>
            {s.hasMore && (
              <Button variant="ghost" size="xs" onClick={s.loadMore}>
                Load more
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// ------------------------------------------- D: sidebar link to a full page

function SidebarBellLink() {
  const s = usePrototype();
  return (
    <NavLink
      to={s.withVariant("/prototype/notifications")}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        )
      }
    >
      <Bell className="size-4" />
      Notifications
      {s.unread > 0 && (
        <span className="ml-auto rounded-full bg-sidebar-accent px-1.5 text-xs font-medium leading-5">
          {badgeText(s.unread)}
        </span>
      )}
    </NavLink>
  );
}

// --------------------------------------------------------- layout slots

export function PrototypeNavTop() {
  const { variant } = usePrototype();
  if (variant === "A") return <SidebarBellPopover />;
  if (variant === "D") return <SidebarBellLink />;
  return null;
}

export function PrototypeFooterTop() {
  const { variant } = usePrototype();
  if (variant === "C") return <FooterBellSlideOver />;
  return null;
}

export function PrototypeTopBar() {
  const { variant } = usePrototype();
  if (variant === "B") return <TopBarBellDropdown />;
  return null;
}

// ------------------------------------------------------------ switcher

function Controls() {
  const s = usePrototype();
  return (
    <div className="flex items-center gap-1">
      <span className="px-1 text-xs opacity-70">Read on</span>
      {(["click", "open", "hover"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => s.setReadOn(mode)}
          aria-pressed={s.readOn === mode}
          className={cn(CONTROL, s.readOn === mode && "bg-amber-400 text-neutral-900")}
        >
          {mode}
        </button>
      ))}
      <span className="mx-1 h-4 w-px bg-current opacity-30" />
      <button
        type="button"
        onClick={() => s.simulateArrival("action")}
        className={CONTROL}
        title="A Notification arrives: sonner toast with an Open button"
      >
        <Zap className="size-3" />
        Arrive
      </button>
      <button
        type="button"
        onClick={() => s.simulateArrival("anywhere")}
        className={CONTROL}
        title="A Notification arrives: clicking anywhere on the toast opens it"
      >
        <Zap className="size-3" />
        Arrive · anywhere
      </button>
      <button
        type="button"
        onClick={s.clearAll}
        className={CONTROL}
        title="Empty the list to see the empty state"
      >
        Clear
      </button>
      <button
        type="button"
        onClick={s.reset}
        className={CONTROL}
        title="Restore this person's mock Notifications"
      >
        Reset
      </button>
    </div>
  );
}

export function PrototypeLayer() {
  const s = usePrototype();
  if (!s.variant || process.env.NODE_ENV === "production") return null;
  return (
    <>
      <PrototypeSwitcher
        variants={PROTOTYPE_VARIANTS}
        current={s.variant}
        extras={<Controls />}
      />
      <p className="fixed bottom-14 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-neutral-900/80 px-3 py-0.5 font-mono text-[11px] text-neutral-50 dark:bg-neutral-100/80 dark:text-neutral-900">
        {s.items.length} items · {s.unread} unread · read on {s.readOn} ·
        unread: {s.items.filter((i) => !i.read).map((i) => i.id).join(" ") || "none"}
      </p>
    </>
  );
}
