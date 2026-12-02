import { test, expect } from "@playwright/test";

for (const entry of ["list", "detail", "grid", "previous-conclusion"]) {
  test(`interview HR conclusion is shown below and action disappears (${entry}, mocked API)`, async ({
    page,
  }) => {
    let decision: any =
      entry === "previous-conclusion"
        ? {
            result: "Cân nhắc – Đánh giá thêm",
            notes: "Kết luận đã lưu trước đó.",
            by: "HR kiểm thử",
            at: "2026-11-13T02:00:00Z",
            current: false,
          }
        : null;
    let saves = 0;
    const evaluation = {
      id: "evaluation",
      code: "DG-CONCLUSION",
      module: "evaluations",
      status: "Đã hoàn thành",
      version: 1,
      createdBy: 2,
      createdAt: "2026-11-13",
      updatedAt: "2026-11-13",
      data: {
        name: "Ứng viên kiểm thử",
        candidateId: "candidate",
        position: "Kỹ sư",
        department: "Phòng Công nghệ",
        interviewer: "Người phỏng vấn",
        round: "Vòng 1",
        totalScore: 60,
        notes: "Nhận xét của người phỏng vấn.",
        result: "Phù hợp – Đề xuất tuyển dụng",
      },
    };
    await page.route("**/api/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const reply = (json: any) => route.fulfill({ json });
      if (path.endsWith("/auth/me"))
        return reply({
          user: { id: 1, name: "HR kiểm thử", role: "HR" },
          permissions: {
            candidates: { view: true, edit: true },
            evaluations: { view: true, edit: true },
          },
        });
      if (path.endsWith("/dashboard")) return reply({ records: [evaluation] });
      if (path.endsWith("/records/evaluations"))
        return reply([
          {
            ...evaluation,
            data: {
              ...evaluation.data,
              hrReviewDecision: decision,
              hrReviewStatus: decision?.current ? "Phù hợp" : "",
            },
          },
        ]);
      if (path.endsWith("/hr-review")) {
        if (request.method() === "POST") {
          const body = request.postDataJSON();
          expect(body.version).toBe(4);
          decision = {
            result: body.result,
            notes: body.notes,
            by: "HR kiểm thử",
            at: "2026-11-13T02:00:00Z",
            current: true,
          };
          saves++;
          return reply({ message: "Đã lưu kết luận phỏng vấn.", decision });
        }
        return reply({
          candidate: { id: "candidate", version: 4 },
          count: 1,
          average: 60,
          items: [
            {
              id: "evaluation",
              interviewer: "Người phỏng vấn",
              round: "Vòng 1",
              score: 60,
              result: evaluation.data.result,
              notes: evaluation.data.notes,
            },
          ],
          decision,
        });
      }
      return reply([]);
    });
    await page.goto("/evaluations");
    if (entry === "previous-conclusion") {
      await expect(
        page.getByRole("button", { name: "Kết luận", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByText("Kết luận đã lưu trước đó.", { exact: true }),
      ).toBeVisible();
    } else {
      if (entry === "detail")
        await page
          .getByRole("button", { name: "Xem DG-CONCLUSION", exact: true })
          .click();
      if (entry === "grid")
        await page.getByRole("tab", { name: "Dạng thẻ trực quan", exact: true }).click();
      const scope = entry === "detail" ? page.getByRole("dialog") : page;
      await scope.getByRole("button", { name: "Kết luận", exact: true }).click();
      const review = page.getByRole("dialog", {
        name: "Nhận xét và kết luận của HR",
        exact: true,
      });
      await review
        .getByLabel("Nhận xét tổng hợp của HR", { exact: true })
        .fill(
          "Đáp ứng yêu cầu chuyên môn. Đề xuất tuyển dụng.\nThống nhất với người phỏng vấn.",
        );
      await review.getByRole("button", { name: "Lưu kết luận", exact: true }).click();
      await expect(review).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Kết luận", exact: true }),
      ).toHaveCount(0);
      expect(saves).toBe(1);
      if (entry === "detail") {
        await expect(
          page
            .getByRole("dialog")
            .getByRole("region", { name: "Kết luận của HR", exact: true }),
        ).toContainText(decision.notes);
        await page
          .getByRole("dialog")
          .getByRole("button", { name: "Đóng", exact: true })
          .first()
          .click();
      }
    }
    await page.reload();
    await expect(page.getByRole("button", { name: "Kết luận", exact: true })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("region", { name: "Kết luận của HR", exact: true }),
    ).toContainText(decision.notes);
    await page.getByRole("button", { name: "Xem DG-CONCLUSION", exact: true }).click();
    const conclusion = page
      .getByRole("dialog")
      .getByRole("region", { name: "Kết luận của HR", exact: true });
    await expect(conclusion).toContainText(decision.result);
    await expect(conclusion).toContainText("HR kiểm thử");
    await conclusion.scrollIntoViewIfNeeded();
    if (entry === "previous-conclusion")
      await expect(conclusion).toContainText("đã thay đổi sau kết luận này");
    await expect(
      page.getByRole("dialog").getByRole("button", { name: "Kết luận", exact: true }),
    ).toHaveCount(0);
    if (entry === "detail") {
      await page.getByRole("dialog").evaluate(async (node) => {
        await Promise.all(
          node
            .getAnimations({ subtree: true })
            .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
            .map((animation) => animation.finished.catch(() => undefined)),
        );
      });
      await page.screenshot({ path: "test-results/interview-hr-conclusion.png" });
    }
  });
}
