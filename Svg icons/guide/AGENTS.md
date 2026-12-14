# CYPR VIAM: Agent build guide

This file tells a coding agent exactly how to build every page of CYPR VIAM in the ChaiUI look, down to the smallest detail. Read all of it before writing code. Re-read the section for a page right before you build that page.

Put this file at the repo root as `AGENTS.md` (also copy it to `CLAUDE.md` if you use Claude Code). Put the visual reference file `cypr-viam-pages.html` at `design/reference/cypr-viam-pages.html`. That HTML file is a working prototype of every page. When this guide and the prototype disagree on a visual detail, the prototype wins. When either disagrees with the repo's existing backend contracts, the repo wins and you report the difference.

---

## 0. Ground rules for the agent

1. **Inspect before you build.** Open `package.json`, the router file, `src/pages/`, the socket and WebRTC modules, and the server entry. Write down (in your first message) the real stack, versions, and anything below that does not match.
2. **Do not invent backend behaviour.** If an endpoint or socket event does not exist, build the UI against a small typed API layer in `src/lib/api.js` with clearly marked `TODO(backend)` stubs, and list every stub in your final report.
3. **One page at a time.** Finish, test and screenshot a page before starting the next. Never leave a page half styled.
4. **Never touch unrelated files.** No drive-by refactors, no dependency upgrades, no formatting sweeps.
5. **Ask only when blocked.** If something is ambiguous and cheap to reverse, pick the safest option, state the assumption in the report, and continue.
6. **Secrets never go in the client.** API keys, TURN credentials and signing keys live on the server and in `.env` files that are git-ignored. Provide `.env.example` with placeholder names only.
7. **No emoji anywhere**: not in UI copy, comments, commit messages or logs. Icons are SVG only (lucide-react).
8. **No em dashes anywhere**: not in copy, comments or docs. Use a comma, colon, full stop or brackets.
9. **Sentence case** for every heading, button and label ("Create room", not "Create Room"). The only capitalised phrase is the highlight phrase, and CSS does that.
10. **Language of the product UI is English.** Users may speak Hinglish in chat and voice commands, but interface text stays English.

---

## 1. Product in one paragraph

CYPR VIAM is a private peer-to-peer cinema. Two people (or a small group on the paid plan) open a private lounge, share an invite, and watch the same film at the same second while chatting and calling. It is free forever with zero ads. The tone is calm, warm and a little romantic, but the copy stays plain and professional. The brand is near-black and warm white, with one quiet cream highlight. There is almost no orange.

Core promises the UI must never contradict: **private by default**, **in sync**, **no ads**, **the user is in control**.

---

## 2. Stack and project layout (verify, then follow the repo)

Assumed stack. Confirm each line against the repo and adapt:

- React with JSX (not TSX unless the repo is already TSX), Vite, React Router v6 or later.
- Tailwind CSS v4, shadcn/ui components installed from the ChaiUI registry.
- `lucide-react` for icons, `motion` (framer-motion) for animation.
- Client realtime: Socket.io client and browser WebRTC.
- Playback: YouTube IFrame Player API if the repo already uses it.
- Server: Node.js with Socket.io. The YouTube Data API key stays on the server.

Install ChaiUI components (needs `components.json` to contain the registry below):

```json
{ "registries": { "@chaiui": "https://ui.chaicode.com/r/{name}.json" } }
```

```bash
npx shadcn@latest add @chaiui/chaiui          # theme first, always
npx shadcn@latest add @chaiui/<name>          # then any shipped component
```

Before hand-building a navbar, hero, card, dialog, table, footer or section head, check https://ui.chaicode.com/llms.txt. If a `@chaiui/*` item exists, install it and use it. Only build your own when none exists.

Target layout:

```
src/
  main.jsx
  App.jsx                    router + layouts
  styles/tokens.css          colour and type tokens (section 4)
  layouts/
    AppLayout.jsx            header + sidebar + <Outlet/>
    AuthLayout.jsx           header + centred column, no sidebar
  components/
    ui/                      shadcn + @chaiui items
    viam/                    your own primitives (section 5)
  pages/
    HomePage.jsx
    LoginPage.jsx            new
    SignupPage.jsx           new
    CreateRoomPage.jsx       new
    CinemaPage.jsx
    ChatPage.jsx
    CallPage.jsx
    ConnectPage.jsx
    AiPage.jsx
    UpgradePage.jsx
    AdminPage.jsx
    SettingsPage.jsx         new hub, see section 7.10
    ProfilePage.jsx          kept, exports the Profile section
    RoomsPage.jsx            kept, exports the Rooms section
  lib/
    api.js                   fetch wrappers + TODO(backend) stubs
    socket.js                single shared socket instance
    settings.js              settings schema, defaults, store
    format.js                time and string helpers
  hooks/
    useTheme.js  useToast.js  useSettings.js  useRoom.js
```

Route table:

| Page file | Route | Layout | Auth |
|---|---|---|---|
| HomePage | `/` | App | signed in |
| CreateRoomPage | `/rooms/new` | App | signed in |
| CinemaPage | `/room/:code` | App | member of room |
| ChatPage | `/chat` | App | signed in |
| CallPage | `/call` (or inside the room) | App | member of room |
| ConnectPage | `/connect` | App | signed in |
| AiPage | `/ai` | App | signed in |
| UpgradePage | `/upgrade` | App | signed in |
| AdminPage | `/admin` | App | role `admin` |
| SettingsPage | `/settings` | App | signed in |
| LoginPage | `/login` | Auth | signed out only |
| SignupPage | `/signup` | Auth | signed out only |
| RoomsPage | `/rooms` redirects to `/settings#rooms` | | |
| ProfilePage | `/profile` redirects to `/settings#profile` | | |

Use `React.lazy` per page and a quiet skeleton fallback. A signed-in user who opens `/login` is redirected to `/`. A signed-out user who opens an app route is redirected to `/login` with the original path stored for after sign in.

---

## 3. The non-negotiable design rules

### 3.1 Colour

