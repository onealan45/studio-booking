# Studio Booking demo

This interactive case study simulates standard bookings, owner approval for custom nail art, and rescheduling for a one-person nail studio. All appointments are fictional. The demo runs in the browser with HTML, CSS, and JavaScript.

## Try the rescheduling flow

1. Open `index.html` in a browser and select **Reschedule**.
2. Select **Request 14:00**. Jamie keeps 10:00 while the studio holds 14:00 for review.
3. Select **Approve change**. Jamie moves to 14:00 and the studio releases 10:00.
4. Select **Book 10:00 for Alex**. The studio calendar shows Alex at 10:00 and Jamie at 14:00.
5. Select **Reset scenario** to restore Jamie's original appointment.

## Verify in Chrome

Install Node.js and Google Chrome. Run these commands in the directory that contains `index.html`.

```sh
npm install --no-save --no-package-lock playwright
node verify.cjs
```

If you already have Playwright installed elsewhere, set `PLAYWRIGHT_MODULE` to that module's path and run `node verify.cjs`. The check opens the demo in Chrome and verifies all three scenarios, the slot assignments, and resets.
