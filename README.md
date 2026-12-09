# Bimslee Essentials Hub

A publish-ready fragrance reseller website with a password-protected admin dashboard. The storefront and backend are both JavaScript; the server uses **only Node built-in modules**, so there is nothing to install.

## Run it

Requires Node.js 18 or newer.

```bash
npm start
# or
node server.js
```

Open <http://localhost:3000>. The admin dashboard is at <http://localhost:3000/admin>.

Default admin password: `bimslee2026` — **change it before publishing**.

## Configuration

Set these environment variables on your host:

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | Port the app listens on | `3000` |
| `ADMIN_PASSWORD` | Admin dashboard password | `bimslee2026` |
| `ADMIN_SECRET` | Secret used to sign admin sessions. Use a long random string; keeps sessions valid across restarts | random per start |

Example:

```bash
ADMIN_PASSWORD="a-long-password" ADMIN_SECRET="a-long-random-string" PORT=3000 npm start
```

## What the admin can do

- Add, edit, hide/unpublish and delete products (name, brand/category, price, size, notes, tag, description, image).
- Upload product images directly from the dashboard (JPG/PNG/WebP/GIF, up to 3 MB) into `assets/products/`.
- View and delete newsletter sign-ups.
- View orders, read the customer's delivery address and items, update order status, and delete orders.
- Edit the shop name, tagline, announcement strip and contact details.

Changes are saved to `data/*.json` and pushed to every open storefront and admin page instantly over Server-Sent Events — no refresh or rebuild needed. The featured/hero section is driven by the product marked "featured" (or the first active product), so it updates too.

## Checkout and payments

The cart's **Continue to checkout** button opens `checkout.html`, where the customer enters their name, email, phone and full delivery address. They then go to `payment.html`, a clearly labelled **Paystack demo** page.

- The demo page simulates a payment and posts the order to `/api/orders`.
- The server recalculates the total from the live catalogue (client-supplied prices are ignored), saves the order to `data/orders.json` and pushes it to the admin Orders tab instantly.
- No card details are sent to the server.
- The success screen links to `track.html`, and a **Track your order** link is in the store footer. Customers enter their order ID and the email used at checkout to see status and items. When admin changes an order's status, the tracking page updates live.
- To go live, replace `simulatePayment()` in `payment.js` with a real Paystack transaction and initialise the order only after Paystack confirms success.

## Data files

- `data/products.json` — product catalogue
- `data/settings.json` — shop identity and contact details
- `data/submissions.json` — newsletter sign-ups
- `data/orders.json` — customer orders, delivery addresses and status

Back up the `data/` folder and `assets/products/` together.

## Deploying

This is a Node app, so use a host that runs Node processes (Render, Railway, Fly.io, a VPS with PM2, etc.). Set the environment variables above and point the host at `npm start` / `server.js`. A purely static host (Netlify drop, GitHub Pages) will not work because the admin API needs a server.

For a VPS, a typical setup is:

```bash
git clone <your-repo>
cd <your-repo>
npm start            # or: pm2 start server.js --name bimslee
```

Put Nginx (or another reverse proxy) in front of it for HTTPS.

## Notes

- The storefront still works when opened directly as `index.html` (it falls back to the built-in catalogue); the admin and sign-up saving require the server.
- Product photos are sourced from Nigerian retailer listings for this demo. Confirm you have permission to use them commercially, or replace them via the admin upload tool.
