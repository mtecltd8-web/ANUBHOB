# ANUBHOB system architecture

```mermaid
flowchart TB
  subgraph Device["Browser on phone or laptop"]
    UI["React UI<br/>components/"]
    Domain["Domain logic, no framework<br/>lib/signs · lib/guard · lib/voice"]
    ML["On-device AI and media<br/>MediaPipe · Tesseract · pdf.js · three.js · Web Speech"]
    UI --> Domain
    UI --> ML
  end
  subgraph Server["Vercel serverless"]
    MW["middleware.ts<br/>cross-origin write guard"]
    API["app/api<br/>session · Zod validation · rate limit"]
    SVC["lib/server<br/>data models and access"]
    MW --> API --> SVC
  end
  DB[("MongoDB Atlas")]
  LLM["Claude API<br/>explain and summarize"]
  CDN["Model CDNs"]
  UI -- HTTPS --> MW
  SVC --> DB
  API --> LLM
  ML -. downloads models .-> CDN
```

Camera frames are analysed on the device and are not uploaded. Text sent for explanation goes to the Claude API. Browser speech recognition may use the browser vendor's service.

## Evidence for the technical evaluation

| Criterion | In the code | Verify with |
|---|---|---|
| Functional testing and reliability | `tests/`, `scripts/smoke.mjs`, `app/error.tsx`, `/api/health` | `npm test`, CI |
| Code quality and clean architecture | Strict TypeScript, ESLint, domain logic separated in `lib/` | `npm run typecheck`, `npm run lint` |
| Performance and scalability | On-device AI, lazy loaded heavy libraries, stateless sessions, pooled DB connection, indexes, bounded queries | `npm run build` sizes |
| Security | bcrypt, HttpOnly cookie, server-side role checks, Zod, rate limits, origin guard, security headers | `npm audit`, smoke test |

## Design decisions
- One modular Next.js app, not microservices: one deploy, and each API route scales on its own.
- Heavy AI runs in the browser, so server cost does not grow with camera use.
- Rate limits live in MongoDB because serverless instances share no memory.

## Known limits
- No load test or coverage report yet.
- The content security policy does not restrict script or network sources, because the model libraries load from CDNs.
- No email verification or password reset.
- Sign poses and violence detection have not been validated with real users.
