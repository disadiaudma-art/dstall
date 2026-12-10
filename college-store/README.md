# College Store (D STALL)

A scroll-driven storytelling web app plus a full management system for one college's stall: stock, sales, billing, student wallets and reports. About 200 students in 6 sections.

**Stack:** MongoDB + Mongoose · Express + Node (JWT in httpOnly cookies, bcrypt, Zod, Helmet, rate limiting, CORS) · React (Vite) + Tailwind · Zustand · React Router · Three.js / React Three Fiber · GSAP ScrollTrigger + Framer Motion · Socket.IO · Multer + Cloudinary · ExcelJS + PDFKit.

```
college-store/
├── server/
│   ├── .env.example
│   └── src/
│       ├── index.js            app, security middleware, routes, Socket.IO
│       ├── seed.js             10 products, 20 students / 6 sections, 1 admin
│       ├── config/             env.js, db.js
│       ├── models/             Student, Admin, Product, Order, Transaction, Settings
│       ├── middleware/auth.js  JWT cookie auth + role guards
│       ├── lib/
│       │   ├── orders.js       THE RULES: atomic stock, limit, accept/reject, counter billing
│       │   ├── settings.js     reads settings from Mongo on every check
│       │   ├── socket.js       real-time rooms (admin / student:<id>)
│       │   └── errors.js
│       └── routes/             auth, products, orders, billing, students, settings, reports
├── client/
│   ├── .env.example  vercel.json  vite.config.js  tailwind.config.js
│   └── src/
│       ├── three/StoreScene.jsx        3D storefront, shutter lifts, goods float out
│       ├── sections/                   Hero · Shelves · YourTab · ClosingTime (the 4 chapters)
│       ├── components/                 ProductCard (3D tilt), BillPanel (fly-to-bill, count-up, stamp), Bill (receipt cards), overlays (limit alert, toasts)
│       ├── pages/                      Home, Login, StudentPortal, admin/*
│       ├── store/                      Zustand: auth, shop, cart, ui, admin
│       └── lib/                        api, socket, fly, motion (reduced-motion helpers)
└── render.yaml
```

## Run it locally

You need Node 18.18+ and MongoDB (local, or a free Atlas cluster).

```bash
# 1. install
npm run install:all

# 2. configure
cp server/.env.example server/.env      # set MONGODB_URI and JWT_SECRET
# client needs no .env locally: Vite proxies /api, /uploads and /socket.io to :5000

# 3. seed (WIPES the database, so run it on a fresh DB only)
npm run seed

# 4. start (two terminals)
npm run dev:server     # http://localhost:5000
npm run dev:client     # http://localhost:5173
```

**Seeded logins**

| Role | Login | Password |
|---|---|---|
| Admin | `admin` | `admin123` (or `ADMIN_PASSWORD` in `.env`) |
| Students | `ADM1001` … `ADM1020` | `pass1001` … `pass1020` |

Change the admin password before any real use. Students can be added, deactivated and have passwords reset from **Admin → Settings**; students can change their own password from the navigation bar. Admins can set a student's wallet balance and dues in **Admin → Wallets**, with each balance change recorded in the transaction log.

To add many students at once, use **Admin → Settings → Import CSV**. Include the header row `admissionNo,name,section,password,walletBalance,dues`; use the section names configured in Settings. Wallet and dues can be `0`. Passwords must be at least 6 characters and are stored as hashes. Existing admission numbers and invalid rows are skipped and listed in the import report; imported non-zero balances are recorded as opening transactions.

## The two open questions: how I resolved them

1. **What does the ₹150 limit apply to?** Outstanding **dues**: `dues + new order total ≤ limit`. Not per order, not per month. Your React prototype (`getStudentSpent` vs `ORDER_CAP_LIMIT`) works the same way.
2. **Counter payment or prepaid wallet?** Both are supported through one admin setting, **Settings → "What does the limit control?"**:
   - `dues` (default): purchases add to `dues`, and the limit is checked against dues. Admin records cash received with **Wallets → Settle dues**.
   - `wallet`: purchases are paid from the prepaid `walletBalance`, and an order is blocked when the balance is too low. The limit alert shows the shortfall.

   Switching takes effect on the next order, with no redeploy. If you already know the answer, tell me and I'll remove the other mode.

## Business rules, and where the server enforces them

All in `server/src/lib/orders.js`; the browser only mirrors them for UX.

