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

To manually hide individual cards from all matchup lists, add their API IDs to `HIDDEN_CARD_IDS` in `src/card-exclusions.ts`. It currently excludes Ember Monk and the Seal cards, whose rules text contains mechanic markers that should not make them playable as Hidden or Reactions. Actions and Reactions are identified from their timing reminder or the explicit “You may play me as a [Action/Reaction]” rule; Hidden still requires its complete hide timing reminder.

Seen counts (stored separately for Hidden and Reactions), favorites, and the selected theme are saved in each visitor's browser storage. Friends can use the same hosted site, but their counters and favorites remain private to their own browser and do not sync between devices. Existing seen counters in browser storage are imported on first launch.

The built-in popular favorites are fixed per opponent legend in `src/base-favorites.ts`, split into `popularHidden` and `popularReactions` arrays. Actions and Reactions both go in `popularReactions`. The initial lists use RiftDecks' [Radiance Post-Ban metagame](https://riftdecks.com/legends?metagame_id=6), selecting eligible cards classified as Core or Flex with at least 35% presence for that legend. Entries from Ezreal onward are supplemented with eligible cards from the best-placing available deck in [RiftDecks metagame 5 over the last month](https://riftdecks.com/legends?metagame_id=5&minimum_players=&date_range=last_month&top_percent=&relevance=&hide_banned=0&start_date=&end_date=), including the sideboard; event size breaks ties. Legends without an available decklist remain unchanged. These favorites are always shown first and marked “POPULAR”; visitors can still add their own favorites separately.

## Privacy

The app does not use accounts, analytics, or advertising cookies. Tracking data and the selected color theme are stored in the visitor's browser and are not sent to an app server. Card data, images, and fonts are requested from their respective providers.

## Deployment

The app is configured for GitHub Pages at <https://xmargaritax.github.io/HiddenAndAction/>. The GitHub Actions workflow builds the static site and deploys the `dist` directory whenever changes are pushed to `main`.

To enable deployment, open the repository's **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. After pushing these changes to `main`, follow the **Deploy to GitHub Pages** workflow under **Actions**. When it succeeds, share the URL above; each visitor's tracking data and favorites stay in their own browser.

## Bug reports

Please report bugs through [GitHub Issues](https://github.com/XmargaritaX/HiddenAndAction/issues/new).