- **Dark is the default theme.** Light must also work and must stay warm, never blue.
- Backgrounds and text are neutral. Accent is the cream highlight only.
- **Orange is never a fill.** Allowed only: the logo mark, `hover:text-brand` on text links, a 1px glint on an animated badge, the 10% footer hairline, and the dark-brown active fill of a segmented control.
- No orange, gold or bronze buttons, headings, ticks, progress bars or badges. (The old olive and copper look is retired.)
- Meaning is shown as **text colour or a thin outline**, never as a filled pill or a coloured card border: green for ok, done and online; red for error, wrong and blocked; yellow for warning and degraded; one purple allowed for a single special category.

### 3.2 Typography

| Use | Family | Weight | Size |
|---|---|---|---|
| Body, headings, UI | Manrope | 400 to 600 | 16px base |
| Card titles, prices, stat numbers, the highlight phrase | Montserrat | 500 to 600 | per below |
| Wordmark only | Onest | 600, letter-spacing .04em | 1.05rem |

Scale:

- Hero h1: `text-[42px] md:text-6xl lg:text-7xl font-semibold tracking-tight`.
- Page title: `text-2xl sm:text-3xl font-medium`, centred.
- Section h2: `text-xl sm:text-[30px] font-medium`.
- Card title: Montserrat `600`, about `1.02rem`.
- Lead and descriptions: `text-base md:text-xl text-neutral-400` on dark.
- Line length under 80 characters for paragraphs.

**The highlight phrase.** One per paragraph, at most. It is a short phrase inside a sentence:

```jsx
<span className="font-montserrat font-medium tracking-tight capitalize text-yellow-800 dark:text-orange-100">
  synchronized lounges
</span>
```

Never highlight a single random word. Never use gradient text, tracked-out all-caps eyebrows, or a label above every heading.

### 3.3 Surfaces

- **Page background:** a hexagon grid SVG centred at the top, masked so it fades out toward the bottom, plus a very faint radial glow. In light mode invert the hexagon layer with `filter: invert(1) hue-rotate(180deg)` (never a plain invert, which turns blue). The prototype contains a working hexagon pattern in its `.bg` block; copy it or use the official chaicode background asset if the registry ships one.
- **Cards:** `rounded-xl border bg-black/10 backdrop-blur-sm` in dark with border `orange-50/15`; `bg-white/70` with border `amber-900/15` in light. **No shadow, ever.** On `sm` and up: `opacity-90 hover:opacity-100` and hover border at 30%. Transition 200 to 300 ms.
- **Hairlines** separate rows inside a card (`border-t`), not boxes inside boxes.
- **Page width:** `max-w-6xl mx-auto`, padding `p-6 sm:p-12` on marketing and auth pages. The dense app shell may use `p-4 sm:p-6` so tools stay usable.

### 3.4 Buttons

Exactly one **solid** button per screen: the main action.

| Variant | Look | Where |
|---|---|---|
| Solid | white on dark (near-black on light), `rounded-none rounded-tr-lg rounded-bl-lg`, trailing `ArrowUpRight` icon | The one main action |
| Outline | transparent, 1px border at 30%, mirrored corners `rounded-none rounded-tl-lg rounded-br-lg` | Beside a solid button, secondary actions |
| Soft | shadcn default (`bg-primary`), `font-semibold`, `rounded-lg` | Buttons inside cards |
| Danger outline | outline with red text and red border | Entry point to a destructive action |
| Danger fill | red fill, white text | Only inside the confirm dialog |

Heights 44px minimum for touch targets (`min-h-11`); small buttons 36px. Icon-only buttons always have `aria-label`. Disabled buttons use 40% opacity and `cursor-not-allowed`.

### 3.5 Motion

- Subtle 200 to 300 ms hover transitions. Images may scale to `1.03`.
- Reveal on scroll once, never repeat. One orchestrated page-load moment at most.
- No scattered fade-and-slide on every card.
- Respect `prefers-reduced-motion` everywhere, and honour the in-app "Reduce motion" setting (add `data-calm` on `<html>` and disable transitions and animations under it).

### 3.6 Copy rules (Hitesh's rules)

- Professional and friendly. Plain verbs. No hype.
- **A button says exactly what happens**: "Create room", not "Submit". The same action keeps the same name through the whole flow ("Create room" button, "Room created" toast).
- Errors say what went wrong and how to fix it. They never apologise and are never vague.
- Empty states invite an action ("No rooms match. Try another search, or create a new room.").
- **One central element in a hero.** No floating tilted cards or badges around it.
- Destructive actions: confirm dialog that states exactly what will happen, focus on the safe choice first, type-to-confirm when the damage is large (account delete).
- Do not mention plans, quotas or internal tooling in UI copy unless the page is about plans.

### 3.7 Navigation and header

- Header is sticky, transparent at the top, and gains `backdrop-blur-md` plus a hairline bottom border only after scrolling more than 8px.
- Left: logo mark (round cream badge with a reel icon in `#c2410c`) plus wordmark "CYPR VIAM" in Onest. Right: "Sign in" outline button (signed out only), then the theme switcher.
- **Theme switcher:** a round icon button with a half-filled circle. One label for both themes (`aria-label="Switch theme"`) to avoid server-render mismatches. Persist the choice under `localStorage` key `viam-theme`.
- App sidebar (desktop, 190px, sticky): Home, New room, Cinema, Chat, Call, Connect, AI, Upgrade, Admin (admin only), Settings. Active item gets a faint tint and full-contrast text. On narrow screens the sidebar becomes a horizontally scrolling strip under the header.
- Auth pages hide the sidebar completely.

Icons (lucide-react names): Home `Home`, New room `Plus`, Cinema `Film`, Chat `MessageSquare`, Call `Phone`, Connect `Users`, AI `Sparkles`, Upgrade `Crown`, Admin `Shield`, Settings `Settings`, Send `Send`, Mic `Mic`, Camera `Video`, Share screen `MonitorUp`, Play `Play`, Pause `Pause`, Rewind 10 `RotateCcw`, Forward 10 `RotateCw`, Search `Search`, Copy `Copy`, Check `Check`, Link `Link`, Heart `Heart`, Back `ChevronLeft`, Arrow on solid buttons `ArrowUpRight`.