- **Stock:** `Product.updateOne({_id, isActive:true, stock:{$gte:qty}}, {$inc:{stock:-qty}})`. If it matches nothing, the order fails and any lines already decremented are put back. Two students can't take the last item.
- **Limit:** the student charge is also one atomic update with the limit inside the filter (`dues ≤ limit − total`), so two orders accepted at the same instant can't both squeeze under it.
- **Accept** claims the order with an atomic `pending → processing` lock, so two admins can't accept it twice.
- **Settings are read from Mongo on every order check** (no cache). Changing the limit applies immediately.
- **Sold out** products show a stamp and can't be ordered; the admin gets a live `stock:alert` and a banner. Low-stock alerts use the configurable threshold.
- Prices and names are always taken from the DB, never from the client. Every bill is one `Order` document that appears in the student's history and the admin records, plus a `Transaction` row.
- Auth is checked on every request. Deactivating a student takes effect immediately, including for live sessions.

## API

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/login` · `/logout` · `/change-password` · GET `/me` | all |
| GET | `/api/products` (admin: `?all=1`) | public |
| POST/PUT/DELETE | `/api/products[/:id]` (multipart image) | admin |
| POST | `/api/orders` | student |
| GET | `/api/orders/mine` | student |
| GET | `/api/orders?status=&section=` | admin |
| PATCH | `/api/orders/:id/accept` · `/reject` | admin |
| GET | `/api/students/search?q=` · `/api/students` · `/:id` · `/:id/transactions` | admin |
| POST/PATCH | `/api/students` · `/:id` · `/:id/reset-password` · `/:id/wallet` | admin |
| POST | `/api/billing` (counter sale) | admin |
| GET / PUT | `/api/settings` (PUT admin only) | public read |
| GET | `/api/reports/summary` · `/api/reports/export?format=xlsx\|csv\|pdf` | admin |

Socket.IO events: `stock:update`, `products:changed`, `settings:update`, `order:new`, `order:updated`, `stock:alert`, `student:update`.

## Motion and accessibility

- **Chapters:** 01 Morning rush (3D shutter + floating goods, scroll dollies the camera) → 02 Shelves (GSAP ScrollTrigger stagger, 3D hover tilt) → 03 Your tab (receipt prints out) → 04 Closing time (lamps switch off on scroll).
- **Cart:** items fly into the bill button, totals count up, and the result receipt is stamped SENT, then ACCEPTED or REJECTED live when the admin decides.
- **Reduced motion:** `prefers-reduced-motion` turns off the 3D canvas (a flat SVG storefront replaces it), the scroll scrubbing, tilt, fly, count-up and stamp animation. All content stays. Devices without WebGL get the same fallback.
- Mobile-first layout; the 3D scene reduces pixel ratio and object count on phones.

## Deploy: Atlas + Render + Vercel

1. **Atlas:** create a free cluster, a database user, and allow network access (`0.0.0.0/0` for Render's free tier, or Render's outbound IPs). Copy the `mongodb+srv://…/college_store` string. Run the seed once from your laptop with that URI in `server/.env`.
2. **Cloudinary (recommended):** create a free account and set the three `CLOUDINARY_*` vars. Without it, uploads go to the server's local disk, which **Render wipes on every deploy**.
3. **Render (API):** New → Blueprint (uses `render.yaml`) or a Web Service with root `server`, build `npm install`, start `npm start`. Set `MONGODB_URI`, `CLIENT_ORIGIN` (your Vercel URL, no trailing slash), `JWT_SECRET`. The free tier sleeps after inactivity, so the first request after idle is slow.
4. **Vercel (client):** import the repo, root directory `client`, framework Vite. Leave `VITE_API_ORIGIN` unset: `vercel.json` proxies `/api` and `/uploads` to Render so browser API requests remain same-origin. Set `VITE_SOCKET_ORIGIN=https://<your-service>.onrender.com` for Socket.IO.
5. **Cookies:** the API proxy avoids third-party cookies for normal API requests. Socket.IO still connects directly to Render; for private live events to work in browsers that block third-party cookies, put both services on one domain you own (`store.example.com` and `api.example.com`) and set `VITE_SOCKET_ORIGIN` and `VITE_API_ORIGIN` to the API domain, Render `CLIENT_ORIGIN` to the store domain, and `COOKIE_SAMESITE=lax`.

## Known limitations

- Pending orders don't reserve stock or count toward the limit; both are checked again at accept time. A student can queue several orders, but the server blocks any that would break the rules.
- Reports cap at 5,000 bills per export. The on-screen bill list shows the first 60.
- PDF exports write "Rs." because PDFKit's built-in fonts have no ₹ glyph. Excel and CSV use your configured currency symbol where it's a heading, and numbers elsewhere.
