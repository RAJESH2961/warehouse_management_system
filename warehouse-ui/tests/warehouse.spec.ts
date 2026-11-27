import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

function credentials(role: string) {
  const username = process.env[`EVAL_${role}_USERNAME`];
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!username || !password)
    throw new Error(`Supply EVAL_${role}_USERNAME and EVAL_${role}_PASSWORD`);
  return { username, password };
}
async function login(page: Page, role: string) {
  const { username, password } = credentials(role);
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
}
async function apiBase(page: Page) {
  const configured =
    process.env.VITE_API_BASE_URL ||
    process.env.API_BASE_URL ||
    process.env.REACT_APP_API_BASE_URL;
  const observed = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .find((name) => name.includes("/api/auth/me/")),
  );
  return (
    configured ||
    observed?.split("/api/auth/me/")[0] ||
    "http://127.0.0.1:8000"
  )
    .replace(/\/$/, "")
    .replace(/\/api$/, "");
}

test("technician signs in and sees all 25 warehouse locations", async ({
  page,
}) => {
  await login(page, "TECHNICIAN");
  await expect(
    page.getByRole("heading", { name: "Warehouse map", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-testid^="location-"]')).toHaveCount(25);
  await expect(page.getByTestId("location-A1")).toHaveAccessibleName(
    "A1 Transfer point",
  );
});

test("load, inspect, unload and verify a location is free", async ({
  page,
  request,
}) => {
  await login(page, "TECHNICIAN");
  const id = randomUUID();
  const palletNumber = `E2E-${id}`;
  let destination: string | null = null;
  let locationId: number | null = null;
  const base = await apiBase(page);
  try {
    await page
      .getByRole("button", { name: "Load pallet", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByLabel("Pallet number", { exact: true })
      .fill(palletNumber);
    await dialog.getByLabel("Barcode", { exact: true }).fill(`BAR-${id}`);
    await dialog
      .getByLabel("Product name", { exact: true })
      .fill("Synthetic E2E widgets");
    await dialog.getByLabel("Quantity", { exact: true }).fill("12");
    const option = dialog
      .getByLabel("Destination location")
      .locator("option")
      .nth(1);
    destination = await option.textContent();
    locationId = Number(await option.getAttribute("value"));
    expect(destination).toBeTruthy();
    await dialog
      .getByLabel("Destination location")
      .selectOption(String(locationId));
    await dialog.getByRole("button", { name: "Confirm load" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Pallet loaded successfully",
    );
    const cell = page.getByTestId(`location-${destination}`);
    await expect(cell).toHaveAttribute("data-occupied", "true");
    await cell.click();
    await expect(page.getByRole("dialog")).toContainText(palletNumber);
    await expect(page.getByRole("dialog")).toContainText(
      "Synthetic E2E widgets",
    );
    await page
      .getByRole("button", { name: "Unload pallet", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Confirm unloading" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Confirm unload" }).click();
    await expect(page.getByRole("status")).toContainText(
      "Pallet unloaded successfully",
    );
    await expect(cell).toHaveAttribute("data-occupied", "false");
  } finally {
    if (locationId) {
      const access = await page.evaluate(() =>
        sessionStorage.getItem("access"),
      );
      const response = await request.get(
        `${base}/api/warehouse/locations/${locationId}/`,
        { headers: { Authorization: `Bearer ${access}` } },
      );
      const location = await response.json();
      if (location.pallet?.pallet_number === palletNumber)
        await request.post(`${base}/api/warehouse/unload/`, {
          headers: { Authorization: `Bearer ${access}` },
          data: { location: locationId },
        });
    }
  }
});

test("auditor sees history but cannot perform stock operations", async ({
  page,
  request,
}) => {
  await login(page, "AUDITOR");
  await expect(
    page.getByRole("heading", { name: "Analytics dashboard" }),
  ).toBeVisible();
  await expect(
    page.getByText("Synthetic history", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Warehouse map", exact: true }).click();
  await expect(page.locator('[data-testid^="location-"]')).toHaveCount(25);
  await expect(
    page.getByRole("button", { name: "Load pallet", exact: true }),
  ).toHaveCount(0);
  const base = await apiBase(page);
  const access = await page.evaluate(() => sessionStorage.getItem("access"));
  for (const operation of ["load", "unload"]) {
    const response = await request.post(`${base}/api/warehouse/${operation}/`, {
      headers: { Authorization: `Bearer ${access}` },
      data: {},
    });
    expect(response.status()).toBe(403);
  }
});

test("technician cannot access user management or audit dashboard", async ({
  page,
  request,
}) => {
  await login(page, "TECHNICIAN");
  await expect(page.getByRole("link", { name: "User management" })).toHaveCount(
    0,
  );
  const base = await apiBase(page);
  const access = await page.evaluate(() => sessionStorage.getItem("access"));
  expect(
    (
      await request.get(`${base}/api/users/`, {
        headers: { Authorization: `Bearer ${access}` },
      })
    ).status(),
  ).toBe(403);
  await page.goto("/users");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
});

test("unauthenticated UI redirects and API rejects access", async ({
  page,
  request,
}) => {
  await page.goto("/warehouse");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  const base = await apiBase(page);
  expect((await request.get(`${base}/api/warehouse/map/`)).status()).toBe(401);
});

test("administrator can create, reset and deactivate a synthetic account", async ({
  page,
}) => {
  await login(page, "ADMIN");
  await page.getByRole("link", { name: "User management" }).click();
  await page.getByRole("button", { name: "Create user" }).click();
  const username = `e2e_${randomUUID().slice(0, 12)}`;
  const password = randomUUID() + "!Aa";
  await page
    .getByRole("dialog")
    .getByLabel("Username", { exact: true })
    .fill(username);
  await page
    .getByRole("dialog")
    .getByLabel("Password", { exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  const row = page.getByRole("row").filter({ hasText: username });
  await expect(row).toContainText("Active");
  await row.getByRole("combobox").selectOption("AUDITOR");
  await expect(page.getByRole("status")).toContainText("Account updated");
  await row.getByRole("button", { name: "Reset password" }).click();
  await page
    .getByLabel("New password", { exact: true })
    .fill(randomUUID() + "!Aa");
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByRole("status")).toContainText("Password reset");
  await row.getByRole("button", { name: "Deactivate", exact: true }).click();
  await page.getByRole("button", { name: "Confirm deactivation" }).click();
  await expect(row).toContainText("Inactive");
});

test("another session stock change appears through polling", async ({
  page,
  request,
}) => {
  await login(page, "TECHNICIAN");
  await expect(page.locator('[data-testid^="location-"]')).toHaveCount(25);
  const base = await apiBase(page);
  const access = await page.evaluate(() => sessionStorage.getItem("access"));
  const headers = { Authorization: `Bearer ${access}` };
  const locations = await (
    await request.get(`${base}/api/warehouse/map/`, { headers })
  ).json();
  const destination = locations.find(
    (location: { is_transfer_point: boolean; pallet: unknown }) =>
      !location.is_transfer_point && !location.pallet,
  );
  expect(destination).toBeTruthy();
  const id = randomUUID();
  const cell = page.getByTestId(`location-${destination.code}`);
  try {
    const response = await request.post(`${base}/api/warehouse/load/`, {
      headers,
      data: {
        pallet_number: `POLL-${id}`,
        barcode: `POLL-B-${id}`,
        product_name: "Polling verification",
        quantity: 1,
        location: destination.id,
      },
    });
    expect(response.status()).toBe(201);
    await expect(cell).toHaveAttribute("data-occupied", "true", {
      timeout: 10000,
    });
    await cell.click();
    await expect(page.getByRole("dialog")).toContainText(`POLL-${id}`);
    await page.getByRole("button", { name: "Close", exact: true }).click();
  } finally {
    const current = await (
      await request.get(`${base}/api/warehouse/locations/${destination.id}/`, {
        headers,
      })
    ).json();
    if (current.pallet?.pallet_number === `POLL-${id}`) {
      expect(
        (
          await request.post(`${base}/api/warehouse/unload/`, {
            headers,
            data: { location: destination.id },
          })
        ).status(),
      ).toBe(200);
    }
  }
  await expect(cell).toHaveAttribute("data-occupied", "false", {
    timeout: 10000,
  });
});

test("concurrent load requests cannot double-book a location", async ({
  page,
  request,
}) => {
  await login(page, "TECHNICIAN");
  const base = await apiBase(page);
  const access = await page.evaluate(() => sessionStorage.getItem("access"));
  const headers = { Authorization: `Bearer ${access}` };
  const locations = await (
    await request.get(`${base}/api/warehouse/map/`, { headers })
  ).json();
  const destination = locations.find(
    (location: { is_transfer_point: boolean; pallet: unknown }) =>
      !location.is_transfer_point && !location.pallet,
  );
  expect(destination).toBeTruthy();
  const prefix = `RACE-${randomUUID()}`;
  try {
    const responses = await Promise.all(
      [0, 1].map((index) =>
        request.post(`${base}/api/warehouse/load/`, {
          headers,
          data: {
            pallet_number: `${prefix}-${index}`,
            barcode: `${prefix}-BAR-${index}`,
            product_name: "Concurrency verification",
            quantity: 1,
            location: destination.id,
          },
        }),
      ),
    );
    expect(
      responses.filter((response) => response.status() === 201),
    ).toHaveLength(1);
    expect(
      responses.every((response) =>
        [201, 400, 409].includes(response.status()),
      ),
    ).toBeTruthy();
    await expect(
      page.getByTestId(`location-${destination.code}`),
    ).toHaveAttribute("data-occupied", "true", { timeout: 10000 });
  } finally {
    const current = await (
      await request.get(`${base}/api/warehouse/locations/${destination.id}/`, {
        headers,
      })
    ).json();
    if (current.pallet?.pallet_number.startsWith(prefix))
      await request.post(`${base}/api/warehouse/unload/`, {
        headers,
        data: { location: destination.id },
      });
  }
});

test("shuttle status and mobile navigation are usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "TECHNICIAN");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Shuttle status" }).click();
  await expect(
    page.getByRole("heading", { name: "Shuttle status", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Shuttle battery" }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
});
