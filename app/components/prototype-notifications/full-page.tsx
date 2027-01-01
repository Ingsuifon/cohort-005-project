// PROTOTYPE — throwaway. The full-page shape of the notification list, used by
// variant D and by "View all" in variant A. Never merges to main.
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
  EmptyState,
  ItemRow,
  MarkAllReadButton,
  usePrototype,
} from "./index";

export function PrototypeFullPage() {
  const s = usePrototype();
  const [tab, setTab] = useState<"all" | "unread">("all");

  if (!s.variant) {
    return (
      <div className="mx-auto max-w-3xl p-6 lg:p-8">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <p className="mt-2 text-muted-foreground">
          PROTOTYPE: add <code>?variant=A</code> or <code>?variant=D</code> to
          the URL.
        </p>
      </div>
    );
  }

  const visible =
    tab === "all" ? s.items : s.items.filter((item) => !item.read);

  return (
    <div className="mx-auto max-w-3xl p-6 lg:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {s.unread > 0 ? `${s.unread} unread` : "No unread notifications"}
          </p>
        </div>
        <MarkAllReadButton onMarkAll={s.markAllRead} disabled={s.unread === 0} />
      </div>
      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next === "unread" ? "unread" : "all")}
      >
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread{s.unread > 0 ? ` (${s.unread})` : ""}
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-4 divide-y rounded-xl border bg-card">
        {visible.length === 0 ? (
          <EmptyState hint={tab === "unread" ? "Nothing unread." : undefined} />
        ) : (
          visible.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              onOpen={() => s.openItem(item)}
              onHoverIn={() => s.hoverIn(item.id)}
              onHoverOut={s.hoverOut}
            />
          ))
        )}
        {s.hasMore && tab === "all" && (
          <div className="p-3 text-center">
            <Button variant="ghost" size="sm" onClick={s.loadMore}>
              Load more
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
