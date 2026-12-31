# Track My Cricket — portfolio demo

A consolidated, read-only Track My Cricket demo with a public player directory, individual player profiles, player comparison, and an admin console. It uses a static frontend, Node.js serverless API functions, and a bundled SQLite database. No external database, environment variables, or package installation are required.

## Sources

- **TMC:** The 2015 frontend redirects to the former Track My Cricket site and bundles a PhoneGap tutorial employee directory. The new searchable directory draws on that directory concept. Original files are preserved in `legacy/` and are not served.
- **trackmycricket.admin:** The 2017 Angular admin app listed players fetched from `/api/players`. Its listing is reimplemented at `/admin`, with additional batting, bowling, and format tables.
- **firstclass.api:** The 2018 Express API stored cricket statistics in PostgreSQL and included ESPNcricinfo import jobs. This demo preserves the player, batting, bowling, and format structure in SQLite and recreates the read endpoints.

## Data

The only API sample, `data/output.json` (copied from firstclass.api), contains three identical entries for Henry Allan. These are merged into one player. Three fictional players labeled **Fictional demo data** are generated from `data/demo-data.json` to make searching and comparison useful. Missing values remain null and display as a dash. The original PostgreSQL database is not included.

All write requests return HTTP 405. The former scraping and import routes under `/etl` return HTTP 403. SQLite is opened read-only. The build also exports `public/tracker-data.json`, which the frontend uses only if the API is unavailable and displays a notice when doing so.

## Local development

Requires Node.js 24.

```sh
npm run build
npm run lint
npm test
npm start
```

Open http://127.0.0.1:3000. Set `PORT` to use another port. `npm run dev` starts the same server.

## API

API responses use `{ "status": "success", "data": ..., "message": ... }`.

- `GET /api/tracker`: complete dataset used by the frontend
- `GET /api/players`: player list; supports `q` and `country`. The old Angular app expected a JSON-encoded string from this endpoint; the new endpoint returns the standard response object.
- `GET /api/players/:id` and `GET /api/players/type/:type`: statistics by player or format
- `GET /api/{player,batting,bowling,type}` and `GET /api/{player,batting,bowling,type}/:id`: individual record collections
- `GET /api/health`: health check

## Deploy to Vercel

After approval, import `conradlotz/TMC` into Vercel with the repository root as the project root, framework preset **Other**, and Node.js **24.x**. `vercel.json` defines the build command (`npm run build`), output directory (`public`), API data files, and page rewrites. No environment variables are needed.

Add `trackmycricket.conradlotz.com` to the Vercel project. Its CNAME already points to `cname.vercel-dns.com`; no DNS change should be necessary.

Automatic Git deployments for the `portfolio-demo` review branch are disabled in `vercel.json`. After merging into `master`, a connected Vercel project can deploy `master`. To deploy the review branch manually, use Vercel after approval.
