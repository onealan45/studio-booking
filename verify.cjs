const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

async function verify() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(3000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(pathToFileURL(path.join(__dirname, "index.html")).href);

    const button = (name) => page.getByRole("button", { name, exact: true });
    const status = page.getByRole("status");
    const studio = page.getByRole("region", { name: "Studio view" });
    const secondBooking = button("Book 10:00 for Alex");
    const reset = button("Reset scenario");

    await button("Confirm 10:00").click();
    assert.equal(await status.innerText(), "Appointment confirmed.");
    await reset.click();
    assert.ok(await button("Confirm 10:00").isVisible());

    await button("Custom request").click();
    await button("Send custom request").click();
    assert.equal(await status.innerText(), "Awaiting studio review.");
    await button("Approve request").click();
    assert.equal(await status.innerText(), "Custom appointment confirmed.");
    await reset.click();
    assert.ok(await button("Send custom request").isVisible());

    await button("Reschedule").click();
    assert.deepEqual(await studio.getByRole("term").allTextContents(), ["10:00 · Original", "14:00 · Requested"]);
    const slots = studio.getByRole("definition");
    await button("Request 14:00").click();
    assert.equal(await status.innerText(), "Change awaiting approval. Both times are held.");
    assert.deepEqual(await slots.allTextContents(), ["Reserved", "Held"]);
    assert.equal(await secondBooking.count(), 0);

    await button("Approve change").click();
    assert.equal(await status.innerText(), "Change approved. The 10:00 slot is available.");
    assert.deepEqual(await slots.allTextContents(), ["Available", "Reserved"]);
    assert.ok(await secondBooking.isVisible(), "Alex can book 10:00 after the owner approves the move");

    await secondBooking.click();
    assert.equal(await status.innerText(), "Both appointments are confirmed.");
    assert.deepEqual(await slots.allTextContents(), ["Reserved for Alex", "Reserved for Jamie"]);
    assert.equal(await secondBooking.count(), 0);
    assert.equal(await button("Approve change").count(), 0);
    assert.ok(await page.getByText("Alex is confirmed for 10:00. Jamie stays confirmed for 14:00.", { exact: true }).isVisible());

    await reset.click();
    assert.equal(await status.innerText(), "10:00 appointment confirmed.");
    assert.deepEqual(await slots.allTextContents(), ["Reserved", "Available"]);
    assert.ok(await button("Request 14:00").isVisible());
    assert.equal(await secondBooking.count(), 0);
    assert.deepEqual(errors, []);
    console.log("Chrome passed standard booking, custom approval, rescheduling, second booking, and resets.");
  } finally {
    await browser.close();
  }
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
