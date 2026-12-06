const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createServer } = require("node:http");
const path = require("node:path");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const files = {
	"/": ["index.html", "text/html"],
	"/style.css": ["style.css", "text/css"],
	"/booking.js": ["booking.js", "text/javascript"]
};

const server = createServer((request, response) => {
	if (request.url === "/favicon.ico") {
		response.writeHead(204).end();
		return;
	}
	const asset = files[request.url];
	if (!asset) {
		response.writeHead(404).end();
		return;
	}
	const [file, type] = asset;
	response.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
	response.end(readFileSync(path.join(__dirname, file)));
});

async function verify(url) {
	const browser = await chromium.launch({ channel: "chrome" });
	try {
		const context = await browser.newContext({ timezoneId: "UTC", viewport: { width: 390, height: 844 } });
		context.setDefaultTimeout(4500);
		const page = await context.newPage();
		const errors = [];
		for (const event of ["pageerror", "requestfailed"]) {
			page.on(event, (error) => errors.push(String(error)));
		}
		page.on("console", (message) => {
			if (message.type() === "error") errors.push(message.text());
		});

		const bookingDay = new Date();
		bookingDay.setUTCDate(bookingDay.getUTCDate() + 2);
		const firstDay = bookingDay.toISOString().slice(0, 10);
		bookingDay.setUTCDate(bookingDay.getUTCDate() + 1);
		const secondDay = bookingDay.toISOString().slice(0, 10);
		const schedule = page.getByRole("region", { name: "Schedule" });
		const appointment = (name) => schedule.getByRole("listitem").filter({
			has: page.getByRole("heading", { name, exact: true })
		});
		const button = (name) => page.getByRole("button", { name, exact: true });
		const time = (label) => page.getByRole("radio", { name: label, exact: true });
		const date = page.getByLabel("Date", { exact: true });
		const name = page.getByLabel("Client name");
		const service = page.getByLabel("Service");

		await page.goto(url);
		await page.getByRole("heading", { name: "Studio appointment book" }).waitFor();
		await page.getByText("Your appointments will appear here.").waitFor();
		await date.fill(firstDay);
		await name.fill("Jamie Rivera");
		await time("10:00").check();
		await button("Book appointment").click();
		await appointment("Jamie Rivera").getByText("Confirmed", { exact: true }).waitFor();
		assert.ok(await time("10:00 Reserved").isDisabled());

		await service.selectOption("custom");
		await name.fill("Lee Chen");
		await page.getByLabel("Design notes").fill("Dark green with a gold accent");
		await time("11:30").check();
		await button("Request custom appointment").click();
		await appointment("Lee Chen").getByText("Awaiting approval").waitFor();
		assert.ok(await time("11:30 Held").isDisabled());

		await page.reload();
		await date.fill(firstDay);
		assert.ok(await appointment("Lee Chen").getByText("Dark green with a gold accent").isVisible());
		await appointment("Lee Chen").getByRole("button", { name: "Approve request" }).click();
		await appointment("Lee Chen").getByText("Confirmed", { exact: true }).waitFor();
		assert.ok(await time("11:30 Reserved").isDisabled());

		const jamie = appointment("Jamie Rivera");
		await jamie.getByRole("button", { name: "Reschedule" }).click();
		await jamie.getByLabel("New date").fill(secondDay);
		await jamie.getByLabel("New time").selectOption("14:00");
		await jamie.getByRole("button", { name: "Request change" }).click();
		await jamie.getByText("Change pending").waitFor();
		assert.ok(await time("10:00 Reserved").isDisabled());
		await date.fill(secondDay);
		assert.ok(await time("14:00 Held").isDisabled());

		await page.reload();
		await jamie.getByText("Change pending").waitFor();
		await jamie.getByRole("button", { name: "Approve change" }).click();
		await jamie.getByText("Confirmed", { exact: true }).waitFor();
		assert.match(await jamie.innerText(), /14:00/);
		assert.doesNotMatch(await jamie.innerText(), /10:00/);
		await date.fill(secondDay);
		assert.ok(await time("14:00 Reserved").isDisabled());
		await date.fill(firstDay);

		await name.fill("Alex Ortiz");
		await time("10:00").check();
		await button("Book appointment").click();
		await appointment("Alex Ortiz").getByText("Confirmed", { exact: true }).waitFor();
		assert.ok(await time("10:00 Reserved").isDisabled());

		const secondTab = await context.newPage();
		await secondTab.goto(url);
		await secondTab.getByLabel("Date", { exact: true }).fill(firstDay);
		await secondTab.getByLabel("Client name").fill("Morgan Lee");
		await secondTab.getByRole("radio", { name: "15:30", exact: true }).check();
		await name.fill("Riley Park");
		await time("15:30").check();
		await button("Book appointment").click();
		await appointment("Riley Park").getByText("Confirmed", { exact: true }).waitFor();
		await secondTab.getByRole("button", { name: "Book appointment", exact: true }).click();
		await secondTab.getByRole("status").getByText("That time is unavailable. Choose another time.").waitFor();
		await secondTab.close();

		await page.reload();
		await appointment("Alex Ortiz").getByText("Confirmed", { exact: true }).waitFor();
		assert.equal(await schedule.getByRole("listitem").count(), 4);
		assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

		const screenshots = process.env.BOOKING_SCREENSHOT_DIR;
		if (screenshots) {
			await date.fill(firstDay);
			await page.screenshot({ path: path.join(screenshots, "studio-booking-phone.png"), fullPage: true });
			await page.setViewportSize({ width: 1440, height: 940 });
			await page.screenshot({ path: path.join(screenshots, "studio-booking-desktop.png"), fullPage: true });
		}
		assert.deepEqual(errors, []);
		console.log("Chrome passed booking, custom approval, date changes, slot holds, original-slot release, browser persistence, and stale-tab conflict handling.");
	} finally {
		await browser.close();
	}
}

server.listen(0, "127.0.0.1", async () => {
	try {
		await verify(`http://127.0.0.1:${server.address().port}/`);
	} catch (error) {
		console.error(error);
		process.exitCode = 1;
	} finally {
		server.close();
	}
});
