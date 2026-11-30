# مؤشر الأسهم

Static EGX dashboard. Data is free and may differ from your broker. Not a recommendation.

- `pipeline/`: fetch.py (prices), fetch_extra.py (sector indices, news), export.py (writes src/data.ts)
- `src/`: React app. `npm ci && npm run build` outputs `dist/`.
- `.github/workflows/refresh.yml`: runs the pipeline Sun-Thu after the close and deploys to GitHub Pages.
