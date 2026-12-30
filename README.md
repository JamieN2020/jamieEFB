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
3. Log in to ChartFox and Navigraph. Both logins are saved on this PC, even after you quit, until you log out or the site ends them.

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
- **Navigraph:** the SimBrief Dispatch site, embedded.
- **Documents:** a PDF viewer with two A320 checklists and the JamieEFB QRH (how to use the app, and what to do when something fails). Add your own PDFs as described below.
- **Flappy Bird:** tap, click or press Space.
- **Settings:** connections, themes, background (including your own image), sizes, apps, shortcuts, notes, on-screen keyboard, and backup.
- **Your own apps:** **Settings > Apps > Add app**. Give it a name, description, icon and website.

## Your own documents

Put PDFs in the `documents` folder. How they reach the app depends on how you open it:

| How you open it | What to do |
|---|---|
| Desktop version | Nothing. The folder is read each time you open Documents. |
| `index.html` in Chrome or Edge | Press **Connect folder** once and choose the `documents` folder. The browser may ask again when you reopen the EFB. |
| Firefox, Safari or a tablet | These can't read folders. Press **Add PDFs** and choose the files. They are stored on that device. |

To build your own PDFs into the app so they show everywhere, including in the single file for tablets, run these two commands (needs Node.js):

```bash
node tools/build-documents.js
```

```bash
node tools/build-standalone.js
```

## Default shortcuts

| Keys | Action |
|---|---|
| Alt + H | Home |
| Alt + N | Quick notes |
| Alt + S | Settings |
| Alt + K | On-screen keyboard |
| Alt + F | Full screen |
| Alt + R | Reload the open app |
| Alt + 1, 2, 3, 4, 5 | Fenix, GSX, ChartFox, Documents, Navigraph |
| P, E, Ctrl + Z, Ctrl + Y, Page Up, Page Down | In notes: pen, eraser, undo, redo, change page |

Change them in **Settings > Shortcuts**.

## Staying logged in

- **Desktop version:** log in to ChartFox and Navigraph once each, inside the app. Anyone who can use your account on this PC can open them too, so log out on the site if you share it.
- **Browser:** Navigraph's login page doesn't work inside another page. Press **Sign in** above the page, log in in the window, then close it. The embedded page then uses that login. This needs a browser that shares logins with embedded pages. Chrome and Edge normally do. Firefox, Safari and private windows may not, so use **Open in a new tab** there. How long a login lasts is up to your browser and the site.

## Limits set by browsers

- **Some sites refuse to load inside another page.** Set those apps to open in a new tab.
- **The on-screen keyboard can't type into embedded apps.** One site can't type into another, so Fenix and GSX use your device's keyboard.
- **Shortcuts don't work while an embedded app has focus.** Click the top bar or dock first.
- **Don't host this on an https address.** Browsers block https pages from loading `http://` addresses on your network, so Fenix and GSX would stop working from a tablet.

## Your data

Settings, notes and added PDFs stay in the browser on that device. Clearing browser data removes them, so use **Settings > Backup and reset** to save a copy or move your setup to another device. PDFs you added are not in the backup. Your SimBrief username is sent only to simbrief.com, when you press Import.

## Changing the code

After editing `index.html`, `css` or `js`, rebuild the single-file version:

```bash
node tools/build-standalone.js
```

The QRH is made from `docs/qrh/qrh.html`. After editing it, run this and then the two commands under **Your own documents** (needs Playwright):

```bash
node tools/build-qrh.js
```

Run the browser checks (needs Playwright, and ports 8083 and 8744 free):

```bash
node tests/e2e.js
```

## Credits

The A320/A321 checklist is by [Fly UK](https://www.flyuk.aero) and remains theirs. PDFs are drawn by Mozilla's [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0, licence in `js/vendor`). The QRH uses the B612 and Barlow Condensed fonts (SIL Open Font License, in `docs/qrh/fonts`).

Airline logo files come from [Flyt Wingsuit](https://github.com/leonardomoreira/flyt-wingsuit). The logos are trademarks of their airlines and are used only to show which airline a flight belongs to. No licence to the trademarks is given, so get permission before using them in anything you publish or sell.

The background shows real VOR positions approximately. It is decoration, not for navigation.
