import { test, expect, request as requestFactory } from "@playwright/test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import "../config/load-env.js";
import { startTestSmtp } from "./helpers/smtp";
import { hashResponseToken } from "../modules/responses/response-token";

test("portal SMTP delivery, version checks, isolation, expiry and explicit revocation", async () => {
  if (process.env.SEED_DEMO !== "true" || process.env.NODE_ENV === "production")
    throw new Error("Requires development demo DB");
  const smtp = await startTestSmtp();
  const { createApp } = await import("../app");
  const { query } = await import("../database/mysql");
  const server: Server = await new Promise((resolve) => {
    const s = createApp().listen(0, "127.0.0.1", () => resolve(s));
  });
  const client = await requestFactory.newContext({
    baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    extraHTTPHeaders: { "X-VCS-Request": "1" },
  });
  let id = "";
  const login = async (username: string) => {
    const r = await client.post("/api/auth/login", {
      data: { username, password: "Vcs@2026Demo!" },
    });
    expect(r.status(), await r.text()).toBe(200);
  };
  try {
    await login("hr");
    const created = await client.post("/api/records/candidates", {
      data: {
        data: {
          name: "QA Portal",
          position: "Frontend Developer",
          department: "Phòng Công nghệ",
          phone: "0909999222",
          email: "portal-fixture@example.invalid",
          birthDate: "1998-01-01",
          gender: "Nam",
          address: "Test",
        },
      },
    });
    expect(created.status(), await created.text()).toBe(201);
    const candidate = await created.json();
    id = candidate.id;
    const invite = async (version: number) =>
      client.post(`/api/candidates/${id}/portal-invitation`, {
        data: { version, confirmed: true },
      });
    await login("manager");
    expect((await invite(candidate.version)).status()).toBe(403);
    await login("hr");
    const first = await invite(candidate.version);
    expect(first.status(), await first.text()).toBe(200);
    const firstBody = await first.json();
    expect(firstBody.record.data.portalTokenHash).toBeUndefined();
    const token = () => {
      const text = smtp.messages.join("\n").replace(/=\n/g, "");
      const found = [...text.matchAll(/candidate-portal#([a-f0-9]{64})/g)];
      expect(found.length).toBeGreaterThan(0);
      return found.at(-1)![1];
    };
    const oldToken = token();
    const view = async (t: string) =>
      client.post("/api/public/candidate-portal", { data: { token: t } });
    const opened = await view(oldToken);
    expect(opened.status(), await opened.text()).toBe(200);
    expect(opened.headers()["cache-control"]).toBe("no-store");
    const payload = await opened.json();
    expect(payload.code).toBe(candidate.code);
    expect(payload.email).toBeUndefined();
    expect(payload.portalTokenHash).toBeUndefined();
    const rows = await query<any[]>("SELECT data FROM records WHERE id=?", [id]);
    const stored =
      typeof rows[0].data === "string" ? JSON.parse(rows[0].data) : rows[0].data;
    expect(stored.portalTokenHash).toBe(hashResponseToken(oldToken));
    expect(stored.portalTokenHash).not.toBe(oldToken);
    const mailCount = smtp.messages.length;
    expect((await invite(candidate.version)).status()).toBe(409);
    expect(smtp.messages.length).toBe(mailCount);
    const second = await invite(firstBody.record.version);
    expect(second.status(), await second.text()).toBe(200);
    const secondBody = await second.json();
    const newToken = token();
    expect(newToken).not.toBe(oldToken);
    expect((await view(oldToken)).status()).toBe(404);
    expect((await view(newToken)).status()).toBe(200);
    await query(
      "UPDATE candidates SET data=JSON_SET(data,'$.portalExpiresAt',?) WHERE id=?",
      ["not-a-date", id],
    );
    expect((await view(newToken)).status()).toBe(410);
    await query(
      "UPDATE candidates SET data=JSON_SET(data,'$.portalExpiresAt',?) WHERE id=?",
      ["2000-01-01T00:00:00Z", id],
    );
    expect((await view(newToken)).status()).toBe(410);
    await query(
      "UPDATE candidates SET data=JSON_SET(data,'$.portalExpiresAt',?) WHERE id=?",
      [new Date(Date.now() + 86400000).toISOString(), id],
    );
    const smtpHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    try {
      expect((await invite(secondBody.record.version)).status()).toBeGreaterThanOrEqual(
        500,
      );
    } finally {
      process.env.SMTP_HOST = smtpHost;
    }
    expect((await view(newToken)).status()).toBe(200);
    const revoke = await client.post(`/api/candidates/${id}/portal-revoke`, {
      data: { version: secondBody.record.version, confirmed: true },
    });
    expect(revoke.status(), await revoke.text()).toBe(200);
    expect((await view(newToken)).status()).toBe(404);
    const audit = await query<any[]>("SELECT action FROM audit_logs WHERE record_id=?", [
      id,
    ]);
    expect(audit.some((r) => r.action === "revoke_candidate_portal")).toBe(true);
  } finally {
    await client.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await smtp.close();
    if (id) {
      await query("DELETE FROM mail_outbox WHERE record_id=?", [id]);
      await query("DELETE FROM notifications WHERE record_id=?", [id]);
      await query("DELETE FROM audit_logs WHERE record_id=?", [id]);
      await query("DELETE FROM candidates WHERE id=? AND module='candidates'", [id]);
    }
  }
});
