# SHERU CLUB VIP

A mobile-friendly, black-and-gold static frontend for GitHub Pages. It includes a PWA manifest and service worker. It is a UI project, **not** a complete wallet, authentication, payment, or transaction-verification system.

## Upload from an Android phone

1. Create a GitHub repository, for example `sheru-club-vip`.
2. In the repository, choose **Add file → Create new file**.
3. Create each file using the paths shown in this project. Create folders by including them in the filename, such as `assets/css/styles.css`.
4. Paste the corresponding file contents and commit each file (or upload the project folder using GitHub's web upload interface).
5. In the repository, open **Settings → Pages**.
6. Under **Build and deployment**, choose **Deploy from a branch**, select the branch containing the files and the `/ (root)` folder, then save.
7. Wait for the Pages deployment and open the URL shown in the Pages settings.

The project uses relative asset paths and can be served from a GitHub Pages project subpath. For PWA installation and service workers, use the HTTPS Pages URL rather than opening the files directly.

## Backend requirement

GitHub Pages is static hosting; it cannot securely run this project's login, registration, wallet, admin, or payment-verification functions. The JavaScript expects a same-origin `/api` service. Configure a backend or a secure API proxy to implement these routes:

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/login` | Authenticate and establish a secure session |
| `POST` | `/api/register` | Create an account with server-side validation |
| `POST` | `/api/logout` | Revoke the current session |
| `GET` | `/api/me` | Return the authenticated user's safe profile and wallet summary |
| `GET` | `/api/deposit/instructions` | Return `{ "qrImageUrl": "https://..." }` for the administrator-provided QR |
| `POST` | `/api/deposit/submit` | Validate amount and reference; record a pending manual-review request |
| `GET` | `/api/transactions` | Return only the authenticated user's transactions |
| `GET` | `/api/admin/transactions` | Return transaction records only to authorized admins |
| `POST` | `/api/admin/transactions/{id}/review` | Validate the admin decision, manually verify, and record an audited decision |

Use secure, `HttpOnly`, `Secure`, and appropriately `SameSite` session cookies; add CSRF protection for state-changing requests. Enforce authentication, authorization, input validation, rate limiting, and audit logging on the server. Store password hashes, never plaintext passwords. Do not trust client-supplied amounts, transaction status, user IDs, or admin decisions.

The UPI ID displayed in the deposit page is `7251080217@fam`. The QR code is intentionally not embedded in this repository; it must come from the trusted backend/admin configuration. Confirm the payment destination before publishing.

## Payment and legal safeguards

- A submitted transaction reference is **not** proof of payment.
- Deposits remain pending until verified manually through a trusted process.
- Never grant wallet credit based only on a browser request or an uploaded reference.
- Do not put admin passwords, secret API keys, or payment-provider secrets in frontend files.
- Do not enable real-money gaming or betting without applicable legal and payment-provider approval.

## PWA/offline behavior

The service worker caches static pages and assets for basic offline access. It does not cache `/api` responses or personal, wallet, admin, or transaction data. Online account features will not work until a secure backend is configured.
