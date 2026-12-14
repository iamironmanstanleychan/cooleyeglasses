# Cooley Eyeglasses

A static, browser-based eyewear storefront and store administration demo.

The project uses HTML, CSS, and JavaScript only. It does not require a backend,
database, npm packages, or a build step.

## Prerequisites

- A modern web browser such as Chrome, Edge, Firefox, or Safari.
- Optional: Python 3, if you want to run the site through a local web server.

For VS Code, use the **Five Server** extension:

- Extension ID: `yandeu.five-server`
- Do not use `ritwickdey.LiveServer` for this project.

No package installation or dependency setup is required.

## Installation and Running the Site

1. Download or clone this repository.
2. Open a terminal in the project folder.
3. Start a local web server:

   ```bash
   python3 -m http.server 5500
   ```

4. Open `http://localhost:5500/index.html` in a browser.

Alternatively, in VS Code:

1. Install the `yandeu.five-server` extension.
2. Open the project folder in VS Code.
3. Start Five Server from the VS Code command palette or status bar.
4. Open the generated local URL, `http://localhost:5500`.

You can also open `index.html` directly from the file system. A local server is
recommended because it provides a consistent browser origin and makes
`localStorage` behavior easier to test.

## Default Passwords

### Store Admin

- Page: `admin.html`
- Password: `ADMIN4321`

The admin password is checked by a SHA-256 digest in `admin.js`. The admin
session is kept in `sessionStorage` and automatically locks after five minutes
of inactivity.

### Default Customer Accounts

| Email | Password |
| --- | --- |
| `gtc@elchk.org.hk` | `hk12345678` |
| `headoffice@cice.edu.hk` | `hk12345678` |

These accounts are demo/seed accounts. They are not real customer accounts.

For a newly registered customer account, the password must contain 4 to 12
characters, use letters and numbers only, and include at least one letter and
one number.

## Default Orders

The first browser session creates two demo orders when no saved order data
exists:

| Order ID | Customer | Status | Items |
| --- | --- | --- | --- |
| `DEMO-ORDER-001` | `gtc@elchk.org.hk` | `Paid` | One unit of the first visible product |
| `DEMO-ORDER-002` | `headoffice@cice.edu.hk` | `Completed` | One unit each of the second and third visible products |

The demo orders use the current visible product catalog. If products are
changed or hidden, the demo order items may be updated to match the available
products.

## Default Reviews

The first browser session creates three demo reviews when no saved review data
exists:

| Review ID | Customer | Rating | Comment |
| --- | --- | --- | --- |
| `DEMO-REVIEW-001` | GTC ELCHK | 5 | `Make me look cool and trendy!` |
| `DEMO-REVIEW-002` | CICE Head Office | 5 | `Lightweight fit for outdoor cycling and running.` |
| `DEMO-REVIEW-003` | CICE Head Office | 5 | `Efficient shipping directly to my home address.` |

The demo review product IDs are assigned to the first three visible products.
The review date is created when the demo data is first seeded.

## How Data Is Stored

This project does not use a server or database. Data is stored in the current
browser's `localStorage`:

- `cooley_products`: product catalog and stock flags.
- `cooley_users`: registered customer accounts.
- `cooley_session`: signed-in customer session.
- `cooley_cart`: shopping cart.
- `cooley_orders`: orders.
- `cooley_reviews`: reviews.
- `cooley_coupon`: coupon state.
- `cooley_pending`: temporary checkout order.

The site also uses `window.name` as a fallback for pages opened with `file://`.

Because the data is browser-local:

- A different browser, browser profile, device, or PC will not see the changes.
- Clearing browser storage removes the saved changes.
- Private/incognito browsing may not retain changes.
- Other tabs on the same browser and website origin can receive storage updates.

## Admin Changes and Publishing

Changes made in Store Admin are saved to the current browser's local storage.
They do not automatically update the repository or another PC.

The **Export products.js** button downloads the current product catalog as a
`products.js` file. To publish those changes for all users:

