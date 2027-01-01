// PROTOTYPE — throwaway mock data for the notification UI prototype
// (wayfinder ticket "What the bell, notification panel and arrival toast look like").
//
// The Notification Kinds, copy and links here are ILLUSTRATIVE. The real catalog
// is decided in "Notifications Students receive", "Notifications Instructors
// receive" and "Notifications Platform Admins and Team Admins receive".
import {
  Bell,
  CircleCheck,
  CircleX,
  GraduationCap,
  MessageCircleQuestion,
  MessageSquare,
  Receipt,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { UserRole } from "~/db/schema";

export type PrototypeVariant = "A" | "B" | "C" | "D";
export type ReadOn = "click" | "open" | "hover";
export type PrototypeRole = UserRole | null;

export interface MockNotification {
  id: string;
  // Illustrative Notification Kind id, named after the event.
  kind: string;
  Icon: LucideIcon;
  title: string;
  body: string;
  link: string;
  createdAt: string;
  read: boolean;
}

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

function ago(ms: number) {
  return new Date(Date.now() - ms).toISOString();
}

const KIND_ICONS: Record<string, LucideIcon> = {
  "refund-request-raised": Receipt,
  "refund-request-approved": CircleCheck,
  "refund-request-declined": CircleX,
  "comment-replied": MessageSquare,
  "lesson-commented": MessageSquare,
  "question-asked": MessageCircleQuestion,
  "course-published": GraduationCap,
  "lesson-completed": CircleCheck,
  "quiz-submitted": MessageCircleQuestion,
  "seat-claimed": UsersRound,
  "team-licence-purchased": UsersRound,
};

function mk(
  id: string,
  kind: string,
  title: string,
  body: string,
  link: string,
  createdAt: string,
  read: boolean
): MockNotification {
  return { id, kind, Icon: KIND_ICONS[kind] ?? Bell, title, body, link, createdAt, read };
}

// ---------------------------------------------------------------- Student

function studentItems(isTeamAdmin: boolean): MockNotification[] {
  const team: MockNotification[] = isTeamAdmin
    ? [
        mk(
          "t1",
          "seat-claimed",
          "Emma Wilson claimed a seat on TypeScript with React",
          "7 of 10 seats on your Team Licence are now claimed.",
          "/team",
          ago(12 * MINUTE),
          false
        ),
        mk(
          "t2",
          "refund-request-approved",
          "Your Team Licence refund was approved",
          "Error Handling Patterns — its Unclaimed Seats can no longer be claimed.",
          "/team",
          ago(2 * DAY),
          true
        ),
      ]
    : [];

  return [
    ...team,
    mk(
      "s2",
      "comment-replied",
      "Sarah Chen replied to your comment on Utility Types",
      "“Good catch — the starter repo is fixed. Try Partial there instead of…”",
      "/courses/introduction-to-typescript/lessons/12",
      ago(5 * HOUR),
      false
    ),
    mk(
      "s1",
      "refund-request-declined",
      "Your refund request was declined",
      "Introduction to TypeScript — Alex Rivera: “You've watched 4h 12m of the course, past the Watch Limit…”",
      "/dashboard",
      ago(3 * DAY + 5 * HOUR),
      true
    ),
    mk(
      "s3",
      "refund-request-approved",
      "Your refund was approved",
      "Introduction to TypeScript — the money is on its way back to the card you paid with.",
      "/dashboard",
      ago(4 * DAY),
      true
    ),
    mk(
      "s4",
      "comment-replied",
      "James Park replied to your comment on What is TypeScript?",
      "“I hit the same error — it was the target in my tsconfig.”",
      "/courses/introduction-to-typescript/lessons/1",
      ago(6 * DAY),
      true
    ),
  ];
}

// -------------------------------------------------------------- Instructor

function instructorItems(): MockNotification[] {
  return [
    mk(
      "i1",
      "lesson-commented",
      "Liam Thompson commented on Utility Types",
      "“Wait, doesn't Pick do the same thing here? When would I reach for Omit instead…”",
      "/instructor/1/lessons/12",
      ago(4 * MINUTE),
      false
    ),
    mk(
      "i2",
      "quiz-submitted",
      "Olivia Martinez submitted the quiz for Primitive Types",
      "Score 8 of 10. Two answers are worth a look.",
      "/instructor/1/lessons/2/quiz",
      ago(47 * MINUTE),
      false
    ),
    mk(
      "i3",
      "question-asked",
      "Sophia Davis asked about Type Guards and Narrowing",
      "“Could you show the same example with a discriminated union instead?”",
      "/instructor/questions",
      ago(7 * HOUR),
      false
    ),
    mk(
      "i4",
      "course-published",
      "Introduction to TypeScript is now published",
      "Alex Rivera changed the status from draft to published.",
      "/instructor/1",
      ago(1 * DAY),
      true
    ),
    mk(
      "i5",
      "lesson-completed",
      "James Park completed What is TypeScript?",
      "That's 31 completions this week.",
      "/instructor/1/lessons/1",
      ago(2 * DAY),
      true
    ),
    mk(
      "i6",
      "lesson-commented",
      "Emma Wilson commented on Template Literal Types",
      "“The route-builder example blew my mind. Can it infer the params too?”",
      "/instructor/1/lessons/20",
      ago(6 * DAY),
      true
    ),
  ];
}

// ---------------------------------------------------------- Platform Admin

function adminItems(): MockNotification[] {
  return [
    mk(
      "a1",
      "refund-request-raised",
      "Liam Thompson raised a Refund Request",
      "Introduction to TypeScript — “I bought this by mistake, I meant to get the React…”",
      "/admin/refunds?request=3",
      ago(2 * MINUTE),
      false
    ),
    mk(
      "a2",
      "refund-request-raised",
      "James Park raised a Refund Request",
      "Error Handling Patterns — “The audio cuts out from lesson 4 onwards, so I can't…”",
      "/admin/refunds?request=2",
      ago(1 * HOUR),
      false
    ),
    mk(
      "a3",
      "team-licence-purchased",
      "Emma Wilson bought a Team Licence",
      "Introduction to TypeScript, 10 seats.",
      "/admin/users",
      ago(9 * HOUR),
      true
    ),
    mk(
      "a4",
      "refund-request-raised",
      "Olivia Martinez raised a Refund Request",
      "Introduction to TypeScript — “Watched 2h 05m, well under the Watch Limit. It wasn't…”",
      "/admin/refunds?request=1",
      ago(2 * DAY),
      true
    ),
  ];
}

// ------------------------------------------------------------------ pools

export function initialItemsFor(
  role: PrototypeRole,
  isTeamAdmin: boolean
): MockNotification[] {
  if (role === UserRole.Student) return studentItems(isTeamAdmin);
  if (role === UserRole.Instructor) return instructorItems();
  if (role === UserRole.Admin) return adminItems();
  return [];
}

/** Unread templates cycled through by the "Arrive" control. */
export function arrivalPoolFor(
  role: PrototypeRole,
  isTeamAdmin: boolean
): Omit<MockNotification, "createdAt" | "read">[] {
  if (role === UserRole.Student) {
    return [
      mk(
        "arr-s1",
        "comment-replied",
        "Marcus Johnson replied to your comment on Mapped Types",
        "“Right — keyof only picks the public keys, so the branded ones drop out…”",
        "/courses/introduction-to-typescript/lessons/18",
        "",
        false
      ),
      ...(isTeamAdmin
        ? [
            mk(
              "arr-t1",
              "seat-claimed",
              "Sophia Davis claimed a seat on TypeScript with React",
              "8 of 10 seats on your Team Licence are now claimed.",
              "/team",
              "",
              false
            ),
          ]
        : []),
    ];
  }
  if (role === UserRole.Instructor) {
    return [
      mk(
        "arr-i1",
        "lesson-commented",
        "Sophia Davis commented on Discriminated Unions",
        "“The never check at the end is clever — does that scale to ten variants?”",
        "/instructor/1/lessons/16",
        "",
        false
      ),
    ];
  }
  if (role === UserRole.Admin) {
    return [
      mk(
        "arr-a1",
        "refund-request-raised",
        "Sophia Davis raised a Refund Request",
        "TypeScript with React — “I finished it in two days and it wasn't what I…”",
        "/admin/refunds?request=4",
        "",
        false
      ),
    ];
  }
  return [];
}

/** Read items well past the first screen, appended by "Load more". */
export function olderItemsFor(
  role: PrototypeRole,
  isTeamAdmin: boolean
): MockNotification[] {
  const base = initialItemsFor(role, isTeamAdmin);
  return base.slice(0, 3).map((item, i) => ({
    ...item,
    id: `old-${item.id}`,
    read: true,
    createdAt: ago((14 + i * 21) * DAY),
  }));
}
