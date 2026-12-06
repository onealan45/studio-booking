# LUMI Nail Studio

Lumi is a booking and appointment management system for a one-person nail studio in Taiwan. Open the review site to try the original Traditional Chinese booking and studio screens with fictional contact details. Each browser gets its own booking space. LINE notifications are disabled for reviewers.

[Open Lumi](https://studio-booking.ylliuzz.chatgpt.site/)

## Browser-based booking fallback

When the Windows host is offline, the same link loads Studio Booking. This repository contains that browser-based appointment book and its reproducible Chrome test.

## Manage appointments

1. Enter a client name and choose a service, date, and time.
2. Select **Book appointment** for a manicure. For custom nail art, select **Request custom appointment**, then **Approve request** in the schedule.
3. To move a confirmed appointment, select **Reschedule**, choose a new date and time, and select **Request change**. Both times remain held.
4. Select **Approve change** to confirm the new time and release the original time for another client.

Appointments stay in this browser profile for the site address. Clearing the site’s data also clears its appointments.

## Run locally

From the directory that contains this README, run the following command. Open `http://127.0.0.1:8000/` in Chrome.

```sh
python -m http.server 8000 --bind 127.0.0.1
```

## Verify in Chrome

Install Node.js and Google Chrome. From the same directory, run these commands. The check runs its own local server and uses a clean browser profile.

```sh
npm install --no-save --no-package-lock playwright
node verify.cjs
```

If Playwright is already installed elsewhere, set `PLAYWRIGHT_MODULE` to its module path and run `node verify.cjs`.
