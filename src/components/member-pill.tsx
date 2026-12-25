import type { CSSProperties } from "react";
import type { Member } from "@/calendar/types";
import { useMessages } from "./messages-context";

export function memberStyle(member: Member | undefined): CSSProperties {
  return { "--member": member?.color ?? "var(--muted)" } as CSSProperties;
}

export function MemberPill({ member }: { member: Member | undefined }) {
  const messages = useMessages();
  return (
    <span className="member-pill" style={memberStyle(member)}>
      {member?.name ?? messages.formerMember}
    </span>
  );
}