---

## 4. Tokens

Create `src/styles/tokens.css` and import it from the main CSS. Dark values are the default.

```css
:root {
  --bg: #0a0a0a;            /* oklch(0.145 0 0) */
  --fg: #fafafa;
  --mut: #a3a3a3;          /* neutral-400 */
  --line: rgba(255,247,237,.15);
  --line-strong: rgba(255,247,237,.30);
  --card: rgba(0,0,0,.10);
  --hl: #ffedd5;           /* orange-100 */
  --solid-bg: #fafafa;  --solid-fg: #0a0a0a;
  --soft-bg: #e5e5e5;   --soft-fg: #171717;
  --seg: rgba(124,45,18,.40);   /* segmented control active fill */
  --ok: #4ade80;  --bad: #f87171;  --warn: #facc15;
  --tint: rgba(255,247,237,.06);
  --glow: rgba(255,247,237,.09);
  color-scheme: dark;
}
:root[data-theme="light"] {
  --bg: #fffdf9;
  --fg: #1c1917;
  --mut: #57534e;
  --line: rgba(120,53,15,.15);
  --line-strong: rgba(120,53,15,.30);
  --card: rgba(255,255,255,.70);
  --hl: #854d0e;           /* yellow-800 */
  --solid-bg: #1c1917;  --solid-fg: #fafaf9;
  --soft-bg: #292524;   --soft-fg: #fafaf9;
  --seg: rgba(180,83,9,.16);
  --ok: #15803d;  --bad: #b91c1c;  --warn: #a16207;
  --tint: rgba(120,53,15,.06);
  --glow: rgba(120,53,15,.07);
  color-scheme: light;
}
```

Map them into Tailwind v4 with `@theme inline` (`--color-background: var(--bg)`, `--color-foreground: var(--fg)`, `--color-muted-foreground: var(--mut)`, `--color-border: var(--line)`, and so on) so utilities like `bg-background` and `text-muted-foreground` work. Register `font-sans: Manrope`, `font-montserrat: Montserrat`, `font-onest: Onest`. Load the three families from Google Fonts with `display=swap` and give each a real fallback stack.

Safe areas: the root element gets `padding-top: env(safe-area-inset-top)` and `padding-bottom: env(safe-area-inset-bottom)`. The viewport meta must include `viewport-fit=cover`.

---

## 5. Primitives to build once and reuse

Build these in `src/components/viam/` before any page. Each must support dark and light, keyboard use and screen readers. Keep each under about 60 lines.

- `PageHead({title, children})`: centred `h1` (page title scale) and one muted sentence that may contain a single `<Highlight>`.
- `Highlight`: the span in 3.2.
- `Button` variants: `solid`, `outline`, `soft`, `danger` (the danger outline). A `loading` prop shows a spinner and sets `aria-busy`.
- `Card`: section 3.3. Props: `as`, `className`. No shadow.
- `Field({id, label, error, hint, children})`: label above, control, then an `aria-live="polite"` error line in `--bad` that renders nothing when empty. The input gets `aria-invalid` and `aria-describedby` pointing at the error.
- `PasswordField`: a `Field` whose input toggles between `password` and `text` with a small "Show" and "Hide" button inside the right edge (`aria-pressed`).
- `StrengthMeter({value})`: four equal bars (filled bars use `--fg` at 75%), plus a text label coloured by meaning: Weak red, Okay yellow, Good and Strong green. The label, not the colour, carries the meaning.
- `Switch`: `role="switch"`, `aria-checked`, 44 by 26 track, 18px thumb. On: track `--fg`, thumb `--bg`. Off: transparent track with a hairline.
- `Segmented({options, value, onChange})`: container with a hairline and 3px padding, buttons with `aria-pressed`. Active fill `--seg` with text `--hl`. Arrow keys move between options.
- `StatusText({tone, children})`: a small hollow ring plus text coloured by tone (`ok`, `bad`, `warn`, `mut`). Never a filled pill.
- `Avatar({name, size})`: round, 1px strong hairline, initial in Montserrat 600.
- `Bar({value})`: 4px track on `--line`, fill `--fg` at 75%.
- `SettingRow({title, description, children})`: label block left, control right, `border-t` hairline, wraps on narrow screens.
- `ConfirmDialog({title, body, confirmLabel, onConfirm, requireText})`: built on the dialog primitive. Cancel button is first in DOM order and receives initial focus. Confirm is a **red fill** button. If `requireText` is set, the confirm button stays disabled until the typed text matches (case-insensitive, trimmed). Escape and backdrop click cancel.
- `Toast` provider: one `role="status"` `aria-live="polite"` region at the bottom centre, 2.2 s, hairline card, no icon.
- `Reveal`: wraps content with a once-only intersection reveal, a no-op under reduced motion.

Reusable hooks: `useTheme` (reads and writes `data-theme` on `<html>` and `viam-theme`), `useSettings` (section 8), `useToast`.

---

## 6. Layouts

### AppLayout
Header (3.7), then a two-column grid: sidebar 190px, content `min-w-0`. Gap 2rem on desktop, 1rem on narrow. Content has bottom padding of 3rem. Mounts the hexagon background once.

### AuthLayout
Same header and background. Content is a single centred column `max-w-[26rem]`, top margin 1rem, bottom margin 3rem. No sidebar. Brand links to `/`.

---

## 7. Page specs

For every page: build the empty, loading, error and success states; support dark, light, 375px, 768px and 1280px widths; and make every interactive element keyboard reachable.

### 7.1 LoginPage (`/login`, AuthLayout)

Content, top to bottom:

1. `PageHead`: title "Welcome back", sentence "Sign in to your **private lounges**." (highlight the bold phrase).
2. Card containing a `<form noValidate>`:
   - Email field. `type="email"`, `autocomplete="email"`, placeholder `name@example.com`.
   - `PasswordField`, `autocomplete="current-password"`.
   - Row: checkbox "Keep me signed in" (checked by default, `accent-color` equals foreground) on the left, text button "Forgot password?" on the right.
   - Solid full-width button "Sign in" with `ArrowUpRight`.
   - Divider with the word "or" centred between two hairlines.
   - Outline full-width button "Continue with Google" (no logo glyph; only wire it if the backend supports it, otherwise hide it).
