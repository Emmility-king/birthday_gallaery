# Lumière · Spatial Memory Corridor
Next.js 16 · React 19 · Tailwind v4 · Motion · Lenis · lucide-react

    npm install
    npm run dev

Edit frames (title, date, size, x/y position, colours) in `lib/frames.ts`.
To use real photos, replace the gradient `background` in `components/Corridor.tsx` with `backgroundImage: url(...)`.

### Admin video deletion

Set `VIDEO_DELETE_PASSWORD` in the server environment to enable deleting videos from `public/wishes`. Keep it server-only; do not use a `NEXT_PUBLIC_` prefix or commit the password. Deletion requires a Node.js host with a writable, persistent `public/wishes` directory. Serverless or read-only deployments need persistent media storage instead.
