# Hidden & Reaction

A web app for exploring possible Hidden cards, Actions, and Reactions based on your opponent's legend, and tracking how often you have seen each card.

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

Card data and image URLs are loaded from the [community Riftbound API](https://github.com/KalimbaPro/riftbound-api), including Radiance data from the official gallery. Normalized card data is cached in memory and in local storage for six hours; card images are loaded directly from the URLs provided by the API and are not downloaded by this app. Seen-card counters are also stored in your browser's local storage.

## Privacy

The app does not use accounts, analytics, or advertising cookies. Seen-card counters stay in your browser and are not sent to an app server. Card data, images, and fonts are requested from their respective providers.

## Bug reports

Please report bugs through [GitHub Issues](https://github.com/XmargaritaX/HiddenAndAction/issues/new).