3. Below the card: "New to CYPR VIAM? Create an account" with an underlined link to `/signup`.

Validation on submit (client side, then the server re-validates everything):

- Email invalid: "Enter a valid email, like name@example.com."
- Password empty: "Enter your password."
- Move focus to the first invalid field.
- Server rejection (wrong email or password): one generic message under the password field, "Email or password is not correct." **Never reveal which of the two was wrong, and never reveal whether an email exists.**
- Too many attempts: "Too many attempts. Wait a minute and try again." (HTTP 429.)

"Forgot password?": if the email is invalid show the email error; otherwise call the reset endpoint and always show the toast "If an account exists for that email, a reset link is on its way." regardless of the result.

On success: store the session (httpOnly cookie, see section 11), redirect to the saved destination or `/`, and show no toast.

### 7.2 SignupPage (`/signup`, AuthLayout)

1. `PageHead`: "Create your account", sentence "Free forever, with **zero ads** and private by default."
2. Card with form fields in this order: Display name, Handle (placeholder `@yourname`), Email, Password, `StrengthMeter`, then helper text "Use 8 or more characters with upper and lower case letters and a number."
3. Checkbox "Keep my profile private by default. Only friends can find me." Checked by default. When checked, the new account is created with `findme = nobody`; when unchecked, `findme = friends`.
4. Checkbox "I agree to the terms and the privacy policy." Unchecked. Error when missing: "Agree to the terms to create your account."
5. Solid full-width "Create account".
6. Below: "Already have an account? Sign in".

Rules:

- Display name: 2 to 40 characters. Error "Enter the name you want others to see."
- Handle: strip leading `@`, then `^[a-z0-9_]{3,20}$` (case-insensitive, stored lower-case). Error "Use 3 to 20 letters, numbers or underscores." Show "That handle is taken. Try another." from the server on conflict.
- Email: same regex and error as login. Server conflict message must not confirm that the email exists: show "Check your email to finish creating your account." and send a message either way, or follow the repo's existing policy.
- Password score (client and server): +1 for length 8 or more, +1 for upper and lower case, +1 for a digit, +1 for a symbol or length 12 or more. Require score 3 or more. Error "Make it stronger: 8 or more characters, upper and lower case letters, and a number."
- Meter labels: 0 "Too short or simple" (muted), 1 "Weak" (red), 2 "Okay" (yellow), 3 "Good" (green), 4 "Strong" (green). With an empty field the helper text shows instead.
- On success: redirect to `/`, toast "Account created".

### 7.3 CreateRoomPage (`/rooms/new`, AppLayout)

Two columns on 860px and wider (form, then a 320px sticky preview), one column below that.

`PageHead`: "New room", sentence "Name it, choose how people get in, and **send the invite**."

Form card, in order:

1. **Room name** (required, 3 to 60 characters). Error "Give the room a name of at least 3 characters." Placeholder "Friday film night".
2. **What will you watch?** Segmented control. The prototype shows "Share a screen", "Video link" and "Local file". **Build only what the repo supports.** If playback is YouTube based, replace this control with one field: "YouTube link or search" (paste a link, or type to search through the server proxy). Do not build screen share or local file playback unless the repo already has them or the owner asks. Helper text under the control describes the chosen option. For a link, validate `^https?://\S+\.\S+` and show "Paste a full link that starts with https://."
3. **Who can join**: Segmented control with "Invite only", "Link with approval", "Password". Default comes from the user's settings (`pw` true gives Password; otherwise `appr` true gives Link with approval; otherwise Invite only). Choosing Password reveals a password input ("Room password", 4 or more characters, error "Use at least 4 characters for the room password.") and the helper "Share the password separately from the link."
4. **Maximum people**: select. "2 people" is free. "4 people (Plus)" and "8 people (Plus)" are rendered `disabled` with a helper "Bigger rooms come with Plus." linking to `/upgrade`. If the user has Plus, enable them. If the product only supports exactly two peers, show only "2 people" and drop the helper.
5. **When**: Segmented "Start now" and "Schedule". Schedule reveals a `datetime-local` input. Error "Pick a start time in the future."
6. **Invite link expires**: select, default from settings `exp` (1 hour, 24 hours, never).
7. Three `SettingRow` switches: "Chat in the room" (on), "Voice and video" (on), "Only the host can pause and seek" (default from settings `ctl === 'host'`).
8. Solid button "Create room" with `ArrowUpRight`. This is the page's one solid button.

Preview card (right): title "Preview", the room name in Montserrat (or "Untitled room"), then hairline rows: Watching, Access, People ("Up to N"), Starts ("Right away", or the chosen time, or "Pick a time"), Link expires, Pause and seek ("Host only" or "Everyone"), Includes ("Chat", "Voice and video", or "Film only"). It updates on every change. Write the name with `textContent` semantics (React text, never `dangerouslySetInnerHTML`).

Submit: validate every visible field, move focus to the first invalid one, then call the create endpoint. **The server generates the room code**, 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1) using a cryptographic random source, and the invite link is `${APP_URL}/join/${code}`. A password, if set, is stored only as a hash.

Success state replaces the two-column area with one centred card: title "Your room is ready", the sentence "{name} is set up. Share the link with the people you want in the room.", a read-only invite link input, a solid "Enter room" button, an outline "Copy invite link" button, and "Room code **ABC123**". Copy uses `navigator.clipboard.writeText` and falls back to selecting the input and toasting "Press copy on your keyboard". Toast "Room created".

### 7.4 HomePage (`/`)

