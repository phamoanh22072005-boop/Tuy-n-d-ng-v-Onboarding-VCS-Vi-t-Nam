import { test, expect, request as requestFactory } from "@playwright/test";
import net from "node:net";
import type { Server as HttpServer } from "node:http";
import "../config/load-env.js";
const headers = { "X-VCS-Request": "1" };

test("recruitment through verified documents and equipment/account handover", async ({
  page,
}) => {
  test.setTimeout(90000);
  if (process.env.SEED_DEMO !== "true" || process.env.NODE_ENV === "production")
    throw new Error("Workflow tests require a development demo database.");
  const messages: string[] = [];
  const smtp = net.createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 localhost test SMTP\r\n");
    let buffer = "",
      data = false;
    socket.on("data", (chunk: string) => {
      buffer += chunk;
      while (buffer.includes("\r\n")) {
        const end = buffer.indexOf("\r\n");
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (data) {
          if (line === ".") {
            data = false;
            socket.write("250 Message accepted\r\n");
          } else messages.push(line);
          continue;
        }
        if (/^EHLO|^HELO/i.test(line)) socket.write("250 localhost\r\n");
        else if (/^MAIL FROM|^RCPT TO/i.test(line)) socket.write("250 OK\r\n");
        else if (line === "DATA") {
          data = true;
          socket.write("354 End with dot\r\n");
        } else if (line === "QUIT") {
          socket.end("221 Bye\r\n");
        } else socket.write("250 OK\r\n");
      }
    });
  });
  await new Promise<void>((resolve) => smtp.listen(0, "127.0.0.1", resolve));
  const oldEnv = {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
  };
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = String((smtp.address() as net.AddressInfo).port);
  delete process.env.SMTP_USER;
  const { createApp } = await import("../app");
  const server: HttpServer = await new Promise((resolve) => {
    const s = createApp().listen(0, "127.0.0.1", () => resolve(s));
  });
  const baseURL = `http://127.0.0.1:${(server.address() as net.AddressInfo).port}`;
  const client = await requestFactory.newContext({ baseURL, extraHTTPHeaders: headers });
  const browserServer: HttpServer = await new Promise((resolve) => {
    const appServer = createApp().listen(0, "127.0.0.1", () => resolve(appServer));
  });
  const browserBaseURL = `http://127.0.0.1:${(browserServer.address() as net.AddressInfo).port}`;
  const browserClient = await requestFactory.newContext({
    baseURL: browserBaseURL,
    extraHTTPHeaders: headers,
  });
  async function resetRoutes() {
    await page.unrouteAll({ behavior: "wait" });
    // Browser and API steps share the isolated workflow server, not the live dev server.
    await page.route("**/api/**", async (route) => {
      const req = route.request();
      const response = await browserClient.fetch(new URL(req.url()).pathname, {
        method: req.method(),
        headers: {
          ...(req.headers()["content-type"]
            ? { "Content-Type": req.headers()["content-type"] }
            : {}),
        },
        ...(req.postDataBuffer() ? { data: req.postDataBuffer()! } : {}),
      });
      await route.fulfill({
        status: response.status(),
        contentType: response.headers()["content-type"] || "application/json",
        body: await response.body(),
      });
    });
  }
  const ids: { module: string; id: string }[] = [];
  const interviewerUsername = `qa_interviewer_${Date.now()}`;
  const interviewerEmail = `${interviewerUsername}@example.invalid`;
  let interviewerUserId = "";
  let managerUserId = "";
  const documentTestName = `employee-test-${Date.now()}.pdf`;
  async function login(username = "hr") {
    if (username === "interviewer") username = interviewerUsername;
    const r = await client.post("/api/auth/login", {
      data: { username, password: "Vcs@2026Demo!" },
    });
    expect(r.status()).toBe(200);
  }
  async function create(module: string, data: any, status?: string) {
    const response = await client.post(`/api/records/${module}`, {
      data: { data, status },
    });
    expect(response.status(), await response.text()).toBe(201);
    const r = await response.json();
    ids.push({ module, id: r.id });
    return r;
  }
  try {
    await resetRoutes();
    await login("admin");
    const users = await (await client.get("/api/records/users")).json();
    managerUserId = users.find((r: any) => r.data.username === "manager").id;
    const fixtureUser = await client.post("/api/records/users", {
      data: {
        data: {
          username: interviewerUsername,
          name: "QA Assigned Interviewer",
          email: interviewerEmail,
          department: "Phòng Công nghệ",
          title: "Trưởng phòng",
          role: "INTERVIEWER",
          password: "Vcs@2026Demo!",
          confirmPassword: "Vcs@2026Demo!",
        },
      },
    });
    expect(fixtureUser.status(), await fixtureUser.text()).toBe(201);
    interviewerUserId = (await fixtureUser.json()).id;
    await login();
    const candidate = await create(
      "candidates",
      {
        name: "QA Interview Workflow",
        position: "Frontend Developer",
        department: "Phòng Công nghệ",
        phone: "0909999000",
        email: "qa-workflow@example.com",
        birthDate: "1998-01-01",
        gender: "Nam",
        address: "Hà Nội",
      },
      "Lên lịch phỏng vấn",
    );
    const futureDate = (days: number) =>
      new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const offerData = {
      candidateId: candidate.id,
      hrReview: "Phù hợp",
      contract: "Toàn thời gian cố định",
      probationMonths: 2,
      probationStart: futureDate(30),
      probationEnd: futureDate(90),
      probationSalary: 17000000,
      salary: 20000000,
      startDate: futureDate(30),
      responseDeadline: futureDate(20),
      manager: managerUserId,
      department: "Phòng Công nghệ",
    };
    expect(
      (await client.post("/api/records/offers", { data: { data: offerData } })).status(),
    ).toBe(400);
    const date = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const interviewData = {
      candidateId: candidate.id,
      scheduledAt: `${date}T10:00`,
      interviewer: interviewerUserId,
      interviewerEmail,
      round: "Vòng 1",
      format: "Trực tiếp",
      responseDeadline: `${date}T09:00`,
    };
    const interview = await create("interviews", interviewData);
    const declinedInterview = await create("interviews", {
      ...interviewData,
      round: "Vòng 2",
    });
    expect(
      (
        await client.post(`/api/records/interviews/${declinedInterview.id}/mail`, {
          data: { kind: "interview" },
        })
      ).status(),
    ).toBe(200);
    const declineToken = messages
      .join("\n")
      .replace(/=\r?\n/g, "")
      .match(/interview-response#([a-f0-9]{64})/)?.[1];
    expect(
      (
        await client.post("/api/public/interview-response", {
          data: { token: declineToken, answer: "declined", note: "Không thể tham gia" },
        })
      ).status(),
    ).toBe(200);
    const declinedRows = await (await client.get("/api/records/interviews")).json();
    expect(declinedRows.find((r: any) => r.id === declinedInterview.id).status).toBe(
      "Không tham gia",
    );
    messages.length = 0;

    expect(
      (
        await client.put(`/api/records/interviews/${interview.id}`, {
          data: { data: interviewData, status: "Đã hoàn thành", version: 1 },
        })
      ).status(),
    ).toBe(400);
    const sent = await client.post(`/api/records/interviews/${interview.id}/mail`, {
      data: { kind: "interview" },
    });
    expect(sent.status(), await sent.text()).toBe(200);
    const outboxText = messages.join("\n").replace(/=\r?\n/g, "");
    const token = outboxText.match(/interview-response#([a-f0-9]{64})/)?.[1];
    expect(token).toBeTruthy();
    const interviews = await (await client.get("/api/records/interviews")).json();
    const invited = interviews.find((r: any) => r.id === interview.id);
    expect(invited.status).toBe("Đã gửi thư mời");
    expect(invited.data.responseTokenHash).toBeUndefined();
    const invitation = await client.post("/api/public/interview-invitation", {
      data: { token },
    });
    expect(invitation.status()).toBe(200);
    expect((await invitation.json()).email).toBeUndefined();
    await page.route("**/api/public/interview-*", async (route) => {
      const response = await client.post(new URL(route.request().url()).pathname, {
        data: route.request().postDataJSON(),
      });
      await route.fulfill({
        status: response.status(),
        contentType: "application/json",
        body: await response.text(),
      });
    });
    await page.goto(`/interview-response#${token}`);
    await expect(
      page.getByRole("heading", { name: "Phản hồi lời mời phỏng vấn" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Xác nhận tham gia" }).click();
    await expect(page.getByRole("status").first()).toContainText("Đã ghi nhận phản hồi");
    expect(
      (
        await client.post("/api/public/interview-response", {
          data: { token, answer: "declined" },
        })
      ).status(),
    ).toBe(410);
    const refreshed = await (await client.get("/api/records/interviews")).json();
    const accepted = refreshed.find((r: any) => r.id === interview.id);
    expect(accepted.data.candidateResponse.answer).toBe("accepted");
    const attendance = await client.put(`/api/records/interviews/${interview.id}`, {
      data: {
        data: interviewData,
        status: "Xác nhận tham gia",
        version: accepted.version,
      },
    });
    expect(attendance.status(), await attendance.text()).toBe(200);
    const attendanceRows = await (await client.get("/api/records/interviews")).json();
    const attended = attendanceRows.find((r: any) => r.id === interview.id);
    expect(attended.status).toBe("Xác nhận tham gia");
    expect(
      (
        await client.put(`/api/records/interviews/${interview.id}`, {
          data: {
            data: { ...interviewData, scheduledAt: `${date}T15:00` },
            status: "Xác nhận tham gia",
            version: attended.version,
          },
        })
      ).status(),
    ).toBe(400);
    const completed = await client.put(`/api/records/interviews/${interview.id}`, {
      data: { data: interviewData, status: "Đã hoàn thành", version: attended.version },
    });
    expect(completed.status(), await completed.text()).toBe(200);
    await login("interviewer");
    const evaluationData = {
      candidateId: candidate.id,
      interviewId: interview.id,
      interviewer: "Phạm Minh Tuấn",
      round: "Vòng 1",
      notes: "Có năng lực chuyên môn",
      result: "Phù hợp – Đề xuất tuyển dụng",
      ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`score${i}`, 4])),
    };
    const evaluation = await create("evaluations", evaluationData, "Đã hoàn thành");
    expect(
      (
        await client.post(`/api/candidates/${candidate.id}/interview-decision`, {
          data: {
            version: 1,
            result: "Phù hợp – Đề xuất tuyển dụng",
            notes: "Không có quyền",
          },
        })
      ).status(),
    ).toBe(403);
    await login();
    const summary = await (
      await client.get(`/api/candidates/${candidate.id}/interview-summary`)
    ).json();
    expect(summary.count).toBe(1);
    expect(summary.average).toBe(60);
    const decision = await client.post(
      `/api/candidates/${candidate.id}/interview-decision`,
      {
        data: {
          version: 1,
          result: "Phù hợp – Đề xuất tuyển dụng",
          notes: "HR tổng hợp: phù hợp vị trí",
        },
      },
    );
    expect(decision.status(), await decision.text()).toBe(200);
    await resetRoutes();
    await page.goto("/login");
    await page.getByLabel("Tên đăng nhập", { exact: true }).fill("hr");
    await page.getByLabel("Mật khẩu", { exact: true }).fill("Vcs@2026Demo!");
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await page.waitForURL("**/");
    await page.goto("/candidates");
    await page
      .getByRole("textbox", { name: "Tìm kiếm ứng viên", exact: true })
      .fill("QA Interview Workflow");
    await page
      .getByRole("button", { name: `Xem ${candidate.code}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Đánh giá", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Tổng hợp phỏng vấn" })).toBeVisible();
    await expect(page.getByText("1 phiếu hoàn thành", { exact: false })).toBeVisible();
    const offer = await create("offers", offerData);
    // Modifying a completed evaluation invalidates the old HR conclusion.
    const changed = await client.put(`/api/records/evaluations/${evaluation.id}`, {
      data: {
        data: { ...evaluationData, score0: 5 },
        status: "Đã hoàn thành",
        version: 1,
      },
    });
    expect(changed.status()).toBe(200);
    expect(
      (
        await client.post(`/api/records/offers/${offer.id}/transition`, {
          data: { action: "submit", version: 1 },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await (
          await client.get(`/api/candidates/${candidate.id}/interview-summary`)
        ).json()
      ).decisionCurrent,
    ).toBe(false);
    const revised = await client.post(
      `/api/candidates/${candidate.id}/interview-decision`,
      {
        data: {
          version: 2,
          result: "Phù hợp – Đề xuất tuyển dụng",
          notes: "Tổng hợp lại sau chỉnh sửa",
        },
      },
    );
    expect(revised.status()).toBe(200);
    const submit = await client.post(`/api/records/offers/${offer.id}/transition`, {
      data: { action: "submit", version: 1 },
    });
    expect(submit.status(), await submit.text()).toBe(200);
    await login("director");
    const approved = await client.post(`/api/records/offers/${offer.id}/transition`, {
      data: { action: "approve", version: 2 },
    });
    expect(approved.status()).toBe(200);
    await login();
    const onboardingData = {
      planName: "QA Onboarding Workflow",
      candidateId: candidate.id,
      manager: offerData.manager,
      startDate: offerData.startDate,
    };
    async function blockedOnboarding() {
      for (const module of ["onboarding", "employeeFiles"]) {
        const response = await client.post(`/api/records/${module}`, {
          data: {
            data:
              module === "onboarding"
                ? onboardingData
                : { candidateId: candidate.id, acceptedOfferId: offer.id },
          },
        });
        expect(response.status(), await response.text()).toBe(400);
      }
    }
    await blockedOnboarding(); // Director approval alone must never pass this gate.
    expect(
      (
        await client.post("/api/public/offer-invitation", { data: { token: "bad" } })
      ).status(),
    ).toBe(400);
    expect(
      (
        await client.post("/api/public/offer-invitation", {
          data: { token: "0".repeat(64) },
        })
      ).status(),
    ).toBe(410);
    async function sendOffer(id: string) {
      messages.length = 0;
      const response = await client.post(`/api/records/offers/${id}/mail`, {
        data: { kind: "offer" },
      });
      expect(response.status(), await response.text()).toBe(200);
      const token = messages
        .join("\n")
        .replace(/=\r?\n/g, "")
        .match(/offer-response#([a-f0-9]{64})/)?.[1];
      expect(token).toBeTruthy();
      return token!;
    }
    const smtpHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    expect(
      (
        await client.post(`/api/records/offers/${offer.id}/mail`, {
          data: { kind: "offer" },
        })
      ).status(),
    ).toBe(503);
    process.env.SMTP_HOST = smtpHost;
    const unsentOffers = await (await client.get("/api/records/offers")).json();
    expect(
      unsentOffers.find((r: any) => r.id === offer.id).data.offerSentAt,
    ).toBeUndefined();
    const declinedOfferToken = await sendOffer(offer.id);
    expect(
      (
        await client.post(`/api/records/offers/${offer.id}/mail`, {
          data: { kind: "offer" },
        })
      ).status(),
    ).toBe(409);
    const offerPreview = await client.post("/api/public/offer-invitation", {
      data: { token: declinedOfferToken },
    });
    expect(offerPreview.status()).toBe(200);
    expect(offerPreview.headers()["cache-control"]).toBe("no-store");
    const publicOffer = await offerPreview.json();
    expect(publicOffer.salary).toBe(offerData.salary);
    for (const key of [
      "id",
      "candidateId",
      "email",
      "cvFile",
      "hrReview",
      "interviewerReview",
      "offerResponseTokenHash",
    ])
      expect(publicOffer[key]).toBeUndefined();
    const declinedOffer = await client.post("/api/public/offer-response", {
      data: { token: declinedOfferToken, answer: "declined", note: "Chưa thể nhận việc" },
    });
    expect(declinedOffer.status()).toBe(200);
    expect(
      (
        await client.post("/api/public/offer-response", {
          data: { token: declinedOfferToken, answer: "accepted" },
        })
      ).status(),
    ).toBe(410);
    await blockedOnboarding();

    async function approvedOffer() {
      await login();
      const result = await create("offers", offerData);
      expect(
        (
          await client.post(`/api/records/offers/${result.id}/transition`, {
            data: { action: "submit", version: 1 },
          })
        ).status(),
      ).toBe(200);
      await login("director");
      expect(
        (
          await client.post(`/api/records/offers/${result.id}/transition`, {
            data: { action: "approve", version: 2 },
          })
        ).status(),
      ).toBe(200);
      await login();
      return result;
    }
    const expiredOffer = await approvedOffer();
    const acceptedOffer = await approvedOffer();
    const blockedOffer = await approvedOffer();
    const expiredToken = await sendOffer(expiredOffer.id);
    expect(
      (
        await client.post(`/api/records/offers/${acceptedOffer.id}/mail`, {
          data: { kind: "offer" },
        })
      ).status(),
    ).toBe(409);
    const { query } = await import("../database/mysql");
    // Expire only this test-created invitation; no seed/demo records are changed.
    await query(
      "UPDATE offers SET data=JSON_SET(data,'$.offerResponseExpiresAt',?) WHERE id=?",
      [new Date(Date.now() - 1000).toISOString(), expiredOffer.id],
    );
    expect(
      (
        await client.post("/api/public/offer-invitation", {
          data: { token: expiredToken },
        })
      ).status(),
    ).toBe(410);
    expect(
      (
        await client.post("/api/public/offer-response", {
          data: { token: expiredToken, answer: "accepted" },
        })
      ).status(),
    ).toBe(410);
    await blockedOnboarding();
    const acceptedToken = await sendOffer(acceptedOffer.id);
    await page.route("**/api/public/offer-*", async (route) => {
      const response = await client.post(new URL(route.request().url()).pathname, {
        data: route.request().postDataJSON(),
      });
      await route.fulfill({
        status: response.status(),
        contentType: "application/json",
        body: await response.text(),
      });
    });
    await page.goto(`/offer-response#${acceptedToken}`);
    await expect(
      page.getByRole("heading", { name: "Thư mời nhận việc", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("radio", { name: "Đồng ý nhận việc", exact: true }),
    ).toBeChecked();
    expect(new URL(page.url()).hash).toBe("");
    const replyButton = page.getByRole("button", {
      name: "Gửi phản hồi nhận việc",
      exact: true,
    });
    await expect(replyButton).toBeDisabled();
    await page.getByRole("checkbox").check();
    await replyButton.click();
    await expect(page.getByRole("status").first()).toContainText(
      "Đã ghi nhận đồng ý nhận việc",
    );
    expect(
      (
        await client.post("/api/public/offer-response", {
          data: { token: acceptedToken, answer: "declined" },
        })
      ).status(),
    ).toBe(410);
    const offers = await (await client.get("/api/records/offers")).json();
    const acceptedRecord = offers.find((r: any) => r.id === acceptedOffer.id);
    expect(acceptedRecord.status).toBe("Được chấp nhận");
    expect(acceptedRecord.data.offerResponse.answer).toBe("accepted");
    expect(acceptedRecord.data.offerResponseTokenHash).toBeUndefined();
    expect(offers.find((r: any) => r.id === offer.id).data.offerResponse.answer).toBe(
      "declined",
    );
    const notifications = await (await client.get("/api/notifications")).json();
    expect(
      notifications.some(
        (n: any) => n.record_id === acceptedOffer.id && n.title.includes("đồng ý"),
      ),
    ).toBe(true);
    expect(
      (
        await client.post(`/api/records/offers/${blockedOffer.id}/mail`, {
          data: { kind: "offer" },
        })
      ).status(),
    ).toBe(409);
    const files = await create("employeeFiles", {
      candidateId: candidate.id,
      acceptedOfferId: offer.id,
    });
    const onboarding = await create("onboarding", onboardingData);
    expect(files.data.acceptedOfferId).toBe(acceptedOffer.id);
    expect(onboarding.data.acceptedOfferId).toBe(acceptedOffer.id);
    const updated = await client.put(`/api/records/onboarding/${onboarding.id}`, {
      data: {
        data: {
          ...onboardingData,
          acceptedOfferId: offer.id,
          notes: "Theo dõi hội nhập",
        },
        version: 1,
      },
    });
    expect(updated.status(), await updated.text()).toBe(200);
    expect((await updated.json()).data.acceptedOfferId).toBe(acceptedOffer.id);
    await resetRoutes();
    await page.goto("/offers");
    await page
      .getByRole("button", { name: `Xem ${acceptedOffer.code}`, exact: true })
      .click();
    await expect(
      page.getByRole("dialog").getByText("Đồng ý nhận việc", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Tạo kế hoạch hội nhập", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Tạo hồ sơ nhân viên", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Thêm hồ sơ nhân viên", exact: true }),
    ).toBeVisible();
    const handoverDraft = {
      description: "Laptop và phụ kiện",
      reference: "VCS-QA-001",
      owner: "HR",
      recipient: candidate.data.name,
      notes: "Bàn giao theo biên bản",
    };
    async function currentOnboarding() {
      return (await (await client.get("/api/records/onboarding")).json()).find(
        (r: any) => r.id === onboarding.id,
      );
    }
    async function handover(
      action: string,
      kind?: string,
      extra: Record<string, unknown> = {},
      version?: number,
    ) {
      const current = await currentOnboarding();
      return client.post(`/api/records/onboarding/${onboarding.id}/handover`, {
        data: {
          action,
          version: version ?? current.version,
          ...(kind ? { kind } : {}),
          ...extra,
        },
      });
    }
    const forgedHandover = await client.put(`/api/records/onboarding/${onboarding.id}`, {
      data: {
        version: 2,
        data: {
          ...onboardingData,
          task0: true,
          task1: true,
          task2: true,
          task3: true,
          handovers: {
            equipment: { status: "received" },
            account: { status: "received" },
          },
        },
      },
    });
    expect(forgedHandover.status()).toBe(200);
    expect((await forgedHandover.json()).data.progress).toBe(75);
    expect(
      (
        await handover("receive", "equipment", {
          receiptNote: "Biên bản",
          confirmed: true,
        })
      ).status(),
    ).toBe(400);
    expect((await handover("plan", "equipment", { data: handoverDraft })).status()).toBe(
      200,
    );
    expect((await handover("deliver", "equipment")).status()).toBe(400); // Unverified employee documents.
    const earlyClose = await client.put(`/api/records/onboarding/${onboarding.id}`, {
      data: {
        version: (await currentOnboarding()).version,
        status: "Kết thúc hội nhập",
        data: { ...onboardingData, task0: true, task2: true, task3: true },
      },
    });
    expect(earlyClose.status()).toBe(400);
    // Document workflow: checked booleans never substitute for verified files.
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đóng", exact: true })
      .first()
      .click();
    await page.goto("/employeeFiles");
    await page.getByRole("button", { name: `Xem ${files.code}`, exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Tài liệu nhân viên", exact: true }),
    ).toBeVisible();
    expect(files.data.documentWorkflowVersion).toBe(1);
    const forged = await client.put(`/api/records/employeeFiles/${files.id}`, {
      data: {
        version: 1,
        status: "Đã đủ hồ sơ",
        data: {
          candidateId: candidate.id,
          doc0: true,
          doc1: true,
          doc2: true,
          doc3: true,
          employeeDocuments: { 0: { status: "approved" } },
        },
      },
    });
    expect(forged.status()).toBe(200);
    let employee = await forged.json();
    expect(employee.data.progress).toBe(0);
    expect(employee.status).toBe("Chưa đủ hồ sơ");
    async function getEmployee() {
      return (await (await client.get("/api/records/employeeFiles")).json()).find(
        (r: any) => r.id === files.id,
      );
    }
    async function review(index: number, status: string, note = "", version?: number) {
      employee = await getEmployee();
      return client.post(
        `/api/records/employeeFiles/${files.id}/documents/${index + 4}/review`,
        { data: { version: version ?? employee.version, status, note } },
      );
    }
    expect((await review(0, "approved")).status()).toBe(400);
    const documentSmtpHost = process.env.SMTP_HOST;
    delete process.env.SMTP_HOST;
    expect(
      (
        await client.post(`/api/records/employeeFiles/${files.id}/document-request`, {
          data: { version: employee.version },
        })
      ).status(),
    ).toBe(503);
    process.env.SMTP_HOST = documentSmtpHost;
    expect((await getEmployee()).data.documentRequestSentAt).toBeUndefined();
    async function sendDocumentRequest() {
      messages.length = 0;
      employee = await getEmployee();
      const response = await client.post(
        `/api/records/employeeFiles/${files.id}/document-request`,
        { data: { version: employee.version } },
      );
      expect(response.status(), await response.text()).toBe(200);
      employee = await response.json();
      expect(employee.data.documentRequestTokenHash).toBeUndefined();
      const token = messages
        .join("\n")
        .replace(/=\r?\n/g, "")
        .match(/employee-documents#([a-f0-9]{64})/)?.[1];
      expect(token).toBeTruthy();
      return token!;
    }
    const documentsToken = await sendDocumentRequest();
    const previewDocuments = await client.post("/api/public/employee-documents", {
      data: { token: documentsToken },
    });
    expect(previewDocuments.status()).toBe(200);
    expect(previewDocuments.headers()["cache-control"]).toBe("no-store");
    const portal = await previewDocuments.json();
    expect(portal.documents).toHaveLength(8);
    expect(employee.data.documentChecklistVersion).toBe(2);
    expect(employee.data.candidateCode).toBe(candidate.code);
    expect(portal.email).toBeUndefined();
    expect(portal.candidateId).toBeUndefined();
    const pdf = {
      name: documentTestName,
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF"),
    };
    async function publicDocument(
      index: number,
      revision: number,
      token = documentsToken,
      file = pdf,
    ) {
      return client.post(`/api/public/employee-documents/${index + 4}/upload`, {
        headers: { "X-VCS-Document-Token": token },
        multipart: { file, version: String(revision + 1) },
      });
    }
    expect((await publicDocument(0, 0, "0".repeat(64))).status()).toBe(410);
    expect(
      (
        await publicDocument(0, 0, documentsToken, {
          ...pdf,
          buffer: Buffer.from("Not a PDF"),
        })
      ).status(),
    ).toBe(400);
    expect((await publicDocument(9, 0)).status()).toBe(400);
    await page.route("**/api/public/employee-documents**", async (route) => {
      const req = route.request();
      const response = await client.post(new URL(req.url()).pathname, {
        headers: {
          "Content-Type": req.headers()["content-type"],
          ...(req.headers()["x-vcs-document-token"]
            ? { "X-VCS-Document-Token": req.headers()["x-vcs-document-token"] }
            : {}),
        },
        data: req.postDataBuffer()!,
      });
      await route.fulfill({
        status: response.status(),
        contentType: "application/json",
        body: await response.text(),
      });
    });
    await page.goto(`/employee-documents#${documentsToken}`);
    await expect(
      page.getByRole("heading", { name: "Hoàn thiện hồ sơ nhân viên", exact: true }),
    ).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByLabel("Nộp Bản sao CCCD", { exact: true }).setInputFiles(pdf);
    await expect(page.locator(".notice[role=status]")).toContainText("Đã nộp tài liệu");
    employee = await getEmployee();
    expect(employee.data.progress).toBe(0);
    expect(employee.data.employeeDocuments[4].status).toBe("pending");
    expect(await page.locator("body").evaluate((el) => el.scrollWidth)).toBe(390);
    await page.screenshot({ path: "docs/employee-documents-mobile.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    const documentFileId = employee.data.employeeDocuments[4].fileId;
    expect((await client.get(`/api/files/${documentFileId}`)).status()).toBe(200);
    await login("manager");
    expect((await client.get(`/api/files/${documentFileId}`)).status()).toBe(403);
    await login("interviewer");
    expect((await client.get(`/api/files/${documentFileId}`)).status()).toBe(403);
    expect(
      (
        await client.post(`/api/records/employeeFiles/${files.id}/documents/0/review`, {
          data: { version: employee.version, status: "approved" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await client.post(`/api/records/employeeFiles/${files.id}/document-request`, {
          data: { version: employee.version },
        })
      ).status(),
    ).toBe(403);
    await client.post("/api/auth/logout");
    expect((await client.get(`/api/files/${documentFileId}`)).status()).toBe(401);
    await login();
    expect((await review(0, "revision")).status()).toBe(400);
    expect((await review(0, "revision", "Bổ sung mặt sau CCCD", 1)).status()).toBe(409);
    const revisionResponse = await review(0, "revision", "Bổ sung mặt sau CCCD");
    expect(revisionResponse.status()).toBe(200);
    expect((await revisionResponse.json()).status).toBe("Yêu cầu bổ sung");
    await page
      .getByRole("button", { name: "Cập nhật kết quả kiểm tra", exact: true })
      .click();
    await expect(
      page.getByText("HR: Bổ sung mặt sau CCCD", { exact: true }),
    ).toBeVisible();
    expect((await review(0, "approved")).status()).toBe(400);
    expect((await publicDocument(0, 0)).status()).toBe(409);
    expect((await publicDocument(0, 1)).status()).toBe(201);
    expect((await review(0, "approved")).status()).toBe(200);
    expect((await publicDocument(0, 2)).status()).toBe(409);
    // Native HR upload from the detail UI also uses the version/ownership guard.
    await resetRoutes();
    await page.goto("/employeeFiles");
    await page.getByRole("button", { name: `Xem ${files.code}`, exact: true }).click();
    await page.route(
      `**/api/records/employeeFiles/${files.id}/documents/5/upload`,
      async (route) => {
        const req = route.request();
        const response = await client.post(new URL(req.url()).pathname, {
          headers: { "Content-Type": req.headers()["content-type"] },
          data: req.postDataBuffer()!,
        });
        await route.fulfill({
          status: response.status(),
          contentType: "application/json",
          body: await response.text(),
        });
      },
    );
    await page.getByLabel("Tải Sơ yếu lý lịch", { exact: true }).setInputFiles(pdf);
    await expect(
      page.getByRole("button", { name: "Xác nhận Sơ yếu lý lịch", exact: true }),
    ).toBeVisible();
    expect((await review(1, "approved")).status()).toBe(200);
    for (const index of [2, 3, 4, 5, 6, 7]) {
      const submitted = await publicDocument(index, 0);
      expect(submitted.status(), await submitted.text()).toBe(201);
      expect((await submitted.json()).documents[index].document.fileId).toBeUndefined();
      expect((await review(index, "approved")).status()).toBe(200);
    }
    employee = await getEmployee();
    expect(employee.data.progress).toBe(100);
    expect(employee.status).toBe("Đã đủ hồ sơ");
    const reopen = await review(0, "revision", "Cần bản sao rõ nét hơn");
    expect(reopen.status()).toBe(200);
    expect((await reopen.json()).data.progress).toBe(88);
    // Generic record editing must preserve the request token and verified documents.
    employee = await getEmployee();
    const editFiles = await client.put(`/api/records/employeeFiles/${files.id}`, {
      data: {
        version: employee.version,
        data: { candidateId: candidate.id, notes: "HR theo dõi hồ sơ", doc0: true },
      },
    });
    expect(editFiles.status()).toBe(200);
    expect((await editFiles.json()).data.progress).toBe(88);
    expect(
      (
        await client.post("/api/public/employee-documents", {
          data: { token: documentsToken },
        })
      ).status(),
    ).toBe(200);
    const updatedDocumentsToken = await sendDocumentRequest();
    expect(
      (
        await client.post("/api/public/employee-documents", {
          data: { token: documentsToken },
        })
      ).status(),
    ).toBe(410);
    expect((await publicDocument(0, 2, documentsToken)).status()).toBe(410);
    expect((await publicDocument(0, 2, updatedDocumentsToken)).status()).toBe(201);
    expect((await review(0, "approved")).status()).toBe(200);
    const history = await (
      await client.get(`/api/records/employeeFiles/${files.id}/history`)
    ).json();
    expect(history.some((h: any) => h.action === "review_employee_document")).toBe(true);
    const docNotifications = await (await client.get("/api/notifications")).json();
    expect(
      docNotifications.some(
        (n: any) => n.record_id === files.id && n.title.includes("đã nộp"),
      ),
    ).toBe(true);
    await query(
      "UPDATE employee_files SET data=JSON_SET(data,'$.documentRequestExpiresAt',?) WHERE id=?",
      [new Date(Date.now() - 1000).toISOString(), files.id],
    );
    expect(
      (
        await client.post("/api/public/employee-documents", {
          data: { token: updatedDocumentsToken },
        })
      ).status(),
    ).toBe(410);
    await resetRoutes();
    // Verified documents now unlock handover; receiver acknowledgements remain a separate step.
    const delivered = await handover("deliver", "equipment");
    expect(delivered.status(), await delivered.text()).toBe(200);
    let current = await delivered.json();
    expect(current.data.handoverEmployeeFileId).toBe(files.id);
    expect(current.data.task1).toBe(false);
    expect((await handover("deliver", "equipment")).status()).toBe(409);
    expect((await handover("plan", "equipment", { data: handoverDraft })).status()).toBe(
      409,
    );
    expect(
      (
        await handover("receive", "equipment", { receiptNote: "", confirmed: true })
      ).status(),
    ).toBe(400);
    expect(
      (await handover("receive", "equipment", { receiptNote: "BB-001" })).status(),
    ).toBe(400);
    expect(
      (
        await handover(
          "receive",
          "equipment",
          { receiptNote: "BB-001", confirmed: true },
          1,
        )
      ).status(),
    ).toBe(409);
    await login("interviewer");
    expect(
      (
        await client.post(`/api/records/onboarding/${onboarding.id}/handover`, {
          data: {
            action: "receive",
            kind: "equipment",
            version: current.version,
            receiptNote: "BB-001",
            confirmed: true,
          },
        })
      ).status(),
    ).toBe(403);
    await login("manager");
    expect(
      (
        await handover("receive", "equipment", {
          receiptNote: "Người nhận xác nhận tại biên bản BB-001",
          confirmed: true,
        })
      ).status(),
    ).toBe(403);
    await login();
    expect(
      (
        await handover("receive", "equipment", {
          receiptNote: "HR verified BB-001",
          confirmed: true,
        })
      ).status(),
    ).toBe(200);
    current = await currentOnboarding();
    expect(current.data.task1).toBe(true);
    expect(current.data.progress).toBe(100);
    expect(current.data.handoverProgress).toBe(50);
    // 100% checklist alone is not enough: work accounts must also be received.
    expect(
      (
        await client.put(`/api/records/onboarding/${onboarding.id}`, {
          data: {
            version: current.version,
            status: "Kết thúc hội nhập",
            data: { ...onboardingData, task0: true, task2: true, task3: true },
          },
        })
      ).status(),
    ).toBe(400);
    const accountDraft = {
      description: "Email công ty và quyền truy cập hệ thống",
      reference: "qa-onboarding@vcs.example",
      owner: "HR / IT",
      recipient: candidate.data.name,
      notes: "Thông tin khởi tạo bàn giao qua kênh riêng",
    };
    expect(
      (
        await handover("plan", "account", {
          data: { ...accountDraft, password: "forged-secret" },
        })
      ).status(),
    ).toBe(400);
    expect((await handover("plan", "account", { data: accountDraft })).status()).toBe(
      200,
    );
    expect((await handover("deliver", "account")).status()).toBe(200);
    await login();
    await resetRoutes();
    await page.goto("/onboarding");
    await page
      .getByRole("button", { name: `Xem ${onboarding.code}`, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Bàn giao tài khoản – thiết bị", exact: true }),
    ).toBeVisible();
    await page.route(
      `**/api/records/onboarding/${onboarding.id}/handover`,
      async (route) => {
        const response = await client.post(new URL(route.request().url()).pathname, {
          data: route.request().postDataJSON(),
        });
        await route.fulfill({
          status: response.status(),
          contentType: "application/json",
          body: await response.text(),
        });
      },
    );
    const receiveAccountButton = page.getByRole("button", {
      name: "Xác nhận đã nhận Tài khoản làm việc",
      exact: true,
    });
    await expect(receiveAccountButton).toBeDisabled();
    await page
      .getByLabel("Căn cứ xác nhận nhận Tài khoản làm việc", { exact: true })
      .fill("Nhân viên xác nhận truy cập email tại biên bản BB-002");
    await page
      .getByRole("checkbox", {
        name: "Tôi đã đối chiếu người nhận và căn cứ xác nhận Tài khoản làm việc.",
        exact: true,
      })
      .check();
    await receiveAccountButton.click();
    await expect(
      page.getByText("Đã ghi nhận nhận bàn giao", { exact: true }),
    ).toHaveCount(2);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "docs/handover-mobile.png", fullPage: true });
    await expect
      .poll(() => page.locator("body").evaluate((el) => el.scrollWidth))
      .toBe(390);
    await page.setViewportSize({ width: 1280, height: 900 });
    current = await currentOnboarding();
    expect(current.data.handoverProgress).toBe(100);
    expect(
      (
        await handover("receive", "account", { receiptNote: "Trùng", confirmed: true })
      ).status(),
    ).toBe(409);
    expect((await client.delete(`/api/records/employeeFiles/${files.id}`)).status()).toBe(
      400,
    );
    expect(
      (await client.delete(`/api/records/onboarding/${onboarding.id}`)).status(),
    ).toBe(400);
    const editOnboarding = await client.put(`/api/records/onboarding/${onboarding.id}`, {
      data: {
        version: current.version,
        data: {
          ...onboardingData,
          task0: true,
          task1: false,
          task2: true,
          task3: true,
          notes: "Hoàn tất các hoạt động",
          handovers: {},
        },
      },
    });
    expect(editOnboarding.status()).toBe(200);
    current = await editOnboarding.json();
    expect(current.data.handovers.account.status).toBe("received");
    expect(current.data.task1).toBe(true);
    expect(current.data.handoverEmployeeFileId).toBe(files.id);
    const handoverHistory = await (
      await client.get(`/api/records/onboarding/${onboarding.id}/history`)
    ).json();
    for (const action of ["handover_plan", "handover_deliver", "handover_receive"])
      expect(handoverHistory.some((h: any) => h.action === action)).toBe(true);
    const handoverNotifications = await (await client.get("/api/notifications")).json();
    expect(
      handoverNotifications.some(
        (n: any) => n.record_id === onboarding.id && n.title.includes("đã bàn giao"),
      ),
    ).toBe(true);
    // Reopening a verified document blocks final closure even after receipts.
    expect(
      (await review(0, "revision", "Kiểm tra bổ sung trước kết thúc")).status(),
    ).toBe(200);
    expect(
      (
        await client.put(`/api/records/onboarding/${onboarding.id}`, {
          data: {
            version: current.version,
            status: "Kết thúc hội nhập",
            data: { ...onboardingData, task0: true, task2: true, task3: true },
          },
        })
      ).status(),
    ).toBe(400);
    await query(
      "UPDATE employee_files SET data=JSON_SET(data,'$.documentRequestExpiresAt',?) WHERE id=?",
      [new Date(Date.now() + 86400000).toISOString(), files.id],
    );
    expect((await publicDocument(0, 3, updatedDocumentsToken)).status()).toBe(201);
    expect((await review(0, "approved")).status()).toBe(200);
    await query(
      "UPDATE onboarding SET data=JSON_REMOVE(data,'$.probationWorkflowVersion','$.probationReports') WHERE id=?",
      [onboarding.id],
    );
    const completedOnboarding = await client.put(
      `/api/records/onboarding/${onboarding.id}`,
      {
        data: {
          version: current.version,
          status: "Kết thúc hội nhập",
          data: { ...onboardingData, task0: true, task2: true, task3: true },
        },
      },
    );
    expect(completedOnboarding.status(), await completedOnboarding.text()).toBe(200);
    expect((await completedOnboarding.json()).status).toBe("Kết thúc hội nhập");
    expect((await handover("plan", "account", { data: accountDraft })).status()).toBe(
      400,
    );
    // Legacy conversion is explicit and never promotes a checked box into a receipt.
    const legacyPlan = await create("onboarding", onboardingData);
    await query(
      "UPDATE onboarding SET data=JSON_REMOVE(data,'$.handoverWorkflowVersion','$.handovers') WHERE id=?",
      [legacyPlan.id],
    );
    const legacyEdit = await client.put(`/api/records/onboarding/${legacyPlan.id}`, {
      data: { version: 1, data: { ...onboardingData, task1: true } },
    });
    expect(legacyEdit.status()).toBe(200);
    expect((await legacyEdit.json()).data.progress).toBe(25);
    expect(
      (
        await client.post(`/api/records/onboarding/${legacyPlan.id}/handover`, {
          data: { action: "plan", kind: "equipment", version: 2, data: handoverDraft },
        })
      ).status(),
    ).toBe(400);
    await resetRoutes();
    await page.goto("/onboarding");
    await page
      .getByRole("button", { name: `Xem ${legacyPlan.code}`, exact: true })
      .click();
    await page.route(
      `**/api/records/onboarding/${legacyPlan.id}/handover`,
      async (route) => {
        const response = await client.post(new URL(route.request().url()).pathname, {
          data: route.request().postDataJSON(),
        });
        await route.fulfill({
          status: response.status(),
          contentType: "application/json",
          body: await response.text(),
        });
      },
    );
    const enabled = await client.post(
      `/api/records/onboarding/${legacyPlan.id}/handover`,
      { data: { action: "enable", version: 2 } },
    );
    expect(enabled.status()).toBe(200);
    expect((await enabled.json()).data.task1).toBe(false);
    // Reload detail, then exercise RHF/Zod planning validation and save.
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đóng", exact: true })
      .first()
      .click();
    await page.goto("/onboarding");
    await page
      .getByRole("button", { name: `Xem ${legacyPlan.code}`, exact: true })
      .click();
    const equipmentCard = page
      .locator(".handover-panel article")
      .filter({ has: page.getByRole("heading", { name: "Thiết bị", exact: true }) });
    await equipmentCard
      .getByRole("button", { name: "Lưu nội dung Thiết bị", exact: true })
      .click();
    await expect(
      equipmentCard.getByText("Cần mô tả nội dung bàn giao", { exact: true }),
    ).toBeVisible();
    await equipmentCard.getByLabel("Nội dung bàn giao").fill(handoverDraft.description);
    await equipmentCard.getByLabel("Mã tài sản / serial").fill(handoverDraft.reference);
    await equipmentCard.getByLabel("Người phụ trách bàn giao").fill(handoverDraft.owner);
    await equipmentCard.getByLabel("Người nhận bàn giao").fill(handoverDraft.recipient);
    await equipmentCard
      .getByRole("button", { name: "Lưu nội dung Thiết bị", exact: true })
      .click();
    await expect(
      equipmentCard.getByRole("button", {
        name: "Ghi nhận đã bàn giao Thiết bị",
        exact: true,
      }),
    ).toBeVisible();

    expect((await handover("enable")).status()).toBe(400); // Already ended main plan.
    await equipmentCard
      .getByLabel("Ghi chú bàn giao")
      .fill("Cập nhật trước khi bàn giao");
    await equipmentCard
      .getByRole("button", { name: "Lưu nội dung Thiết bị", exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (await (await client.get("/api/records/onboarding")).json()).find(
            (r: any) => r.id === legacyPlan.id,
          ).data.handovers.equipment.notes,
      )
      .toBe("Cập nhật trước khi bàn giao");
    const otherCandidate = await create("candidates", {
      ...candidate.data,
      name: "QA Outside Department",
      department: "Phòng Nghiên cứu - phát triển",
    });
    const outsidePlan = await create("onboarding", onboardingData);
    await query(
      "UPDATE onboarding SET data=JSON_SET(data,'$.department',?,'$.candidateId',?) WHERE id=?",
      [otherCandidate.data.department, otherCandidate.id, outsidePlan.id],
    );
    await login("manager");
    expect(
      (
        await client.post(`/api/records/onboarding/${outsidePlan.id}/handover`, {
          data: { action: "plan", kind: "equipment", version: 1, data: handoverDraft },
        })
      ).status(),
    ).toBe(403);
    await login();
    await resetRoutes();
  } finally {
    // Only delete records created by this test; no demo data is reset.
    const { query } = await import("../database/mysql");
    for (const item of ids.reverse()) {
      await query("DELETE FROM mail_outbox WHERE record_id=?", [item.id]);
      await query("DELETE FROM notifications WHERE record_id=?", [item.id]);
      await query("DELETE FROM audit_logs WHERE record_id=?", [item.id]);
      const { recordTable } = await import("../database/record-tables.mjs");
      await query(`DELETE FROM ${recordTable(item.module)} WHERE id=?`, [item.id]);
    }
    const uploadedFiles = await query<any[]>(
      "SELECT id,stored_name FROM files WHERE original_name=?",
      [documentTestName],
    );
    const { unlink } = await import("node:fs/promises");
    const path = await import("node:path");
    const { uploadDir } = await import("../config/env");
    for (const file of uploadedFiles) {
      const target = path.resolve(uploadDir, file.stored_name);
      if (path.dirname(target) !== uploadDir)
        throw new Error("Unsafe test file cleanup path");
      await unlink(target).catch(() => undefined);
      await query("DELETE FROM files WHERE id=?", [file.id]);
    }
    if (interviewerUserId) {
      await query("DELETE FROM notifications WHERE user_id=?", [interviewerUserId]);
      await query("DELETE FROM audit_logs WHERE actor_id=? OR record_id=?", [
        interviewerUserId,
        interviewerUserId,
      ]);
      await query("DELETE FROM users WHERE id=? AND username=?", [
        interviewerUserId,
        interviewerUsername,
      ]);
    }
    await browserClient.dispose();
    await new Promise<void>((resolve) => browserServer.close(() => resolve()));
    await client.dispose();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise<void>((resolve) => smtp.close(() => resolve()));
    if (oldEnv.host === undefined) delete process.env.SMTP_HOST;
    else process.env.SMTP_HOST = oldEnv.host;
    if (oldEnv.port === undefined) delete process.env.SMTP_PORT;
    else process.env.SMTP_PORT = oldEnv.port;
    if (oldEnv.user === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = oldEnv.user;
  }
});
