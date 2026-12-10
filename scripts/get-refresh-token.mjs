// Gera o SPOTIFY_REFRESH_TOKEN uma única vez.
// Uso: SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=... node scripts/get-refresh-token.mjs
import http from "node:http";

const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET } = process.env;
if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET) {
  console.error("Defina SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET.");
  process.exit(1);
}

const REDIRECT_URI = "http://127.0.0.1:8888/callback"; // precisa estar cadastrado no app do Spotify
const SCOPE = "user-read-currently-playing";

const authorizeUrl =
  "https://accounts.spotify.com/authorize?" +
  new URLSearchParams({
    response_type: "code",
    client_id: SPOTIFY_CLIENT_ID,
    scope: SCOPE,
    redirect_uri: REDIRECT_URI,
  });

console.log("Abra este link no navegador e autorize o app:\n\n" + authorizeUrl + "\n");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT_URI);
  if (url.pathname !== "/callback") {
    res.writeHead(404).end("Não encontrado");
    return;
  }

  const error = url.searchParams.get("error");
  const code = url.searchParams.get("code");
  if (error || !code) {
    res.writeHead(400).end(`Erro na autorização: ${error ?? "código ausente"}`);
    console.error("Erro na autorização:", error ?? "código ausente");
    server.close();
    return;
  }

  try {
    const basic = Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64");
    const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
      }),
    });
    const data = await tokenRes.json();
    if (!tokenRes.ok || !data.refresh_token) {
      throw new Error(`Spotify respondeu ${tokenRes.status}: ${JSON.stringify(data)}`);
    }

    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Pronto! Pode fechar esta aba e voltar ao terminal.");
    console.log(`\nSPOTIFY_REFRESH_TOKEN=${data.refresh_token}\n`);
    console.log("Guarde esse valor como secret no GitHub e não o compartilhe.");
  } catch (err) {
    res.writeHead(500).end("Falha ao trocar o código por token. Veja o terminal.");
    console.error(err);
  } finally {
    server.close();
  }
});

server.listen(8888, "127.0.0.1", () => {
  console.log("Aguardando o retorno do Spotify em http://127.0.0.1:8888/callback ...");
});
