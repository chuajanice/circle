# Circle

A private social space for friends: login, home timeline (text, photos, videos, files), profile, and messages.
Next.js 16 (App Router, React 19) + TypeScript + Tailwind CSS + REST API routes.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000
```
Sign in with `mika@demo.test` (any password) or create an account. Data is in memory and resets on restart. Uploads go to `./uploads`.

## Let friends on your router open it
1. `package.json` scripts already use `-H 0.0.0.0` so the server listens on your network (change `-p 3000` for another port).
2. Find your PC's local IP (`ipconfig` on Windows, `ip a` / `ifconfig` on Linux/Mac), e.g. `192.168.1.20`.
3. Friends open `http://192.168.1.20:3000`. Allow port 3000 in your firewall if it is blocked.
4. For production: `npm run build && npm start`.

## Where to plug things in
- Database (MySQL or PostgreSQL): `lib/store.ts` is the temporary in-memory store used by every file in `app/api/*`. Add Prisma or Drizzle, set `DATABASE_URL` in `.env`, and replace the `db.*` calls with queries (users, posts, attachments, likes, messages tables).
- Authentication: `lib/auth.ts` (`getUser`) and `app/api/auth/route.ts` are mock. Swap in Auth.js (NextAuth) with the Credentials provider (hash passwords with bcrypt/argon2) and the Google provider (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`).
- Real-time chat: `components/Chat.tsx` polls every 2 seconds. For WebSocket, add a custom `server.ts` using `ws` or Socket.IO next to Next.js and replace the polling `useEffect`.

## Notes
- Needs Node 20.9 or newer.
- Next.js 14 no longer receives security fixes, so this project uses Next.js 16. Run `npm audit` now and then.
- For friends on your network, `npm run build && npm start` is more reliable than `npm run dev`.

## Audio and video calls
Calls use WebRTC; the server only passes the setup messages (`app/api/call/route.ts`).
- On the same PC, `http://localhost:3000` works as is.
- Browsers only allow camera and microphone on HTTPS (or localhost). For friends on your network run `npm run dev:https` and open the `https://<your-IP>:3000` address it prints. Friends will see a certificate warning once: choose Advanced, then Proceed.
- Set your PC's IP in `next.config.ts` (`allowedDevOrigins`).
- `npm start` (production) has no built-in HTTPS, so use `dev:https` for calls for now.
- If a call never connects, check your router for "AP / client isolation" and turn it off.