1. `PageHead`: "Good evening, {name}" (time-aware: morning, afternoon, evening), sentence "Pick up where you left off, or start something **new tonight**."
2. Two cards side by side. Left "Start a lounge": "A private room for you and the people you invite." plus the **solid** "Create a private lounge" button linking to `/rooms/new`. Right "Join with a code": "Paste an invite link or enter a room code." plus an input and an outline "Join" button. Join accepts a full invite URL or a bare code; extract the code, validate against the alphabet and length, then navigate to `/room/:code`. Empty input toast: "Enter an invite link or room code".
3. Section "Continue watching": up to three cards (title, "With {name}", progress `Bar`, soft "Resume" button).
4. Section "Friends online": one card with rows: avatar, name, `StatusText` ("Watching {film}", "Online", "Away 20 min"), outline small "Invite" button that sends an invite and toasts "Invite sent to {name}".

Empty states: no history gives "Nothing to resume yet. Start a lounge and your film will appear here."; no friends online gives "No one is online right now."

### 7.5 CinemaPage (`/room/:code`)

Layout: player column plus a 300px side column on desktop, stacked on narrow screens.

- **Player:** 16:9 frame with a hairline border and rounded-xl corners. Overlay controls along the bottom on a dark gradient: rewind 10 s, a **solid** square play and pause button, forward 10 s, a seek range, and the time text `hh:mm:ss / hh:mm:ss`. Controls are icon buttons with labels ("Back 10 seconds", "Play", "Pause", "Forward 10 seconds", "Seek").
- Under the player: film title, year and length, a `StatusText` ("In sync with N people" green, "Buffering" yellow, "Out of sync" red with a "Resync" outline button), and an outline "Invite" button that copies the invite link.
- **Side card "In this lounge":** a row per viewer (avatar, name, sync status text), then a mini chat (message list, one-line input, send icon button).
- Pause and seek permission follows the room's "Who can pause and seek" rule. If the user lacks permission the controls are visible but disabled with a tooltip "Only the host can change playback".

