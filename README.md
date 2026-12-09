# Owlet

Owlet is a task assistant for adults with ADHD. It is built around the hardest part for many of us: starting. The app is split into seven areas (work, hobbies, money, fitness, focus, sleep and household), and each one uses a simple method that suits it. A "wand" button looks at all of them and suggests one thing to do now. Reminders arrive as owls. Everything is stored in the browser, with no account and no server. The interface is in Spanish.

**Live demo:** https://viferriffo.github.io/Owlet/

![Owlet home screen on desktop](screenshots/desktop.jpg)

## Features

- Tasks, notes and a log of finished work for each area. Everything you complete goes to a trophy room.
- The wand suggests the next task based on what is pending and the time of day. If you don't like the suggestion, you can ask for another one.
- Reminders for any task with a date and time, plus four optional daily reminders (plan your day, move, log expenses, get ready for bed). Each reminder can also be exported to your phone's calendar as an `.ics` file.
- A different method in each area:
  - Work: an important/urgent matrix and three tasks for the day.
  - Hobbies: one active project at a time, with practice measured in minutes.
  - Money: monthly budget envelopes, a 72-hour wait before purchases, recurring bills and a savings jar.
  - Fitness: a small weekly goal and guided routines with a timer.
  - Focus: a 10, 25 or 45 minute timer with background sound (brown noise, rain or a 432 Hz tone) and a place to park distractions.
  - Sleep: a bedtime checklist, a sound that turns itself off and a sleep diary.
  - Household: a chore rotation that only shows what is due today.
- A quick capture button that saves a task, note or win in a couple of seconds.
- Works offline. Data can be backed up to a JSON file and restored on another device.
- No streaks to break and no red numbers.

The reasoning behind each area's method is explained in [METODO.md](METODO.md) (in Spanish).

<img src="screenshots/mobile.jpg" alt="Work area on a phone" width="300">

## Built with

- HTML5, CSS3 and JavaScript (no frameworks, no build step)
- Service worker and Web App Manifest (installable, works offline)
- Web Audio API (all sounds are generated in the browser, with no audio files)
- Notifications API, Screen Wake Lock API, Web Share API and Storage API
- localStorage for data
- Google Fonts (Cinzel, Cinzel Decorative, EB Garamond, IM Fell English)

## Run locally

Clone the repository:

```bash
git clone https://github.com/Viferriffo/Owlet.git
cd Owlet
```

You can open `index.html` directly in the browser, but the service worker (offline mode and notifications) only runs over `http://localhost` or HTTPS. To try the full app, serve the folder with any static server, for example:

```bash
npx serve
```

Then open the address it prints (usually http://localhost:3000).

## Install as an app

1. Open https://viferriffo.github.io/Owlet/ in Chrome, on a computer or on Android.
2. On a computer, click the install icon at the right end of the address bar. On Android, open the menu (three dots) and choose **Install app** or **Add to home screen**.
3. Owlet opens in its own window and keeps working without a connection.

On iPhone, open the page in Safari, tap Share and choose **Add to Home Screen**.

## Notes

Reminders arrive while the app is open or running in the background. To get a reminder when the app is fully closed, add it to your calendar from the task.

Owlet is a tool, not a treatment. For adult ADHD, the treatment with the strongest evidence starts with a professional evaluation.
