This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Responsive Breakpoints (Single Source of Truth)

This project enforces one centralized breakpoint contract across Tailwind CSS v4, React hooks, and JS widgets (such as Swiper):

- Source of truth: `src/core/constants/breakpoints.json`
- Generated Tailwind CSS v4 `@theme` file (do not edit manually): `src/app/breakpoints.generated.css`
- Typed runtime exports & media query helpers: `src/core/constants/breakpoints.ts`
- Default Tailwind responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) are disabled via `--breakpoint-*: initial;` in favor of semantic classes:
  - `mobile-lg:` (`480px` / `30rem`)
  - `tablet-sm:` (`640px` / `40rem`)
  - `tablet:` (`768px` / `48rem` — default mobile boundary)
  - `laptop:` (`1024px` / `64rem`)
  - `desktop:` (`1280px` / `80rem`)
  - `wide:` (`1536px` / `96rem`)

After editing `src/core/constants/breakpoints.json`, run:

```bash
pnpm breakpoints-sync   # Regenerate src/app/breakpoints.generated.css
pnpm breakpoints-check  # Verify generated CSS matches the JSON source
```

See [AGENTS.md](./AGENTS.md) for full architectural guidelines.

## Testing

This project uses **Vitest** (`vitest.config.ts`) in the `node` environment to run unit tests matching `src/**/*.test.ts`:

```bash
pnpm test        # Run unit tests once (vitest run)
pnpm test-watch  # Run unit tests in watch mode (vitest)
```

## Type Checks & Conditionals

Prefer **`@sindresorhus/is`** for runtime type checks and conditional guards (such as `isNull`, `isUndefined`, `isNullOrUndefined`, `isEmptyString`, `isNumber`, `isPositiveNumber`, `isString`, and `isObject`) instead of manual `typeof` / `null` / `undefined` chains. See [AGENTS.md](./AGENTS.md) for the full guideline.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
