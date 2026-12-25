import { addDays, type DateKey } from "@/calendar/dates";
import type { EventDetails, Member } from "@/calendar/types";
import { Auth } from "./auth";
import { EventService } from "./event-service";
import type { FamilyMember } from "./family";
import type { Storage } from "./storage";

export const DEMO_PASSWORD = "demo-orbit";

type Example = Pick<EventDetails, "ownerId" | "title"> & Partial<EventDetails> & { inDays: number };

const EXAMPLES: Example[] = [
  { inDays: 0, ownerId: "emma", title: "Dentist", time: "09:30", note: "Bring the insurance card" },
  { inDays: 0, ownerId: "leo", title: "Football practice", time: "16:00", repeat: weekly() },
  { inDays: 1, ownerId: "noah", title: "Early shift", time: "06:00", repeat: { ...weekly(), unit: "day", cycle: { on: 5, off: 2 } } },
  { inDays: 1, ownerId: "mia", title: "Piano lesson", time: "15:00", repeat: { ...weekly(), interval: 2 } },
  { inDays: 3, ownerId: "emma", title: "Surprise party for Noah", isPrivate: true },
  { inDays: 4, ownerId: "mia", title: "School trip", note: "Lunch box and rain jacket" },
  { inDays: 6, ownerId: "noah", title: "Car inspection", time: "11:15" },
  { inDays: 9, ownerId: "leo", title: "Library books are due" },
];

function weekly() {
  return { unit: "week", interval: 1, until: null, cycle: null } as const;
}

export async function seedDemo({ store, files }: Storage, family: FamilyMember[], today: DateKey): Promise<void> {
  const auth = new Auth(store, family);
  const events = new EventService(store, files, today);

  await Promise.all(family.map((member) => auth.setPassword(member.id, DEMO_PASSWORD)));
  for (const { inDays, ...example } of EXAMPLES) {
    const details = { time: "", note: "", isPrivate: false, repeat: null, ...example, date: addDays(today, inDays) };
    await events.create(details, family.find((member) => member.id === example.ownerId) as Member);
  }
}
