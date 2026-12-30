# Wraps site

A static site for GitHub Pages. Only people in your Discord server can get past the login page.

## Files

| File | What it's for |
|---|---|
| `config.js` | Site name, Discord IDs, invite link, webhooks, announcement banner |
| `data.js` | Everything the site shows: the 20 release slots, scripts, reviews, known ratters, updates, FAQ |
| `files/` | Put your own jars, zips and images here |
| `index.html`, `app.js`, `style.css`, `logo.svg` | The site itself. You don't need to touch these |

## 1. Put it on GitHub Pages

1. Make a new public repo, for example `wraps`. If you name it `yourname.github.io`, the site lives at `https://yourname.github.io/`.
2. Upload every file in this folder (keep `.nojekyll`).
3. Go to **Settings → Pages**, set **Source** to *Deploy from a branch*, pick `main` and `/ (root)`, then save.
4. After a minute the site is at `https://yourname.github.io/wraps/`.

## 2. Set up the Discord login

1. Go to https://discord.com/developers/applications and click **New Application**.
2. Open **OAuth2**:
   - Copy the **Client ID** and put it in `config.js` as `discordClientId`.
   - Under **Redirects**, add your exact site URL, including the trailing slash, for example `https://yourname.github.io/wraps/`. To test on your PC, also add `http://localhost:8080/`.
3. In Discord, turn on **Settings → Advanced → Developer Mode**. Right-click your server, choose **Copy Server ID**, and put it in `config.js` as `discordGuildId`.
4. Set `discordInvite` to your server's invite link.

The login only asks for `identify` and `guilds`: the user's name and their list of servers. The site rechecks membership every 10 minutes, so anyone who leaves the server gets locked out.

> **Heads up:** GitHub Pages only hosts static files, so this login is a soft lock. It keeps out normal people, but someone who knows what they're doing can read `data.js` and open the download links directly. To properly lock the downloads, they'd need to sit behind a small server, such as a Cloudflare Worker, that does the Discord check.

## 3. Fill a release slot

Open `data.js` and replace one of the `slot()` lines with your release:

```js
{ ...slot(), name: "Grey Client", category: "Minecraft Clients", description: "Clean PvP client.",
  version: "1.0.0", date: "2027-01-01", status: "working", tags: ["JAR", "Fabric 1.21"],
  download: "https://cdn.modrinth.com/data/XXXX/versions/YYYY/grey-client.jar",
  modrinth: "https://modrinth.com/mod/grey-client", notes: ["First release"] },
```

- `download` can be a Modrinth file link or a file in this repo, such as `files/GreyClient.jar`. GitHub blocks files over 100 MB, so host big files on Modrinth.
- `image` is optional: an image link or `files/grey.png`.
- `status` is `working`, `updating` or `broken`.
- Empty slots show as "Open slot". Members can hide them with the toggle on the Releases page.

## 4. Suggestions and reviews (optional)

To get suggestions and reviews sent to a Discord channel, create a webhook (**Channel settings → Integrations → Webhooks**) and paste its URL into `suggestionsWebhook` and/or `reviewsWebhook` in `config.js`. Leave them empty and those pages point people to your Discord instead.

Anyone who reads the page code can see a webhook URL and could spam it. Use a separate channel for it, and delete and remake the webhook if it gets abused.

To show reviews on the site, copy the good ones into `REVIEWS` in `data.js`.

## Testing on your PC

From this folder, run `python -m http.server 8080` and open http://localhost:8080/. If you haven't set up Discord yet, use the **Preview without login** button. It only shows up on localhost.
