# Lumière · Spatial Memory Corridor
Next.js 16 · React 19 · Tailwind v4 · Motion · Lenis · lucide-react

    npm install
    npm run dev

Edit frames (title, date, size, x/y position, colours) in `lib/frames.ts`.
To use real photos, replace the gradient `background` in `components/Corridor.tsx` with `backgroundImage: url(...)`.

### Video wish deletion

Video wishes in Supabase can be deleted from the gallery without a server secret after applying `supabase/schema.sql`. This allows any site visitor to delete published video wishes. Deleting videos from `public/wishes` requires a Node.js host with a writable, persistent `public/wishes` directory. Serverless or read-only deployments need persistent media storage instead.
