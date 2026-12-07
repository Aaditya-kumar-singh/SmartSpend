# 42 — Account profile

- Profile is separate from financial Accounts and workspace Settings. Accessible from Manage, top-bar avatar and Ctrl+K.
- Supabase session identity is passed through a keyed React context. Account details are fetched with getUser(), checked against the bound identity, and display email, verification status, sign-in providers, creation date and last sign-in when available.
- Display name (1–80 characters) is saved via updateUser({data:{display_name}}), not a financial record. Metadata is presentation-only; no permission decisions use it. Provider avatars are not downloaded. Initials are derived locally.
- Password recovery requests a link for the server-verified email with the existing /auth/callback?flow=recovery route. A 60-second client cooldown follows successful requests; Supabase enforces server limits. Email delivery is not guaranteed. Passwords are set through the existing recovery screen, not exposed in Profile. Email change and identity linking are not implemented.
- Confirmed local sign-out ends the current browser session; no financial record deletion. Cancel leaves the session unchanged. Session changes continue to use the existing AuthGate isolation.
- Local/demo/Cloudflare Access modes show their actual access model, never fake personal account details or unsupported mutation buttons.
- Responsive layout and theme tokens retained. Existing sidebar fluid effects include Profile; all ten navigation links retained.
- Verification: 89/89 isolated browser checks, including two local-mode profile layouts and one seeded synthetic Supabase session fixture testing rejected/successful display name updates, recovery request, cooldown, mobile layout, cancel and confirmed local sign-out. Auth requests intercepted, no actual provider calls or financial writes. Typecheck and 117 unit tests passed. Hosted login/email delivery and deployment still need live verification.
- Project custom skill router not available. Existing auth contracts, React/CSS and isolated Chrome used. Unfinished Pro sidebar configuration excluded.
