# ANUBHOB
Next.js + MongoDB accessibility app (Part 1).
## Run
`cp .env.example .env.local`, fill the values (ANTHROPIC_API_KEY is optional, for explain/summary), `npm install`, `npm run dev`
## Deploy
Push to GitHub, import in Vercel, add MONGODB_URI and JWT_SECRET, deploy.
In MongoDB Atlas, allow Vercel under Network Access.

## Checks

`npm run typecheck && npm run lint && npm test && npm run build`

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
