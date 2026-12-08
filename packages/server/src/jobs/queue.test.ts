import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  handlers: {} as Record<string, (job: any) => Promise<void>>,
  schedule: vi.fn(),
  email: vi.fn(), compliance: vi.fn(), expiry: vi.fn(), reminders: vi.fn(), streak: vi.fn(),
}));
vi.mock("bullmq", () => ({
  Queue: class {
    constructor(public name: string) { if (name.includes(":")) throw new Error("Queue names cannot contain colons"); }
    upsertJobScheduler = mocks.schedule;
    close = vi.fn();
  },
  Worker: class {
    constructor(public name: string, handler: (job: any) => Promise<void>) { mocks.handlers[name] = handler; }
    on = vi.fn(); close = vi.fn();
  },
}));
vi.mock("ioredis", () => ({ default: class {
  on(event: string, cb: () => void) { if (event === "ready") cb(); }
  once = vi.fn(); disconnect = vi.fn();
} }));
vi.mock("./index", () => ({
  processEmailJob: mocks.email, processComplianceCheckJob: mocks.compliance,
  processCertificateExpiryJob: mocks.expiry, processRemindersJob: mocks.reminders,
  processStreakUpdateJob: mocks.streak,
}));
import { initJobQueues, closeJobQueues, QUEUE_NAMES } from "./queue";

afterEach(async () => { await closeJobQueues(); vi.clearAllMocks(); });
describe("scheduled queue wiring", () => {
  it("runs actual processors and passes the email job payload", async () => {
    await initJobQueues();
    const payload = { type: "compliance_reminder", userId: 42 };
    await mocks.handlers[QUEUE_NAMES.EMAIL]({ data: payload });
    expect(mocks.email).toHaveBeenCalledWith(payload);
    for (const [name, fn] of [[QUEUE_NAMES.COMPLIANCE_CHECK, mocks.compliance], [QUEUE_NAMES.CERTIFICATE_EXPIRY, mocks.expiry], [QUEUE_NAMES.REMINDERS, mocks.reminders], [QUEUE_NAMES.STREAK_UPDATE, mocks.streak]] as const) {
      await mocks.handlers[name]({ data: {} });
      expect(fn).toHaveBeenCalledOnce();
    }
    expect(mocks.schedule).toHaveBeenCalledTimes(4);
    expect(mocks.schedule.mock.calls[0][2].opts.attempts).toBe(3);
  });
  it("propagates failures so BullMQ can retry them", async () => {
    await initJobQueues();
    mocks.reminders.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(mocks.handlers[QUEUE_NAMES.REMINDERS]({})).rejects.toThrow("database unavailable");
  });
});
