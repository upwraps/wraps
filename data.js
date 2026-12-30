// ============================================================
//  SITE CONTENT — edit this file to change what the site shows
// ============================================================

// ---------- RELEASES: 20 slots ----------
// Fill a slot by giving it a name. Empty slots (name: "") show as "Open slot".
//   name        e.g. "Grey Client"
//   category    e.g. "Minecraft Clients"
//   description short text
//   version     e.g. "1.0.0"
//   date        "YYYY-MM-DD"
//   status      "working" | "updating" | "broken"
//   image       image URL or "files/grey.png" (optional)
//   tags        e.g. ["JAR", "Fabric 1.21"]
//   download    link to the file: "files/GreyClient.jar" or a Modrinth file URL
//   modrinth    Modrinth project page (optional, shows a Modrinth button)
//   source      source code link (optional)
//   notes       list of changelog lines (optional)
const slot = () => ({ name: "", category: "", description: "", version: "", date: "", status: "working", image: "", tags: [], download: "", modrinth: "", source: "", notes: [] });

window.RELEASES = [
  slot(), // 1  e.g. Grey Client
  slot(), // 2  e.g. dihrill
  slot(), // 3
  slot(), // 4
  slot(), // 5
  slot(), // 6
  slot(), // 7
  slot(), // 8
  slot(), // 9
  slot(), // 10
  slot(), // 11
  slot(), // 12
  slot(), // 13
  slot(), // 14
  slot(), // 15
  slot(), // 16
  slot(), // 17
  slot(), // 18
  slot(), // 19
  slot(), // 20
];

// Example of a filled slot (copy into one of the slots above):
// { name: "Grey Client", category: "Minecraft Clients", description: "Clean PvP client.", version: "1.0.0",
//   date: "2027-01-01", status: "working", image: "", tags: ["JAR", "Fabric 1.21"],
//   download: "https://cdn.modrinth.com/data/XXXX/versions/YYYY/grey-client.jar",
//   modrinth: "https://modrinth.com/mod/grey-client", source: "", notes: ["First release"] },

// ---------- SCRIPTS ----------
// { name, description, code, tags: [] }
window.SCRIPTS = [];

// ---------- REVIEWS (paste in the ones you want to show) ----------
// { name, stars: 1-5, text, release: "Grey Client", date: "YYYY-MM-DD" }
window.REVIEWS = [];

// ---------- KNOWN RATTERS ----------
// { name, ids: ["discord id"], clients: ["fake client name"], type: "RAT / Stealer", reason, proof: "link", added: "YYYY-MM-DD" }
window.RATTERS = [];

// ---------- UPDATES ----------
window.UPDATES = [
  {
    title: "New site",
    date: "2026-12-30",
    body: "Wraps has a new home. Log in with Discord to get in.",
    added: ["Discord login: you need to be in the server to use the site.", "20 release slots.", "Jar scanner that runs in your browser.", "Themes and fonts in the customize menu."],
  },
];

// ---------- FAQ ----------
window.FAQ = [
  { group: "getting in", q: "why do i have to log in with discord?", a: "the site is for server members only. logging in only lets the site check your username and which servers you're in. it can't read your messages or do anything on your account." },
  { group: "getting in", q: "it says i'm not in the server", a: "join with the button on the login page, then press check again. if you left and rejoined, log out and back in." },
  { group: "ratting & trust", q: "do we rat people?", a: "no. every jar here can be dropped in the scanner so you can check it yourself before running it." },
  { group: "ratting & trust", q: "what is a rat?", a: "a rat (remote access trojan) is hidden code that gives someone else control of your pc. in minecraft clients it's usually a token logger or stealer that grabs your discord token, minecraft session or saved passwords and sends them off, often through a discord webhook." },
  { group: "ratting & trust", q: "how do i report a ratter?", a: "open a ticket in the discord with proof. once it's checked they get added to known ratters." },
  { group: "downloads", q: "where are the files hosted?", a: "on modrinth or right here on the site. the download button always shows where it goes." },
  { group: "downloads", q: "my antivirus flagged a jar", a: "run it through the scanner first. if it looks clean and you still aren't sure, ask in the discord before running it." },
];
