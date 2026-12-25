# Lock Check

[Live App](https://peterkuo.github.io/lock-check/) · [Directory](https://peterkuo.github.io/webApps/)

A tactile mechanical toggle switch board for peace of mind before leaving home. Flip each switch (default: gas stove, air conditioner, door deadbolt, windows, keys & wallet) to hear a crisp synthesized click, turn the indicator peace-of-mind green, and stamp the exact local time. Open the page halfway down the street to verify everything at a glance. Works on iPhone, iPad, Android phones and tablets, and desktop browsers — 100% offline.

## Features

- **5 industrial toggle switches (customizable 1–6)**: Default items are gas stove, air conditioner, door deadbolt, windows, and keys & wallet. Rename, swap icons, add, or remove switches inside **? → Customize switches**.
- **Accidental-tap protection**: Only the machined lever responds to clicks/taps, keeping labels and timestamps freely selectable and safe when glancing on the go.
- **Crisp synthesized click sound**: Generated locally with Web Audio API on each toggle (no external audio files, no background silent loops). Mute or test anytime under **? → Preferences**.
- **Exact monospace timestamps & daily morning auto-reset**: Records `HH:MM:SS` in tabular monospace so numbers never jitter. Automatically clears after the chosen morning hour (default `04:00`, configurable to Off / 03:00–06:00).
- **Two-step Reset all with Undo**: Prevents accidental clearing while letting you recover previous timestamps immediately after resetting.
- **Share from Help (?)**: Kept out of the main board for a calm, clutter-free layout.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/lock-check/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, switch names, timestamps, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Active checked switches prevent mid-session reloads so your checklist is not interrupted. Both modes work offline with their last complete copy.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone fixed version (`offline.html`). It never updates itself even when online; download again after updating the website.

For iPhone and iPad, use Safari’s Share menu and **Add to Home Screen**. For Android phones and tablets, open Chrome’s menu and choose **Install** or **Add to Home screen**. Launch once online to cache the app.

Automatic uses the browser’s primary language or English if unsupported. Choose from 18 languages.

## Privacy & limitations

All switch names, timestamps, and preferences are stored strictly in this device’s `localStorage`. Nothing is ever uploaded. Clearing browser site data removes saved state. On iOS, the hardware Ring/Silent switch or low volume may mute Web Audio clicks.

## Version history

Open **?** and expand **Version history** while online to open a fixed earlier release in a separate tab or download its standalone HTML. Each release keeps separate storage.

## Development

Requires Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the local preview](http://127.0.0.1:4173/). Publish on clean `main` with `node tools/publish.mjs` (or via sibling `webapp-kit/tools/publish-app.mjs lock-check --publish --queue`).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
