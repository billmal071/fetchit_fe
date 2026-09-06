# Fetchit Frontend

A modern web application built with Next.js 16, React 19, and TypeScript.

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **Styling:** TailwindCSS 4
- **UI Components:** Radix UI / shadcn/ui
- **State Management:** Zustand
- **Data Fetching:** TanStack React Query
- **Forms:** React Hook Form + Zod
- **Testing:** Jest + React Testing Library + Playwright
- **Package Manager:** pnpm

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd fetchit_fe

# Install dependencies
pnpm install

# Copy environment variables
cp .env.example .env.local

# Start development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Available Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production |
| `pnpm start` | Start production server |
| `pnpm lint` | Run ESLint |

## Project Structure

```
src/
├── app/              # Next.js App Router pages and layouts
│   ├── api/          # API routes
│   └── components/   # Page-specific components
├── components/       # Shared UI components
│   └── ui/           # Base UI components (shadcn/ui)
├── config/           # Application configuration
├── constants/        # Constants and enums
├── hooks/            # Custom React hooks
├── lib/              # Utility libraries
├── services/         # API services
├── stores/           # Zustand stores
├── types/            # TypeScript type definitions
└── utils/            # Utility functions
```

## Contributing

### Conventional Commits

This project follows the [Conventional Commits](https://www.conventionalcommits.org/) specification. All commit messages **must** adhere to this format:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

#### Commit Types

| Type | Description |
|------|-------------|
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation changes |
| `style` | Code style changes (formatting, semicolons, etc.) |
| `refactor` | Code refactoring without feature changes |
| `perf` | Performance improvements |
| `test` | Adding or updating tests |
| `build` | Build system or dependency changes |
| `ci` | CI/CD configuration changes |
| `chore` | Other changes that don't modify src or test files |
| `revert` | Reverting a previous commit |

#### Examples

```bash
# Feature
feat: add user authentication flow
feat(auth): implement OAuth2 login

# Bug fix
fix: resolve navigation menu z-index issue
fix(api): handle null response from user endpoint

# Documentation
docs: update API usage examples

# Breaking change
feat!: redesign user profile API

feat(api)!: change authentication response format

BREAKING CHANGE: Auth response now returns user object instead of token string
```

#### Why Conventional Commits?

1. **Automatic changelog generation** - Generate release notes from commit history
2. **Semantic versioning** - Automatically determine version bumps
3. **Clear history** - Easy to understand what changed and why
4. **Better collaboration** - Team members can quickly scan commit history
5. **CI/CD integration** - Trigger workflows based on commit types

### Branch Naming Convention

All branches **must** follow this naming pattern:

```
<type>/<ticket-id>-<short-description>
```

or without ticket:

```
<type>/<short-description>
```

#### Branch Types

| Prefix | Purpose |
|--------|---------|
| `feat/` | New feature development |
| `fix/` | Bug fixes |
| `hotfix/` | Urgent production fixes |
| `docs/` | Documentation updates |
| `refactor/` | Code refactoring |
| `test/` | Test additions or updates |
| `chore/` | Maintenance tasks |
| `release/` | Release preparation |

#### Examples

```bash
# Good branch names
feat/FET-123-user-authentication
fix/FET-456-login-button-not-working
hotfix/critical-security-patch
docs/update-readme
refactor/improve-api-error-handling
feat/landing-page

# Bad branch names
new-feature           # Missing type prefix
feature/login         # Wrong prefix (use 'feat/')
feat/FET123LoginAuth  # Not kebab-case, hard to read
my-branch             # Non-descriptive
```

#### Why Branch Naming Matters?

1. **Clarity** - Instantly understand the purpose of a branch
2. **Organization** - Easy to filter and search branches
3. **Automation** - CI/CD can trigger different workflows based on branch type
4. **Traceability** - Link branches to tickets/issues
5. **Cleanup** - Identify stale branches by type

### Development Workflow

1. **Create a branch** from `dev` following the naming convention
   ```bash
   git checkout dev
   git pull origin dev
   git checkout -b feat/FET-123-new-feature
   ```

2. **Make changes** and commit using conventional commits
   ```bash
   git add .
   git commit -m "feat: implement new feature"
   ```

3. **Push** and create a pull request
   ```bash
   git push -u origin feat/FET-123-new-feature
   ```

4. **Request review** and address feedback

5. **Merge** after approval (squash merge recommended)

## Testing

```bash
# Run unit tests
pnpm test

# Run e2e tests
pnpm exec playwright test
```

## Security

CI runs a **blocking** `Malware Scan` job (`scripts/ci/malware-scan.sh`) before
anything installs or builds. It scans this repo's own tracked source — not its
dependencies — for the obfuscated-loader malware that was committed to
`fetchit_fe` as `postcss.config.mjs` in April 2026 and executed at build time:

- the `global['!']` injector marker, in source, config **and** font files;
- `require` / `module` assigned into a global subscript, the trick used to keep
  a literal `require(` out of the obfuscated body;
- long runs of padding whitespace used to push a payload out of view;
- build/tool config files with an abnormally long line — the canonical shape
  here, a 20KB `postcss.config.mjs` that looks 94 bytes long.

Neither existing control can see this class of problem: `pnpm audit` (the
non-blocking `Security Audit` job) only knows about published dependencies, and
GitGuardian only looks for secrets. That is why this one is blocking and why
every job that installs or builds depends on it.

Run it locally with `./scripts/ci/malware-scan.sh`; pass file paths to scan
specific files, or `--self-test` to prove every rule still fires against a
synthetic fixture (CI runs that before the real scan, so a silently broken rule
fails the build instead of passing it).

On a pull request the job runs the **base branch's** copy of the scanner
against the PR's files, so a pull request cannot weaken the check that guards
it.

The script is byte-identical in `fetchit_be`, `fetchit_fe` and
`fetchit_wailist`, with `fetchit_be` holding the canonical copy. Change it
there, bump `SCANNER_VERSION`, then copy it verbatim to the other two. Every CI
run prints the version and the script's sha256, so drift between the three
repos shows up in any workflow log.

## License

Private - All rights reserved