Realtime behaviour (adapt to the repo's existing events, do not rename them):

- Playback commands (`play`, `pause`, `seek`) are sent to the server with the target position in seconds and the sender's id, then relayed to the other peer.
- **Echo guard:** when the app itself calls the player because of a remote command, set a short suppression flag so the resulting player state change is not re-broadcast. Never rebroadcast an event that originated remotely.
- **Drift correction:** the host sends a heartbeat every 5 seconds with position, state and a server timestamp. The guest computes the expected position as `t + (now - sentAt)` while playing. If the difference exceeds 1 second, seek. Do not nudge playback rate if the player does not support fine rates.
- Late joiner: on join the server sends the current state and the client seeks and plays or pauses accordingly.
- Reconnect: on socket reconnect, rejoin the room and request state; show "Reconnecting" in yellow text, never a blocking modal.
- If a voice command module exists, keep its microphone button next to the transport controls with a visible listening state and a toast of the recognised command. Never leave the microphone open without a visible indicator. Do not rewrite the module.

### 7.6 ChatPage (`/chat`)

A single card, height `calc(100dvh - 13rem)`, minimum 440px, with two panes:

- **Left (230px):** list of conversations (avatar, name, last message truncated to one line). The active item has a faint tint. On narrow screens the list becomes a horizontal strip above the conversation.
- **Right:** header (avatar, name), scrolling message log (`role="log"`, `aria-live="polite"`), composer.
- Own messages: soft button colours (`--soft-bg` background, `--soft-fg` text), right aligned. Others: hairline card, left aligned. Max width 80% of the pane. Text is rendered as plain text with `white-space: pre-wrap` and `overflow-wrap: anywhere`.
- Composer: auto-growing textarea (max 140px), send button. Enter sends and Shift+Enter inserts a newline, unless the setting `enter` is off. Empty or whitespace-only messages are not sent.
- Typing indicator uses three dots; hide it when the setting `typing` is off. Respect `hist` (chat history retention) on the server.
- Optional film-time tag: when the setting `tag` is on, append the current film time as a small hairline chip ("at 00:42:18").

### 7.7 CallPage (`/call`)

- A 2 by 2 grid of tiles (one column under 560px). Each tile is a card with 4:3 aspect, the video element filling it with `object-fit: cover`, the name bottom left, and a mute icon bottom right when relevant. With the camera off show a large `Avatar`. The speaking tile gets a 1px full-contrast border (no glow).
- Dock below: elapsed time, then icon toggles for microphone, camera and screen share (only if supported), then an outline danger "Leave call".
- Microphone and camera toggles use `aria-pressed`; when off the button shows a red outline and a diagonal slash.
- "Leave call" opens a `ConfirmDialog`: "Leave the call?" with the body "You will drop out of voice and video. The film and chat stay open for everyone." and the red button "Leave call".
- Respect the settings: `moff` joins muted, `coff` joins with the camera off, `echo` toggles echo cancellation in `getUserMedia` constraints, `relay` sets `iceTransportPolicy: 'relay'`.
- Ask for microphone and camera permission with a short in-page explanation first. If denied, show "Camera or microphone is blocked. Allow access in your browser settings, then reload." Never loop permission prompts.

### 7.8 ConnectPage (`/connect`)

Cards in order: **Invite someone** (read-only invite link, solid "Copy invite link", outline "Show room code"), **Connection health** (rows with `StatusText`: Signaling nodes, Peer-to-peer link with measured round trip time, Nearest relay), **Requests** (rows with soft "Accept" and outline "Decline"; the row disappears and a toast confirms), **Your connections** (avatar, name, presence). This page's one solid button is "Copy invite link".

Health values must be real measurements: socket ping for signaling, `RTCPeerConnection.getStats()` round trip for the peer link, and the chosen ICE candidate type to say "Direct" or "Via relay". Colour rules: under 100 ms green, 100 to 250 ms yellow, above that or failing red.

### 7.9 AiPage (`/ai`)

One card: message log, a row of suggestion chips, composer. Chips (outline, 8px radius): "A romantic film for tonight", "Something short, under 90 minutes", "Classics we have not watched", "Plan a movie night for two". Clicking a chip sends it as the user message. The assistant reply appears after a short delay with a typing indicator. Replies are short, plain and specific. Never claim abilities the backend lacks. Route AI calls through the server so keys stay private. The empty state greeting: "Tell me the mood tonight, and I will suggest a film for the two of you."

### 7.10 SettingsPage (`/settings`): the hub

This page merges **Profile**, **Rooms** and every platform control into one scrolling page, so the user controls everything and can make the platform private. `ProfilePage.jsx` and `RoomsPage.jsx` stay in the repo but export the section components (`ProfileSection`, `RoomsSection`) that `SettingsPage` composes. Their old routes redirect to `/settings#profile` and `/settings#rooms`.

Structure:

1. `PageHead`: "Settings", sentence "Your profile, your rooms and the platform, **all in one place you control**."
2. A sticky row of chips (outline, 8px radius) that scroll to each section (`scroll-margin-top` 7.5rem so the sticky bars do not cover headings).
3. Ten cards, one per section, in this order: Profile, Rooms, Chat, Audio and video, Notifications, Privacy, Security, Appearance, Your data, Plan.
4. A solid "Save changes" button, right aligned, at the bottom. It is the page's one solid button.

Settings take effect immediately in the UI (theme, message size, reduce motion, Enter to send) and are saved to the server when the user presses "Save changes", with a toast "Settings saved". On failure toast "Could not save settings. Try again." and keep the edits. Warn before leaving the page with unsaved changes.

Full schema (keys are fixed; defaults shown):

| Section | Key | Control | Default | What the system must do |
|---|---|---|---|---|
| Profile | `name` | text | empty | Shown in rooms and chat |
| Profile | `handle` | text | empty | Unique, searchable only as allowed by `findme` |
| Profile | `about` | textarea | empty | Shown on the profile card |
| Profile | photo | button | initials | Upload with type and size limits, strip metadata |
| Rooms | `room{n}` | select per room | invite | Access: `invite`, `approve`, `pass` |
| Rooms | close room | danger button | n/a | Disconnect everyone, invalidate invite link, irreversible |
| Rooms | `maxp` | select 2, 4, 8 | 2 | 4 and 8 need Plus |
| Rooms | `empty` | select | 1h | Close empty rooms: `now`, `1h`, `never` (background job) |
| Rooms | `ctl` | select | everyone | Who can pause and seek: `everyone`, `host` |
| Rooms | `appr` | switch | on | Host approves each new person (knock event) |
| Rooms | `pw` | switch | off | New rooms ask for a password |
| Rooms | `exp` | select | 24h | Invite link lifetime: `1h`, `24h`, `never` |
| Chat | `enter` | switch | on | Enter sends |
| Chat | `tag` | switch | off | Append film time to messages |
| Chat | `size` | segmented | md | `sm`, `md`, `lg` message text size |
| Audio and video | `cam`, `mic` | select | default | Device ids from `enumerateDevices()` |
| Audio and video | `echo` | switch | on | Echo cancellation constraint |
| Audio and video | `coff` | switch | off | Join with camera off |
| Audio and video | `moff` | switch | off | Join muted |
| Notifications | `nm`, `ni`, `nj` | switch | on | New messages, room invites, join requests |
| Notifications | `ns` | switch | off | Play a sound |
| Privacy | preset | segmented | none | `balanced` or `strict`, see below |
| Privacy | `findme` | select | friends | `everyone`, `friends`, `nobody`: who can find the handle |
| Privacy | `inviteme` | select | friends | Who can invite me to a room |
| Privacy | `online` | switch | on | Show online status |
| Privacy | `act` | switch | on | Show what I am watching |
| Privacy | `typing` | switch | on | Send and show typing and read status |
| Privacy | `relay` | switch | off | `iceTransportPolicy: 'relay'` to hide my IP (adds delay) |
| Privacy | `hist` | select | 30d | Retention: `none`, `7d`, `30d`, `forever` (scheduled purge) |
| Privacy | blocked list | rows | empty | Unblock button per person; blocked users cannot find, invite or message |
| Security | `twofa` | switch | off | Two-step verification on new devices |
| Security | `lock` | switch | off | Ask for a passcode on app open |
| Security | `idle` | select | never | Sign out when idle: `never`, `15`, `60` minutes |
| Security | sessions | rows | n/a | Sign out one device, or "Sign out other devices" (confirm dialog) |
| Appearance | `theme` | segmented | dark | `dark`, `light`, also stored in `viam-theme` |
| Appearance | `motion` | switch | off | Reduce motion (`data-calm` on `<html>`) |
| Your data | download | button | n/a | Request a data export, deliver by email link |
| Your data | clear history | danger | n/a | Confirm dialog, deletes the user's chat history |
| Your data | reset | button | n/a | Confirm dialog, restores every default above |
| Your data | delete account | danger | n/a | Confirm dialog with type-to-confirm "delete" |
| Plan | manage | button | n/a | Link to `/upgrade` |

Privacy presets (clicking applies these keys, then the user may still change each one):

- **Balanced:** `findme friends`, `inviteme friends`, `online on`, `act on`, `typing on`, `relay off`, `hist 30d`, `appr on`.
- **Strict:** `findme nobody`, `inviteme friends`, `online off`, `act off`, `typing off`, `relay on`, `hist none`, `appr on`.

Confirm dialog copy to use verbatim:

- Close room: "Close {room}?" / "Everyone inside is disconnected and the invite link stops working. A closed room cannot be reopened." / "Close room".
- Sign out other devices: "Sign out other devices?" / "Every device except this one is signed out and must sign in again." / "Sign out devices".
- Clear chat history: "Clear all chat history?" / "Messages are removed from every lounge on your account. People you chatted with keep the messages they already received." / "Clear history".
- Reset settings: "Reset all settings?" / "Every setting on this page, including your profile fields, returns to its default." / "Reset settings".
- Delete account: "Delete your account?" / "This permanently deletes your profile, the rooms you host and your chat history. It cannot be undone. Type delete to confirm." / "Delete account" (red fill, disabled until the word matches).

Every setting must be **enforced on the server**, not only hidden in the UI. A privacy switch that the server ignores is a bug.

### 7.11 UpgradePage (`/upgrade`)

`PageHead`: "Plans", sentence "CYPR VIAM stays free and ad-free. Plus is for **bigger, sharper nights**." A centred Segmented control "Monthly" and "Yearly". Two cards:

- **Free:** price "0 forever", "Everything you need for movie night.", checklist (Private lounges for two, Synced playback, Chat, voice and video, Zero ads), disabled outline "Your current plan".
- **Plus:** price is a placeholder until the owner confirms it (the prototype shows 199 monthly and 1,990 yearly in rupees); the subtext changes between "Cancel any time." and "Two months free compared with paying monthly."; checklist (Everything in Free, Lounges up to 8 people, Full HD screen sharing, Custom lounge themes, Priority relay servers); **solid** "Upgrade to Plus".

Then a "Questions" list using native `details` and `summary` (three entries: free plan stays free, cancel any time, guests do not need Plus). Do not invent features the product does not have; confirm the Plus feature list with the owner and remove anything unbuilt. Checkout is out of scope: leave `TODO(backend)` and show a toast "Checkout is not connected yet" until a provider exists. Checkmarks are foreground colour, not green.

### 7.12 AdminPage (`/admin`)

Role-gated. Enforce the role on **every** admin endpoint on the server; the client guard only hides the page.

- Four stat cards (Active lounges, People online, Open reports, Nodes up) using Montserrat numbers and muted labels.
- "Signaling nodes" card: rows with region, latency and `StatusText` (Operational green, Degraded yellow, Down red).
- "Review" section: Segmented "Users" and "Reports", an outline "Export CSV", and a horizontally scrollable table inside a card. Columns for users: Name, Email, Status, Joined, action. For reports: Report, Area, Status.
- Row action "Suspend" (danger outline) opens a `ConfirmDialog`: "Suspend {name}?" / "They will be removed from every lounge they are in and cannot join new ones until you restore them." / "Suspend user". "Restore" needs no confirmation. Write an audit log entry for every suspend and restore, with admin id, target id and time.
- Tables use `th` in muted weight 500, row hairlines, no zebra stripes, no shadows.

---

## 8. State, data and persistence

- **Server state** (user, rooms, settings, friends): use the repo's existing data layer; if none, TanStack Query. Keep one query key per resource.
- **Settings store** (`lib/settings.js`): schema with defaults (the table in 7.10), `get(key)`, `set(key, value)`, `reset()`, `apply(key, value)` for the immediate side effects (`theme`, `size`, `motion`). Load from the server, fall back to `localStorage` key `viam-set`, never trust a stored value without validating it against the schema.
- **Theme:** `viam-theme` in `localStorage`, applied before first paint with a tiny inline script in `index.html` to avoid a flash.
- **Sockets:** one shared instance from `lib/socket.js`, created lazily, with `auth` carrying the session. Always remove listeners in effect cleanups. Never open a socket per component.
- **Forms:** controlled inputs, validation on submit first, then on change for fields that already show an error. Do not validate on every keystroke before the first submit.

---

## 9. Realtime and WebRTC rules

- Signalling goes over Socket.io: join, leave, offer, answer, ICE candidate. Use the perfect negotiation pattern (polite and impolite peer) so simultaneous offers do not deadlock.
- ICE servers (STUN and TURN) come from the server per session, with short-lived TURN credentials. Never hardcode TURN usernames or passwords in the client.
- If setting `relay` is on, create the connection with `iceTransportPolicy: 'relay'`.
- The base product is **two peers**. Larger rooms (Plus) need a mesh limit or an SFU decision from the owner; do not silently build a mesh above 4 people.
- Stop all tracks and close the peer connection on leave and on unmount. Check for leaked tracks (the camera light must go off).
- Show connection state as `StatusText`, never a blocking overlay: Connecting (yellow), Connected (green), Reconnecting (yellow), Failed (red) with an outline "Try again" button.
- Echo guard and drift correction are described in 7.5. Write unit tests for the echo guard (no re-broadcast of a remote command) and for the drift calculation.
- Room membership is checked on the server for every socket event. A client claiming a room code it did not join must be ignored.
- Rate limit chat and playback events per socket (for example 20 chat messages per 10 seconds, 10 playback commands per second). Drop and log violations.

---

## 10. Accessibility checklist (every page)

- Every control reachable by keyboard in a sensible order; focus ring visible (`outline: 2px solid var(--fg)`, offset 2px); never remove outlines without a replacement.
- Every input has a visible `label`. Placeholders are hints, not labels.
- Errors are announced (`role="alert"` or `aria-live`) and linked with `aria-describedby`; invalid fields carry `aria-invalid="true"`.
- Icon-only buttons have `aria-label`. Toggle buttons use `aria-pressed`. Switches use `role="switch"` with `aria-checked`.
- Dialogs trap focus, restore focus on close, close on Escape, and put initial focus on the **safe** action.
- Colour is never the only signal: status always has text.
- Contrast: body text at least 4.5:1 in both themes. Check `--mut` on `--bg` in both themes.
- Touch targets at least 44px (36px for small inline buttons that sit in a row with spacing).
- Motion respects `prefers-reduced-motion` and the in-app setting.
- Landmarks: one `header`, one `main`, `nav` with an `aria-label`. Provide a "Skip to content" link that appears on focus.
- Page `title` updates per route ("Settings | CYPR VIAM").

---

## 11. Security and privacy rules (apply to every feature)

Client:

- Never render user text with `dangerouslySetInnerHTML`. Chat, names, room names and about text are plain text.
- Validate and trim inputs, but treat all client checks as convenience only.
- No secrets, API keys or TURN credentials in the bundle or in `localStorage`.
- Use `rel="noopener noreferrer"` on external links. Validate any user-supplied URL (only `http` and `https`) before use.
- Do not log personal data to the console in production builds.

Server (build or verify, and report what is missing):

- Passwords hashed with argon2id or bcrypt (cost 12 or more). Never log or return them.
- Sessions in httpOnly, Secure, SameSite=Lax cookies. CSRF protection on state-changing routes.
- Re-validate every field the client validates, with the same rules, using a schema library.
- Rate limit and lock out: login, signup, password reset, room join by code, invite creation.
- Generic auth errors (7.1). No account enumeration on login, signup or reset.
- Room codes from a cryptographic random source; room passwords hashed; invite expiry and approval enforced server-side; closed rooms reject joins.
- Authorisation on every object: a user can only read or change their own settings, rooms they host, and conversations they belong to. Admin routes check the role every time and write an audit log.
- Settings that promise privacy (`findme`, `inviteme`, `online`, `act`, `typing`, `hist`, `relay`) must change server behaviour, not only the UI.
- Security headers: Content-Security-Policy (allow only the YouTube embed and your own origins), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` for camera and microphone limited to your origin.
- Uploads (profile photo): allowlist of image types, size cap, re-encode, strip EXIF, random file names.
- Data deletion actually deletes (or schedules deletion with a stated delay) and the UI says which.

---

## 12. Performance

- Route-level code splitting with `React.lazy`. Keep the first load under a sensible budget (aim for under 200 KB gzip of JS for login and home).
- Fonts: preconnect, `display=swap`, only the weights used (Manrope 400, 500, 600; Montserrat 500, 600; Onest 600).
- Use `backdrop-blur` on cards sparingly; avoid stacking many blurred layers on mobile.
- Memoise list rows in chat and admin tables; virtualise a list when it can exceed about 200 rows.
- Debounce search inputs by 200 ms. Cancel in-flight requests on route change.
- Never poll when a socket event can do the job.
- Keep heartbeats and presence updates throttled.

---

## 13. Testing

Unit and component (Vitest and React Testing Library):

- Validation helpers: email, handle, password score, room name, room URL, join code extraction.
- `StrengthMeter` labels for each score. `ConfirmDialog` type-to-confirm. `Segmented` keyboard behaviour. `Switch` toggling.
- Settings store: defaults, validation of stored values, `reset`, privacy presets.
- Echo guard and drift correction.

End to end (Playwright):

1. Sign up with a weak password (blocked), then a strong one (allowed), land on Home.
2. Log out, log in with a wrong password (generic error), then correct.
3. Create a room with a password, see the success card, copy the link, join from a second browser context, approve the knock.
4. Two contexts: play, pause and seek stay in sync within one second.
5. Settings: apply Strict preset, reload, values persist; change theme and message size; delete-account dialog requires the word "delete".
6. Admin: non-admin gets blocked; admin suspends a user through the dialog.
7. Visual snapshots of every page at 375, 768 and 1280 widths in both themes.

Run lint, tests and a production build before saying a page is done.

---

## 14. Definition of done (check every item, per page)

- [ ] Matches the prototype at 375, 768 and 1280 in dark and light (take screenshots and attach them to your report; the owner reviews visually).
- [ ] Uses `@chaiui/*` items where they exist.
- [ ] One solid button per screen; buttons inside cards are soft.
- [ ] One highlight phrase per paragraph at most.
- [ ] No shadow, no gradient text, no all-caps eyebrow, no orange fill, no emoji, no em dash.
- [ ] Empty, loading, error and success states built.
- [ ] Keyboard and screen reader pass (section 10).
- [ ] Server-side enforcement exists or is listed as `TODO(backend)`.
- [ ] Tests added and passing; lint clean; build passes.

Self-review commands (run from the repo root, adjust the path; every hit is a finding unless the exception applies):

```bash
# em dashes (always a finding)
grep -rn "$(printf '\342\200\224')" src/
# orange fills (allowed only: logo, segmented active fill, footer hairline)
grep -rnE "bg-orange-|bg-\[#(FF7D0C|ff7d0c|FE9332|fe9332)\]" src/
# shadows
grep -rnE "shadow-(sm|md|lg|xl|2xl)|drop-shadow|box-shadow" src/
# gradient text
grep -rnE "bg-clip-text|text-transparent|background-clip" src/
# all-caps labels and tracked eyebrows
grep -rnE "uppercase|tracking-widest" src/
# unsafe rendering
grep -rn "dangerouslySetInnerHTML" src/
# hardcoded secrets
grep -rnEi "(api[_-]?key|secret|password)\s*[:=]\s*['\"][^'\"]{6,}" src/
```

---

## 15. Order of work

1. Tokens, fonts, theme script, hexagon background.
2. Layouts (App and Auth), header, sidebar, router with lazy pages and guards.
3. Primitives (section 5) with a small internal preview route `/dev/ui` showing every primitive in both themes.
4. LoginPage and SignupPage (and the API layer for auth).
5. HomePage.
6. CreateRoomPage.
7. CinemaPage, then ChatPage, then CallPage (these touch realtime, so test with two browser contexts).
8. ConnectPage, AiPage.
9. SettingsPage with the schema, store and server persistence; make `ProfilePage` and `RoomsPage` export sections and redirect their routes.
10. UpgradePage, AdminPage.
11. Accessibility, performance and end to end pass over all pages; fix findings.

Commit after each numbered step with a message like `feat(auth): add login and signup pages`. Keep commits small and scoped. Do not squash unrelated work together.

---

## 16. Final report format

When you finish (or when you stop), reply with:

1. **Done:** the pages and components completed, one line each.
2. **Deviations:** anything that differs from this guide or the prototype, and why.
3. **TODO(backend):** every stub, endpoint or socket event that still needs a real implementation, with the file and line.
4. **Security gaps:** anything in section 11 that is missing on the server.
5. **Open questions:** only the ones that block the owner's decisions (Plus prices and features, group room architecture, Google sign-in, AI provider).
6. **Checks run:** lint, tests, build, the self-review greps, and the screenshots you took.

Keep it short and concrete. No marketing language.

---

## 17. Things you must never do

- Never add orange, gold or bronze fills, or any new brand colour.
- Never add shadows, glows on cards, gradient text, floating tilted cards or hero badges.
- Never use emoji or em dashes.
- Never put secrets in the client or commit `.env` files.
- Never trust the client for permissions, plan limits or privacy settings.
- Never reveal whether an email or handle exists through login, reset or error text.
- Never auto-play audio, open the microphone, or start the camera without a visible, user-triggered action.
- Never silently change backend contracts, event names or database schema; propose it in the report.
- Never leave `console.log` debugging, commented-out code or unused files behind.
- Never mark a page done without screenshots and the checks in section 14.
