# JamieEFB

A personal electronic flight bag for flight simulation. It is plain HTML, CSS and JavaScript with no server, no install and no build step. There is also an optional desktop version for your PC that shows ChartFox inside the app.

## Start it

**On a computer:** download the whole folder and open `index.html` in Chrome, Edge or Firefox.

**On a tablet:** use `JamieEFB-standalone.html`. It is the same app in one file, because tablets usually open one file at a time and can't see the `css` and `js` folders beside it.

- **Android:** copy the file across and open it with a browser. If your file manager only previews it, choose *Open with* and pick the browser.
- **iPad:** the Files app only previews HTML and may not run the app. Open the file in an app that runs local HTML pages with JavaScript.

## Desktop version (optional)

ChartFox doesn't let web pages show it inside them, so `index.html` has to open charts in a separate window. The desktop version is the same EFB in its own window, and each ChartFox tab is a real mini browser inside the app.

1. Install the LTS version of [Node.js](https://nodejs.org).
2. Open the `desktop` folder and double-click **Start JamieEFB.bat**. The first start downloads Electron, which takes a few minutes and about 300 MB.
3. Log in to ChartFox in a tab. You stay logged in for next time.

On a Mac or Linux, run these in the `desktop` folder instead:

```bash
npm ci
```

```bash
npm start
```

The desktop version keeps its own settings and notes. To copy yours across, save a backup in the browser and restore it in the desktop version (**Settings > Backup and reset**).

## Connect Fenix and GSX

Open **Settings > Connections**. Each one has its own address.

| App | Default port | Same PC as the simulator | Tablet or another PC |
|---|---|---|---|
| Fenix EFB | 8083 | This device (localhost) | Another PC (IP address) |
| GSX Remote | 8744 | This device (localhost) | Another PC (IP address) |

To use a tablet:

1. On the simulator PC, open Command Prompt and run `ipconfig`. Note the **IPv4 Address**, such as `192.168.1.20`.
2. On the tablet, choose **Another PC (IP address)**, enter it, and press **Test connection**.
3. If nothing answers, check that both devices are on the same network, and allow the port through Windows Firewall for private networks.

The router can change the PC's address. Reserving it in the router settings stops that.

## What's included

- **Home:** UTC and local clocks, a flight strip, your apps, and live connection dots. The airline's logo replaces the JamieEFB logo when your callsign or flight number matches one of 46 airlines.
- **Quick notes:** a full-screen drawing pad, which can also sit beside an app. It has clearance, ATIS, vectors and taxi forms, pages, undo, stylus pressure, palm rejection and image export.
- **ChartFox:** an Airports tab for your departure, arrival, alternate, pinned and recent airports, or any ICAO code. Each airport opens in its own tab. In the desktop version the tab shows ChartFox itself; in a browser it controls a ChartFox window placed over the EFB. It can fill in the flight from SimBrief.
- **Flappy Bird:** tap, click or press Space.
- **Settings:** connections, themes, background (including your own image), sizes, apps, shortcuts, notes, on-screen keyboard, and backup.
- **Your own apps:** **Settings > Apps > Add app**. Give it a name, description, icon and website.

## Default shortcuts

| Keys | Action |
|---|---|
| Alt + H | Home |
| Alt + N | Quick notes |
| Alt + S | Settings |
| Alt + K | On-screen keyboard |
| Alt + F | Full screen |
| Alt + R | Reload the open app |
| Alt + 1, 2, 3 | Fenix, GSX, ChartFox |
| P, E, Ctrl + Z, Ctrl + Y, Page Up, Page Down | In notes: pen, eraser, undo, redo, change page |

Change them in **Settings > Shortcuts**.

## Limits set by browsers

- **Some sites refuse to load inside another page.** Set those apps to open in a new tab.
- **The on-screen keyboard can't type into embedded apps.** One site can't type into another, so Fenix and GSX use your device's keyboard.
- **Shortcuts don't work while an embedded app has focus.** Click the top bar or dock first.
- **Don't host this on an https address.** Browsers block https pages from loading `http://` addresses on your network, so Fenix and GSX would stop working from a tablet.

## Your data

Settings and notes stay in the browser on that device. Clearing browser data removes them, so use **Settings > Backup and reset** to save a copy or move your setup to another device. Your SimBrief username is sent only to simbrief.com, when you press Import.

## Changing the code

After editing `index.html`, `css` or `js`, rebuild the single-file version:

```bash
node tools/build-standalone.js
```

Run the browser checks (needs Playwright, and ports 8083 and 8744 free):

```bash
node tests/e2e.js
```

## Credits

Airline logo files come from [Flyt Wingsuit](https://github.com/leonardomoreira/flyt-wingsuit). The logos are trademarks of their airlines and are used only to show which airline a flight belongs to. No licence to the trademarks is given, so get permission before using them in anything you publish or sell.

The background shows real VOR positions approximately. It is decoration, not for navigation.