1. Export `products.js` from Store Admin.
2. Replace the existing `products.js` in the project with the downloaded file.
3. Upload/publish the updated project to the web host.

The export does not automatically replace the project file or upload anything.

## Resetting Demo Data

In Store Admin, the **Reset Demo Data** button resets demo products, cart,
orders, reviews, and checkout state. Registered customer accounts are kept.

To restore the original seed data in a browser, clear that website's browser
storage and reload the site. The seed users, orders, and reviews will then be
created again.

## Project Files

### Folder and File Tree

```text
cooleyeglasses/
├── index.html              # Customer home page
├── product_list.html       # Product listing page
├── product.html            # Individual product and review page
├── account.html            # Sign-in and registration page
├── cart.html               # Shopping cart
├── checkout.html           # Checkout details
├── payment.html            # Payment simulation
├── order-confirmation.html # Confirmation after an order
├── orderhistory.html       # Customer order history
├── sitemap.html            # Sitemap
├── terms.html              # Terms and policies
├── admin.html              # Store Admin interface
├── products.js             # Default product and brand catalog
├── store.js                # Shared browser storage and store logic
├── style.css               # Customer storefront styles
├── admin.css               # Store Admin styles
├── home.js                 # Home-page banner and showcase
├── list.js                 # Product-list filtering
├── detail.js               # Product details and reviews
├── account.js              # Customer account actions
├── cart.js                 # Cart actions
├── checkout.js             # Pending-order creation
├── payment.js              # Final order creation
├── confirm.js              # Order-confirmation display
├── orderhistory.js         # Order-history display
├── admin.js                # Store Admin actions
├── Banner/                 # Homepage and category banner images
└── BrandModel/             # Product images organized by brand/category
```

The project also contains helper files such as `cleanup.py`, `sitemap.xml`,
and `README.md`. `cleanup.py` is a repository maintenance helper and is not
needed to run the website.

### How the Files Are Connected

The website is a set of linked static HTML pages. Each page loads the shared
JavaScript files it needs:

1. `products.js` defines the default catalog:
   `window.COOLEY_PRODUCTS` and `window.COOLEY_BRANDS`.
2. `store.js` loads that default catalog and manages browser-local data in
   `localStorage`. It exposes shared functions through `window.Cooley`.
3. A page-specific JavaScript file reads or updates the shared data:
   `home.js`, `list.js`, `detail.js`, `account.js`, `cart.js`,
   `checkout.js`, `payment.js`, `confirm.js`, `orderhistory.js`, or `admin.js`.
4. The HTML page provides the elements that the page-specific JavaScript
   finds by their IDs and updates.
5. `style.css` controls the customer pages, while `admin.css` controls
   `admin.html`.

The normal load order is:

```text
HTML page
  -> products.js (default catalog)
  -> store.js (shared storage and functions)
  -> page-specific JavaScript
  -> CSS already linked by the HTML page
```

For example, `index.html` loads `products.js`, `store.js`, and `home.js`.
`home.js` asks `store.js` for products and uses the HTML elements in
`index.html` to display the banners and product showcase.

### Main User Flow

```text
index.html
  -> product_list.html
  -> product.html
  -> cart.html
  -> checkout.html
  -> payment.html
  -> order-confirmation.html
```

- `list.js` filters and displays products from `store.js`.
- `detail.js` displays one product and allows registered customers to review it.
- `cart.js` adds or removes cart items.
- `checkout.js` creates a temporary pending order.
- `payment.js` turns the pending order into a saved order.
- `confirm.js` displays the saved order.
- `orderhistory.js` displays orders belonging to the signed-in customer.

### Admin Flow

```text
admin.html
  -> products.js (default catalog)
  -> store.js (browser-local data)
  -> admin.js (admin controls)
```

`admin.js` reads and updates products, users, reviews, and orders through
`store.js`. The **Export products.js** button downloads the current browser-
local catalog, but it does not replace the project file automatically.
