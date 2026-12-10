// Gera um cartão SVG com a música que está tocando agora no Spotify.
// Uso: node scripts/now-playing.mjs [caminho-de-saida.svg]
import { writeFile } from "node:fs/promises";

const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
const outputPath = process.argv[2] ?? "now-playing.svg";

if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
  console.error("Defina SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET e SPOTIFY_REFRESH_TOKEN.");
  process.exit(1);
}

const W = 420;
const H = 120;

const escapeXml = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
  );

const fit = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

async function getAccessToken() {
  const basic = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: SPOTIFY_REFRESH_TOKEN,
    }),
  });
  if (!res.ok) throw new Error(`Falha ao renovar o token: ${res.status} ${await res.text()}`);
  return (await res.json()).access_token;
}

async function getNowPlaying(token) {
  const res = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204) return null; // nada tocando
  if (!res.ok) throw new Error(`Falha em currently-playing: ${res.status} ${await res.text()}`);

  const data = await res.json();
  if (!data.item || data.currently_playing_type !== "track") return null; // podcast, anúncio etc.

  const images = data.item.album.images; // ordenadas da maior para a menor
  const cover = images.find((img) => img.width <= 300) ?? images.at(-1);

  return {
    title: data.item.name,
    artist: data.item.artists.map((a) => a.name).join(", "),
    isPlaying: data.is_playing,
    coverUrl: cover?.url ?? null,
  };
}

// Embute a capa em base64: o GitHub não busca imagens externas dentro de SVGs.
async function imageToDataUri(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
    return `data:${type};base64,${base64}`;
  } catch {
    return null;
  }
}

function wrap(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="'Segoe UI', Ubuntu, Helvetica, Arial, sans-serif">
${body}
</svg>
`;
}

function equalizer(isPlaying) {
  const bars = [
    { x: 378, delay: 0 },
    { x: 388, delay: 0.3 },
    { x: 398, delay: 0.6 },
  ];
  return bars
    .map(({ x, delay }) => {
      if (!isPlaying) {
        return `<rect x="${x}" y="88" width="4" height="8" rx="1" fill="#1db954"/>`;
      }
      return `<rect x="${x}" y="92" width="4" height="4" rx="1" fill="#1db954">
    <animate attributeName="height" values="4;16;8;14;4" dur="0.9s" begin="${delay}s" repeatCount="indefinite"/>
    <animate attributeName="y" values="92;80;88;82;92" dur="0.9s" begin="${delay}s" repeatCount="indefinite"/>
  </rect>`;
    })
    .join("\n");
}

function render(track, coverDataUri) {
  const background = `<rect width="${W}" height="${H}" rx="12" fill="#121212"/>`;

  if (!track) {
    return wrap(`${background}
<text x="24" y="58" fill="#ffffff" font-size="17" font-weight="600">Nada tocando agora</text>
<text x="24" y="82" fill="#b3b3b3" font-size="13">Quando você ouvir algo no Spotify, aparece aqui.</text>
<text x="24" y="104" fill="#1db954" font-size="11">♪ Spotify</text>`);
  }

  const cover = coverDataUri
    ? `<clipPath id="cover"><rect x="16" y="16" width="88" height="88" rx="8"/></clipPath>
<image href="${coverDataUri}" x="16" y="16" width="88" height="88" clip-path="url(#cover)" preserveAspectRatio="xMidYMid slice"/>`
    : `<rect x="16" y="16" width="88" height="88" rx="8" fill="#282828"/>
<text x="60" y="68" text-anchor="middle" fill="#b3b3b3" font-size="28">♪</text>`;

  const status = track.isPlaying ? "Tocando agora" : "Pausado";

  return wrap(`${background}
${cover}
<text x="124" y="50" fill="#ffffff" font-size="17" font-weight="600">${escapeXml(fit(track.title, 26))}</text>
<text x="124" y="74" fill="#b3b3b3" font-size="14">${escapeXml(fit(track.artist, 34))}</text>
<text x="124" y="98" fill="#1db954" font-size="11">${status} · Spotify</text>
${equalizer(track.isPlaying)}`);
}

try {
  const token = await getAccessToken();
  const track = await getNowPlaying(token);
  const cover = track?.coverUrl ? await imageToDataUri(track.coverUrl) : null;
  await writeFile(outputPath, render(track, cover));
  console.log(
    track
      ? `Atualizado: ${track.title} – ${track.artist}`
      : "Nada tocando; cartão de placeholder gerado.",
  );
} catch (err) {
  // Sai com erro para o workflow não sobrescrever o último cartão com lixo.
  console.error(err);
  process.exit(1);
}
