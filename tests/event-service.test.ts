import { beforeEach, describe, expect, it } from "vitest";
import { MAX_FILE_SIZE } from "@/calendar/limits";
import { EventService, toPublicEvent } from "@/server/event-service";
import { MemoryFileStorage } from "@/server/file-storage";
import { MemoryStore } from "@/server/memory-store";
import { details, emma, noah } from "./helpers";

const TODAY = "2027-01-05";
const daily = { unit: "day", interval: 1, until: null, cycle: null } as const;
const upload = { name: "scan.pdf", type: "application/pdf", bytes: Buffer.from("secret content") };

let store: MemoryStore;
let files: MemoryFileStorage;
let service: EventService;

beforeEach(() => {
  store = new MemoryStore();
  files = new MemoryFileStorage();
  service = new EventService(store, files, TODAY);
});

describe("EventService", () => {
  it("records who changed what", async () => {
    const created = await service.create(details(), emma);
    const updated = await service.update(created.id, created.version, details({ time: "09:30" }), noah);

    expect(updated.history).toMatchObject([
      { action: "created", memberId: "emma" },
      { action: "updated", memberId: "noah", changes: [{ field: "time", before: "", after: "09:30" }] },
    ]);
  });

  it("does not record a change when nothing changed", async () => {
    const created = await service.create(details(), emma);
    expect(await service.update(created.id, created.version, details(), emma)).toEqual(created);
  });

  it("keeps all events when many people save at the same time", async () => {
    await Promise.all(Array.from({ length: 20 }, () => service.create(details(), emma)));
    expect(await service.listAll()).toHaveLength(20);
  });

  it("refuses to overwrite a change made by someone else", async () => {
    const { id, version } = await service.create(details(), emma);
    await service.update(id, version, details({ title: "Doctor" }), noah);
    await expect(service.update(id, version, details({ title: "Hairdresser" }), emma)).rejects.toThrow("changedByOthers");
  });

  it("lets only one of two simultaneous changes win", async () => {
    const { id, version } = await service.create(details(), emma);
    const results = await Promise.allSettled([
      service.update(id, version, details({ title: "First" }), emma),
      service.update(id, version, details({ title: "Second" }), noah),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("moves deleted events to the archive", async () => {
    const { id } = await service.create(details(), emma);
    await service.delete(id, noah);

    expect(await service.list(emma)).toEqual([]);
    const [deleted] = await service.listDeleted(emma);
    expect(deleted?.deletedAt).toBeTruthy();
    expect(deleted?.history.at(-1)).toMatchObject({ action: "deleted", memberId: "noah" });
  });

  it("hides private events from everybody else", async () => {
    const { id, version } = await service.create(details({ isPrivate: true }), emma);
    const withFile = await service.addFile(id, upload, emma);

    expect(await service.list(noah)).toEqual([]);
    await expect(service.update(id, version, details(), noah)).rejects.toThrow("notFound");
    await expect(service.delete(id, noah)).rejects.toThrow("notFound");
    await expect(service.readFile(id, withFile.files[0]?.id ?? "", noah)).rejects.toThrow("notFound");

    await service.delete(id, emma);
    expect(await service.listDeleted(noah)).toEqual([]);
    expect(await service.listDeleted(emma)).toHaveLength(1);
  });

  it("does not reveal the private past of an event that becomes public", async () => {
    const { id } = await service.create(details({ isPrivate: true, title: "Surprise party" }), emma);
    const withFile = await service.addFile(id, upload, emma);
    const { version } = await service.removeFile(id, withFile.files[0]?.id ?? "", emma);
    await service.update(id, version, details({ title: "Dinner" }), emma);

    const [visible] = await service.list(noah);
    expect(visible?.title).toBe("Dinner");
    expect(JSON.stringify(visible)).not.toMatch(/Surprise|scan\.pdf/);
  });

  it("does not let anybody hide an event that somebody else created", async () => {
    const { id, version } = await service.create(details(), emma);
    const takenOver = await service.update(id, version, details({ ownerId: "noah" }), noah);
    const hidden = details({ ownerId: "noah", isPrivate: true });
    await expect(service.update(id, takenOver.version, hidden, noah)).rejects.toThrow("invalidInput");
  });

  describe("closed days", () => {
    it("rejects new events in the past", async () => {
      await expect(service.create(details({ date: "2027-01-04" }), emma)).rejects.toThrow("dateClosed");
      await expect(service.create(details({ date: TODAY }), emma)).resolves.toBeTruthy();
    });

    it("protects single events but keeps repeating ones editable", async () => {
      const single = await service.create(details(), emma);
      const repeating = await service.create(details({ repeat: daily }), emma);
      const later = new EventService(store, files, "2027-01-20");

      await expect(later.delete(single.id, emma)).rejects.toThrow("dateClosed");
      const change = details({ repeat: daily, title: "Check-up" });
      const updated = await later.update(repeating.id, repeating.version, change, emma);
      await expect(later.update(repeating.id, updated.version, details(), emma)).rejects.toThrow("repeatNeedsEnd");
    });
  });

  it("removes a single day of a repeating event", async () => {
    const { id } = await service.create(details({ repeat: daily }), emma);
    expect((await service.skipOccurrence(id, "2027-01-12", emma)).skippedDates).toEqual(["2027-01-12"]);
    await expect(service.skipOccurrence(id, "2027-01-12", emma)).rejects.toThrow("notFound");
    await expect(service.skipOccurrence(id, "2027-01-01", emma)).rejects.toThrow("notFound");
  });

  describe("files", () => {
    it("returns the original content and stores it encrypted", async () => {
      const { id } = await service.create(details(), emma);
      const [file] = (await service.addFile(id, upload, emma)).files;

      expect((await service.readFile(id, file?.id ?? "", noah)).bytes).toEqual(upload.bytes);
      expect((await files.load(file?.location ?? "")).includes("secret")).toBe(false);
    });

    it("never sends storage details to the browser", async () => {
      const { id } = await service.create(details(), emma);
      const event = toPublicEvent(await service.addFile(id, upload, emma));
      expect(Object.keys(event.files[0] ?? {}).sort()).toEqual(["id", "name", "size", "type"]);
    });

    it("keeps removed files readable", async () => {
      const { id } = await service.create(details(), emma);
      const fileId = (await service.addFile(id, upload, emma)).files[0]?.id ?? "";
      const event = await service.removeFile(id, fileId, emma);

      expect(event.files).toEqual([]);
      expect((await service.readFile(id, fileId, emma)).bytes).toEqual(upload.bytes);
    });

    it("limits size, type and number", async () => {
      const { id } = await service.create(details(), emma);
      const tooLarge = { ...upload, bytes: Buffer.alloc(MAX_FILE_SIZE + 1) };
      await expect(service.addFile(id, tooLarge, emma)).rejects.toThrow("fileTooLarge");
      await expect(service.addFile(id, { ...upload, type: "text/html" }, emma)).rejects.toThrow("fileTypeNotAllowed");

      for (let count = 0; count < 4; count += 1) await service.addFile(id, upload, emma);
      await expect(service.addFile(id, upload, emma)).rejects.toThrow("tooManyFiles");
    });
  });
});
