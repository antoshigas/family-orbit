import type { EventDetails } from "@/calendar/types";
import type { FamilyMember } from "@/server/family";

export const emma: FamilyMember = { id: "emma", name: "Emma", color: "#ff7ab6", telegramChatId: null };
export const noah: FamilyMember = { id: "noah", name: "Noah", color: "#65f3d0", telegramChatId: "noah-chat" };
export const family = [emma, noah];

export function details(overrides: Partial<EventDetails> = {}): EventDetails {
  return {
    date: "2027-01-10",
    time: "",
    ownerId: "emma",
    title: "Dentist",
    note: "",
    isPrivate: false,
    repeat: null,
    ...overrides,
  };
}
