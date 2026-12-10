# Spotify Now Playing

Cartão SVG com a música que está tocando agora no Spotify, para usar no README do GitHub.
Um workflow do GitHub Actions gera `now-playing.svg` a cada 15 minutos e commita quando a música muda.

## Configuração

1. Crie um app em https://developer.spotify.com/dashboard com o Redirect URI `http://127.0.0.1:8888/callback`.
2. Obtenha o refresh token no seu computador:
   ```
   SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=... node scripts/get-refresh-token.mjs
   ```
3. Em *Settings → Secrets and variables → Actions*, crie `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` e `SPOTIFY_REFRESH_TOKEN`.
4. Rode o workflow "Now Playing" pela aba *Actions* (Run workflow).
5. No README do seu perfil, adicione:
   ```markdown
   ![Tocando agora no Spotify](https://raw.githubusercontent.com/okantato/spotify-now-playing/main/now-playing.svg)
   ```
