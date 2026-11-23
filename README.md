# Hidden & Reaction

A web app for exploring possible Hidden cards, Actions, and Reactions based on your opponent's legend, tracking how often you have seen each card, and marking matchup favorites.

## Development

Requires Node.js and npm.

```sh
npm install
npm run dev
```

To run a production build:

```sh
npm run build
```

Card data and image URLs are loaded from one endpoint of the [community Riftbound API](https://github.com/KalimbaPro/riftbound-api), including Radiance data from the official gallery. The app fetches its paginated catalog from that endpoint, normalizes it once, and caches the result in memory and in local storage for six hours. Card images are loaded directly from the returned URLs; domain icons, glyphs, and fonts are separate static assets, not additional card-data APIs.

The Vite development server also provides a local-only tracking endpoint. Seen counts (stored separately for Hidden and Reactions) and favorites are automatically written to `data/card-tracking.json`, grouped by legend ID and card ID. Existing counters in browser storage are imported on first launch. The JSON file is created when the app first starts and is ignored by Git so personal tracking data is not committed.

## Privacy

The app does not use accounts, analytics, or advertising cookies. Tracking data is stored by the local development server on this computer and is not sent to a remote app server. Card data, images, and fonts are requested from their respective providers.

## Bug reports

Please report bugs through [GitHub Issues](https://github.com/XmargaritaX/HiddenAndAction/issues/new).
