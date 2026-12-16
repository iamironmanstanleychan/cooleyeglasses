/*
 * Shared store logic.
 *
 * Runtime state is browser-only: it is saved in localStorage, with window.name
 * used as a fallback for file:// pages. It is not sent to a server or shared
 * with another browser or device.
 */
(function () {
  "use strict";

  // These keys are the individual browser-storage entries used by the site.
  // A key is used to store a JSON string, not a JavaScript object directly.
  var KEYS = [
    "cooley_products",
    "cooley_hidden_brands",
    "cooley_users",
    "cooley_session",
    "cooley_cart",
    "cooley_orders",
    "cooley_reviews",
    "cooley_coupon",
    "cooley_pending"
  ];

  var ICONS = {
    bag: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.5 8h11l-.8 12h-9.4L6.5 8z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 8V7.2a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    minus: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12h14" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    remove: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
  }

  function readName() {
    // window.name is used only when pages are opened with file://. It provides
    // a second browser-local place to keep the state when localStorage is limited.
    try {
      if (!window.name || window.name.charAt(0) !== "{") return null;
      var data = JSON.parse(window.name);
      if (data && data.__cooley === 1) return data;
    } catch (err) {}
    return null;
  };

  function readLS() {
    // Read the persisted state from localStorage. localStorage is scoped to the
    // browser profile and website origin, so other browsers/devices cannot read it.
    var data = { __cooley: 1, rev: 0 };
    try {
      data.rev = Number(localStorage.getItem("cooley_rev") || 0);
      for (var i = 0; i < KEYS.length; i++) {
        var value = localStorage.getItem(KEYS[i]);
        if (value != null) data[KEYS[i]] = value;
      }
    } catch (err) {}
    return data;
  }

  function adopt(src) {
    var next = { __cooley: 1, rev: Number(src && src.rev) || 0 };
    for (var i = 0; i < KEYS.length; i++) {
      if (src && src[KEYS[i]] != null) next[KEYS[i]] = src[KEYS[i]];
    }
    return next;
  }

  function writeThrough(src) {
    // Keep both browser-local storage locations in sync. The revision number
    // (rev) is used to choose the newer copy when the page starts.
    var blob = { __cooley: 1, rev: Number(src.rev) || 0 };
    for (var i = 0; i < KEYS.length; i++) {
      if (src[KEYS[i]] != null) blob[KEYS[i]] = src[KEYS[i]];
    }
    try {
      window.name = JSON.stringify(blob);
    } catch (err) {}
    try {
      localStorage.setItem("cooley_rev", String(blob.rev));
      for (var j = 0; j < KEYS.length; j++) {
        if (blob[KEYS[j]] == null) localStorage.removeItem(KEYS[j]);
        else localStorage.setItem(KEYS[j], blob[KEYS[j]]);
      }
    } catch (err2) {}
  }

  var memory = readName();
  var disk = readLS();
  // Choose the copy with the larger revision number, then write that copy back
  // to both storage locations.
  var state = adopt(memory && (Number(memory.rev) || 0) > (Number(disk.rev) || 0) ? memory : disk);
  writeThrough(state);

  window.addEventListener("storage", function (event) {
    // The storage event fires in another tab when that tab changes localStorage.
    // Reload the state here so open tabs can see the same browser-local data.
    if (!event.key || event.key === "cooley_rev" || KEYS.indexOf(event.key) !== -1) {
      state = adopt(readLS());
    }
  });

  function persist() {
    // Every change increments the revision number before writing. This helps the
    // page distinguish a newer state from an older saved copy.
    state.rev = (Number(state.rev) || 0) + 1;
    writeThrough(state);
  }

  function getJSON(key, fallback) {
    if (state[key] == null) return fallback;
    try {

      // Stored values are JSON strings; parse them back into objects or arrays for the app.

      return JSON.parse(state[key]);
    } catch (err) {
      return fallback;
    }
  }

  function round10(amount) {
    var n = Number(amount);
    if (!isFinite(n)) n = 0;
    return Math.round(n / 10) * 10;
  }

  function formatHKD(amount) {
    var n = round10(amount);
    var sign = n < 0 ? "-" : "";
    var s = String(Math.abs(n));
    var out = "";
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += ",";
      out += s.charAt(i);
    }
    return sign + "HK$" + out;
  }

  function unitPrice(product) {
    var price = round10(product.price);
    var pct = Number(product.saleDiscountPercent) || 0;
    if (product.isSale && pct > 0) {
      return Math.round((price * (1 - pct / 100)) / 10) * 10;
    }
    return price;
  }

  function lineTotal(unit, qty) {
    return Math.round((unit * qty) / 10) * 10;
  }

  function totals(lines, couponOn) {
    var sub = 0;
    for (var i = 0; i < lines.length; i++) {
      sub += lineTotal(lines[i].unitPrice, lines[i].qty);
    }
    sub = Math.round(sub / 10) * 10;
    var total = sub;
    if (couponOn && sub > 0) total = Math.round((sub * 0.9) / 10) * 10;
    return { subtotal: sub, discount: sub - total, total: total };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getProducts() {
    var custom = getJSON("cooley_products", null);
    if (Array.isArray(custom)) {
      if (normalizeProductFlags(custom)) saveProducts(custom);
      return custom;
    }
    var products = clone(window.COOLEY_PRODUCTS || []);
    normalizeProductFlags(products);
    return products;
  }

  function seedDemoData() {
    var changed = false;
    var users = getJSON("cooley_users", []);
    if (!Array.isArray(users) || !users.length) {
      state.cooley_users = JSON.stringify([
        {
          id: "U-DEMO-GTC",
          email: "gtc@elchk.org.hk",
          password: "hk12345678",
          phone: "91234567",
          address: "Room 1405, 12 Tak Hing Street, Jordan, Kowloon",
          name: "GTC ELCHK",
          welcomeCoupon: false,
          isSeedUser: true,
          welcome10Used: true,
          welcome10Available: 0,
          createdAt: new Date().toISOString()
        },
        {
          id: "U-DEMO-CICE",
          email: "headoffice@cice.edu.hk",
          password: "hk12345678",
          phone: "62345678",
          address: "G/F-3/F, 5 Dyer Avenue, Hung Hom, Kowloon",
          name: "CICE Head Office",
          welcomeCoupon: false,
          isSeedUser: true,
          welcome10Used: true,
          welcome10Available: 0,
          createdAt: new Date().toISOString()
        }
      ]);
      changed = true;
    }
    users = getJSON("cooley_users", []);
    var seedEmails = ["gtc@elchk.org.hk", "headoffice@cice.edu.hk"];
    var existingOrders = getJSON("cooley_orders", []);
    if (!Array.isArray(existingOrders)) existingOrders = [];
    for (var u = 0; u < users.length; u++) {
      var userEmail = String(users[u].email || "").trim().toLowerCase();
      var isSeedUser = seedEmails.indexOf(userEmail) !== -1;
      if (isSeedUser && users[u].isSeedUser !== true) {
        users[u].password = "hk12345678";
        users[u].isSeedUser = true;
        changed = true;
      }
      if (isSeedUser && users[u].welcome10Used !== true) {
        users[u].welcome10Used = true;
        changed = true;
      }
      if (isSeedUser && users[u].welcomeCoupon !== false) {
        users[u].welcomeCoupon = false;
        changed = true;
      }
      if (isSeedUser && users[u].welcome10Available !== 0) {
        users[u].welcome10Available = 0;
        changed = true;
      } else if (users[u].welcome10Available === "0" || users[u].welcome10Available === "1") {
        users[u].welcome10Available = Number(users[u].welcome10Available);
        changed = true;
      } else if (users[u].welcome10Available !== 0 && users[u].welcome10Available !== 1) {
        var priorOrder = false;
        for (var existingOrderIndex = 0; existingOrderIndex < existingOrders.length; existingOrderIndex++) {
          if (String(existingOrders[existingOrderIndex].email || "").trim().toLowerCase() === userEmail) {
            priorOrder = true;
            break;
          }
        }
        users[u].welcome10Available = users[u].welcome10Used === true || priorOrder ? 0 : 1;
        changed = true;
      }
    }
    if (changed) state.cooley_users = JSON.stringify(users);

    var visibleProducts = getStorefrontProducts();
    var gtcProduct = visibleProducts[0] || null;
    var ciceProduct1 = visibleProducts[1] || gtcProduct;
    var ciceProduct2 = visibleProducts[2] || ciceProduct1 || gtcProduct;
    var gtcProductId = gtcProduct ? gtcProduct.id : "";
    var ciceProductId1 = ciceProduct1 ? ciceProduct1.id : "";
    var ciceProductId2 = ciceProduct2 ? ciceProduct2.id : "";

    var productsById = {};
    for (var p = 0; p < visibleProducts.length; p++) {
      productsById[visibleProducts[p].id] = visibleProducts[p];
    }

    var order = function (id, email, status, productIds) {
      var items = [];
      var lines = [];
      for (var j = 0; j < productIds.length; j++) {
        var product = productsById[productIds[j]];
        if (!product) continue;
        var price = unitPrice(product);
        items.push({
          id: product.id,
          brand: product.brand,
          model: product.model,
          qty: 1,
          unitPrice: price,
          image0: product.image0 || ""
        });
        lines.push({ unitPrice: price, qty: 1 });
      }
      var amounts = totals(lines, false);
      var customer = userByEmail(email);
      return {
        id: id,
        email: email,
        customerName: customer ? customer.name : "",
        phone: customer ? customer.phone : "",
        address: customer ? customer.address : "",
        items: items,
        subtotal: amounts.subtotal,
        discount: amounts.discount,
        total: amounts.total,
        coupon: "",
        status: status,
        createdAt: new Date().toISOString()
      };
    };

    var orders = getJSON("cooley_orders", []);
    if (Array.isArray(orders)) {
      for (var o = 0; o < orders.length; o++) {
        var oldStatus = orders[o].status;
        if (oldStatus === "Confirmed") orders[o].status = "Paid";
        else if (oldStatus === "Delivered") orders[o].status = "Completed";
        if (oldStatus !== orders[o].status) changed = true;

        if (orders[o].id === "DEMO-ORDER-001" && gtcProductId) {
          var gtcDemo = order("DEMO-ORDER-001", "gtc@elchk.org.hk", "Paid", [gtcProductId]);
          gtcDemo.createdAt = orders[o].createdAt || gtcDemo.createdAt;
          orders[o] = gtcDemo;
          changed = true;
        } else if (orders[o].id === "DEMO-ORDER-002") {
          var ciceIds = ciceProductId1 && ciceProductId2
            ? [ciceProductId1, ciceProductId2]
            : [];
          var ciceDemo = order("DEMO-ORDER-002", "headoffice@cice.edu.hk", "Completed", ciceIds);
          ciceDemo.createdAt = orders[o].createdAt || ciceDemo.createdAt;
          orders[o] = ciceDemo;
          changed = true;
        }

        var customer = userByEmail(orders[o].email);
        if (customer) {
          if (!orders[o].customerName && customer.name) {
            orders[o].customerName = customer.name;
            changed = true;
          }
          if (!orders[o].phone && customer.phone) {
            orders[o].phone = customer.phone;
            changed = true;
          }
          if (!orders[o].address && customer.address) {
            orders[o].address = customer.address;
            changed = true;
          }
        }
      }
      if (orders.length && changed) state.cooley_orders = JSON.stringify(orders);
    }
    if (!Array.isArray(orders) || !orders.length) {
      state.cooley_orders = JSON.stringify([
        order("DEMO-ORDER-001", "gtc@elchk.org.hk", "Paid", gtcProductId ? [gtcProductId] : []),
        order("DEMO-ORDER-002", "headoffice@cice.edu.hk", "Completed",
          ciceProductId1 && ciceProductId2 ? [ciceProductId1, ciceProductId2] : [])
      ]);
      orders = JSON.parse(state.cooley_orders);
      changed = true;
    }

    var reviews = getJSON("cooley_reviews", []);
    if (!Array.isArray(reviews) || !reviews.length) {
      var createdAt = new Date().toISOString();
      state.cooley_reviews = JSON.stringify([
        {
          id: "DEMO-REVIEW-001",
          productId: gtcProductId,
          userName: "GTC ELCHK",
          userEmail: "gtc@elchk.org.hk",
          rating: 5,
          comment: "Make me look cool and trendy!",
          date: createdAt,
          hidden: false
        },
        {
          id: "DEMO-REVIEW-002",
          productId: ciceProductId1,
          userName: "CICE Head Office",
          userEmail: "headoffice@cice.edu.hk",
          rating: 5,
          comment: "Lightweight fit for outdoor cycling and running.",
          date: createdAt,
          hidden: false
        },
        {
          id: "DEMO-REVIEW-003",
          productId: ciceProductId2,
          userName: "CICE Head Office",
          userEmail: "headoffice@cice.edu.hk",
          rating: 5,
          comment: "Efficient shipping directly to my home address.",
          date: createdAt,
          hidden: false
        }
      ]);
      reviews = JSON.parse(state.cooley_reviews);
      changed = true;
    }
    if (Array.isArray(reviews)) {
      var demoReviewProductIds = {
        "DEMO-REVIEW-001": gtcProductId,
        "DEMO-REVIEW-002": ciceProductId1,
        "DEMO-REVIEW-003": ciceProductId2
      };
      for (var r = 0; r < reviews.length; r++) {
        var demoProductId = demoReviewProductIds[reviews[r].id];
        var isDemoReview = Object.prototype.hasOwnProperty.call(demoReviewProductIds, reviews[r].id);
        if (isDemoReview && Number(reviews[r].rating || reviews[r].stars || 0) !== 5) {
          reviews[r].rating = 5;
          changed = true;
        }
        if (demoProductId && reviews[r].productId !== demoProductId) {
          reviews[r].productId = demoProductId;
          changed = true;
        }
      }
      if (changed) state.cooley_reviews = JSON.stringify(reviews);
    }

    if (changed) persist();
  }

  function normalizeProductFlags(products) {
    var changed = false;
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      if (typeof product.isFeatured !== "boolean") {
        product.isFeatured = false;
        changed = true;
      }
      if (typeof product.noStock !== "boolean") {
        product.noStock = false;
        changed = true;
      }
    }
    return changed;
  }

  function saveProducts(list) {
    // Product availability is stored in this browser's cooley_products value.
    // noStock means "this product is unavailable." It is a manual admin flag:
    // placing an order does not automatically change it.
    normalizeProductFlags(list);
    state.cooley_products = JSON.stringify(list);
    persist();
  }

  function getStorefrontProducts() {
    return getProducts().filter(function (product) {
      return product.noStock !== true && !isBrandHidden(product.brand);
    });
  }

  function getProduct(id) {
    var list = getProducts();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        return list[i].noStock === true || isBrandHidden(list[i].brand) ? null : list[i];
      }
    }
    return null;
  }

  function getHiddenBrands() {
    var brands = getJSON("cooley_hidden_brands", []);
    if (!Array.isArray(brands)) return [];
    return brands.filter(function (brand, index) {
      return typeof brand === "string" && brand !== "" && brands.indexOf(brand) === index;
    });
  }

  function isBrandHidden(brand) {
    return getHiddenBrands().indexOf(brand) !== -1;
  }

  function setBrandHidden(brand, hidden) {
    brand = String(brand || "").trim();
    if (!brand) return;
    var brands = getHiddenBrands();
    var index = brands.indexOf(brand);
    if (hidden && index === -1) brands.push(brand);
    else if (!hidden && index !== -1) brands.splice(index, 1);
    state.cooley_hidden_brands = JSON.stringify(brands);
    persist();
  }

  function getBrands() {
    var ordered = [];
    var seen = {};
    var seed = window.COOLEY_BRANDS || [];
    for (var i = 0; i < seed.length; i++) {
      seen[seed[i].name] = seed[i].banner || "";
      ordered.push(seed[i].name);
    }
    var products = getProducts();
    var extras = [];
    for (var j = 0; j < products.length; j++) {
      if (!seen.hasOwnProperty(products[j].brand)) {
        seen[products[j].brand] = "";
        extras.push(products[j].brand);
      }
    }
    extras.sort();
    ordered = ordered.concat(extras);
    var brands = [];
    for (var k = 0; k < ordered.length; k++) {
      brands.push({ name: ordered[k], banner: seen[ordered[k]] || "" });
    }
    return brands;
  }

  function getVisibleBrands() {
    return getBrands().filter(function (brand) {
      return !isBrandHidden(brand.name);
    });
  }

  function getUsers() {
    var users = getJSON("cooley_users", []);
    return Array.isArray(users) ? users : [];
  }

  function saveUsers(users) {
    state.cooley_users = JSON.stringify(users);
    persist();
  }

  function currentUser() {
    var email = state.cooley_session || "";
    if (!email) return null;
    var users = getUsers();
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === email) return users[i];
    }
    return null;
  }

  function userByEmail(email) {
    email = String(email || "").trim().toLowerCase();
    var users = getUsers();
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === email) return users[i];
    }
    return null;
  }

  function login(email, password) {
    email = String(email || "").trim().toLowerCase();
    var users = getUsers();
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === email && users[i].password === password) {
        state.cooley_session = email;
        if (isWelcome10Eligible(users[i])) {
          if (state.cooley_coupon !== "OFF") state.cooley_coupon = "WELCOME10";
        } else {
          state.cooley_coupon = "OFF";
        }
        persist();
        return { ok: true, user: users[i] };
      }
    }
    return { ok: false, message: "Email or password does not match a registered account." };
  }

  function logout() {
    delete state.cooley_session;
    persist();
  }

  function register(fields) {
    fields = fields || {};
    var email = String(fields.email || "").trim().toLowerCase();
    var phone = String(fields.phone || "").replace(/\s/g, "");
    var address = String(fields.address || "").trim();
    var password = String(fields.password || "");
    var name = String(fields.name || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address." };
    if (!/^[1-9]\d{7}$/.test(phone)) return { ok: false, message: "Enter an 8-digit Hong Kong phone number not starting with 0." };
    if (!address) return { ok: false, message: "Enter an address." };
    if (!/^[A-Za-z0-9\s,.\-\/]+$/.test(address)) return { ok: false, message: "Address may contain only letters, numbers, spaces, commas, periods, hyphens, and slashes." };
    if (!/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{4,12}$/.test(password)) return { ok: false, message: "Password must be 4–12 characters combining letters and numbers only." };
    if (userByEmail(email)) return { ok: false, message: "That email is already registered. Sign in instead." };
    var users = getUsers();
    var user = {
      id: "U" + Date.now(),
      email: email,
      password: password,
      phone: phone,
      address: address,
      name: name || email.split("@")[0],
      welcomeCoupon: true,
      isSeedUser: false,
      welcome10Used: false,
      welcome10Available: 1,
      createdAt: new Date().toISOString()
    };
    users.push(user);
    state.cooley_users = JSON.stringify(users);
    state.cooley_session = email;
    state.cooley_coupon = "WELCOME10";
    persist();
    return { ok: true, user: user };
  }

  function updateUser(email, patch) {
    var users = getUsers();
    var found = null;
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === email) {
        if (patch.phone != null) users[i].phone = patch.phone;
        if (patch.address != null) users[i].address = patch.address;
        if (patch.name != null) users[i].name = patch.name;
        found = users[i];
      }
    }
    if (!found) return null;
    state.cooley_users = JSON.stringify(users);
    persist();
    return found;
  }

  function setWelcome10Available(email, available) {
    email = String(email || "").trim().toLowerCase();
    if (available !== 1 || isSeedEmail(email)) return false;
    var users = getUsers();
    var found = false;
    for (var i = 0; i < users.length; i++) {
      if (String(users[i].email || "").trim().toLowerCase() === email
          && users[i].isSeedUser !== true) {
        users[i].welcome10Available = 1;
        users[i].welcomeCoupon = true;
        found = true;
      }
    }
    if (!found) return false;
    state.cooley_users = JSON.stringify(users);
    persist();
    return true;
  }

  function deleteUser(email) {
    var users = getUsers().filter(function (user) { return user.email !== email; });
    state.cooley_users = JSON.stringify(users);
    if (state.cooley_session === email) delete state.cooley_session;
    persist();
  }

  function getCart() {
    var cart = getJSON("cooley_cart", []);
    return Array.isArray(cart) ? cart : [];
  }

  function saveCart(cart) {
    state.cooley_cart = JSON.stringify(cart);
    persist();
  }

  function addToCart(id, qty) {
    var product = getProduct(id);
    if (!product) return;
    qty = qty || 1;
    var cart = getCart();
    var found = null;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].id === id) found = cart[i];
    }
    if (found) found.qty = Math.min(10, (found.qty || 1) + qty);
    else cart.push({ id: id, qty: Math.min(10, qty) });
    saveCart(cart);
  }

  function setQty(id, qty) {
    var cart = getCart().filter(function (item) { return item.id !== id; });
    if (qty > 0) cart.push({ id: id, qty: Math.min(10, qty) });
    saveCart(cart);
  }

  function clearCart() {
    state.cooley_cart = JSON.stringify([]);
    persist();
  }

  function cartCount() {
    var cart = getCart();
    var n = 0;
    for (var i = 0; i < cart.length; i++) n += cart[i].qty || 0;
    return n;
  }

  function cartLines() {
    var byId = {};
    var products = getProducts();
    for (var i = 0; i < products.length; i++) byId[products[i].id] = products[i];
    var lines = [];
    var cart = getCart();
    for (var j = 0; j < cart.length; j++) {
      var product = byId[cart[j].id];
      if (!product || product.noStock === true) continue;
      var qty = cart[j].qty || 1;
      if (qty < 1) qty = 1;
      if (qty > 10) qty = 10;
      lines.push({ product: product, qty: qty, unitPrice: unitPrice(product) });
    }
    return lines;
  }

  function couponOn(user) {
    return !!(isWelcome10Eligible(user) && state.cooley_coupon === "WELCOME10");
  }

  function isSeedEmail(email) {
    email = String(email || "").trim().toLowerCase();
    return email === "gtc@elchk.org.hk" || email === "headoffice@cice.edu.hk";
  }

  function isWelcome10Eligible(user) {
    if (!user || user.isSeedUser === true || isSeedEmail(user.email)
        || user.welcome10Available !== 1) return false;
    var signedIn = currentUser();
    if (!signedIn || String(signedIn.email || "").toLowerCase() !== String(user.email || "").toLowerCase()) {
      return false;
    }
    return true;
  }

  function applyCoupon(code) {
    var user = currentUser();
    if (String(code || "").trim().toUpperCase() !== "WELCOME10") {
      return { ok: false, message: "That code is not recognised." };
    }
    if (!user) return { ok: false, message: "Sign in with a registered account to use WELCOME10." };
    if (user.isSeedUser === true || isSeedEmail(user.email)) {
      state.cooley_coupon = "OFF";
      persist();
      return { ok: false, message: "WELCOME10 is reserved for newly registered customers on their first order." };
    }
    if (!isWelcome10Eligible(user)) {
      state.cooley_coupon = "OFF";
      persist();
      return { ok: false, message: "WELCOME10 is available only on your first order." };
    }
    state.cooley_coupon = "WELCOME10";
    persist();
    return { ok: true };
  }

  function clearCoupon() {
    state.cooley_coupon = "OFF";
    persist();
  }

  function armCoupon(user) {
    if (isWelcome10Eligible(user) && state.cooley_coupon !== "OFF") {
      state.cooley_coupon = "WELCOME10";
      persist();
    } else if (state.cooley_coupon === "WELCOME10") {
      state.cooley_coupon = "OFF";
      persist();
    }
  }

  function getReviews(productId) {
    var list = getJSON("cooley_reviews", []);
    if (!Array.isArray(list)) return [];
    var normalized = list.map(function (review) {
      review = review && typeof review === "object" ? review : {};
      return {
        id: review.id || ("R" + Date.now()),
        productId: review.productId,
        userName: review.userName || review.name || review.userEmail || review.email || "",
        userEmail: String(review.userEmail || review.email || "").trim().toLowerCase(),
        rating: Number(review.rating) || 0,
        comment: String(review.comment != null ? review.comment : (review.text || "")),
        date: review.date || review.createdAt || "",
        hidden: review.hidden === true
      };
    });
    if (JSON.stringify(normalized) !== JSON.stringify(list)) {
      state.cooley_reviews = JSON.stringify(normalized);
      persist();
    }
    if (productId != null) {
      normalized = normalized.filter(function (review) {
        return review.productId === productId && review.hidden !== true;
      });
    }
    return normalized.sort(function (a, b) {
      return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0);
    });
  }

  function reviewsFor(productId) {
    return getReviews(productId);
  }

  function verifiedPurchaseOrder(email, productId) {
    email = String(email || "").trim().toLowerCase();
    var orders = getOrders();
    for (var i = 0; i < orders.length; i++) {
      var order = orders[i];
      var status = String(order.status || "").toLowerCase();
      if (String(order.email || "").trim().toLowerCase() !== email
          || status === "cancelled" || status === "canceled"
          || !Array.isArray(order.items)) continue;
      for (var j = 0; j < order.items.length; j++) {
        var item = order.items[j];
        if (item && (item.id === productId || item.productId === productId)) {
          return order;
        }
      }
    }
    return null;
  }

  function addReview(productId, text, rating) {
    var user = currentUser();
    text = String(text || "").trim();
    if (!user) return { ok: false, message: "Sign in to leave a review." };
    if (!text) return { ok: false, message: "Write a comment before posting." };
    if (text.length > 600) return { ok: false, message: "Keep the comment under 600 characters." };
    rating = Number(rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return { ok: false, message: "Choose a rating from 1 to 5 stars." };
    }
    var reviews = getReviews();
    var review = {
      id: "R" + Date.now(),
      productId: productId,
      userName: user.name || user.email,
      userEmail: user.email,
      rating: rating,
      comment: text,
      date: new Date().toISOString(),
      hidden: false
    };
    reviews.push(review);
    state.cooley_reviews = JSON.stringify(reviews);
    persist();
    return { ok: true };
  }

  function setReviewHidden(id, hidden) {
    var reviews = getReviews();
    for (var i = 0; i < reviews.length; i++) {
      if (reviews[i].id === id) {
        reviews[i].hidden = hidden === true;
        state.cooley_reviews = JSON.stringify(reviews);
        persist();
        return;
      }
    }
  }

  function deleteReview(id) {
    var reviews = getReviews().filter(function (review) { return review.id !== id; });
    state.cooley_reviews = JSON.stringify(reviews);
    persist();
  }

  function getOrders() {
    var list = getJSON("cooley_orders", []);
    return Array.isArray(list) ? list : [];
  }

  function saveOrders(list) {
    // Saving an order records it in this browser only. This function updates
    // order and first-order coupon information, but it never edits products.
    // Stock availability is managed separately by the admin controls.
    var previousOrders = getOrders();
    var previousIds = {};
    for (var i = 0; i < previousOrders.length; i++) previousIds[previousOrders[i].id] = true;
    state.cooley_orders = JSON.stringify(list);
    var users = getUsers();
    var usersChanged = false;
    var completedNewOrder = false;
    for (var o = 0; o < list.length; o++) {
      if (previousIds[list[o].id] || String(list[o].status || "").toLowerCase() === "cancelled") continue;
      if (String(list[o].status || "").toLowerCase() === "canceled") continue;
      completedNewOrder = true;
      var email = String(list[o].email || "").trim().toLowerCase();
      for (var u = 0; u < users.length; u++) {
        if (String(users[u].email || "").trim().toLowerCase() === email) {
          if (users[u].welcome10Available !== 0) {
            users[u].welcome10Available = 0;
            usersChanged = true;
          }
          if (users[u].welcomeCoupon !== false) {
            users[u].welcomeCoupon = false;
            usersChanged = true;
          }
          if (users[u].welcome10Used !== true) {
            users[u].welcome10Used = true;
            usersChanged = true;
          }
        }
      }
    }
    if (usersChanged) state.cooley_users = JSON.stringify(users);
    if (completedNewOrder && state.cooley_coupon === "WELCOME10") state.cooley_coupon = "OFF";
    persist();
  }

  function getPending() {
    return getJSON("cooley_pending", null);
  }

  function setPending(order) {
    state.cooley_pending = JSON.stringify(order);
    persist();
  }

  function clearPending() {
    delete state.cooley_pending;
    persist();
  }

  function resetDemo() {
    delete state.cooley_products;
    delete state.cooley_users;
    delete state.cooley_session;
    delete state.cooley_cart;
    delete state.cooley_orders;
    delete state.cooley_reviews;
    delete state.cooley_coupon;
    delete state.cooley_pending;
    seedDemoData();
  }

  function setImg(img, path) {
    if (!path) {
      img.removeAttribute("src");
      return;
    }
    img.src = encodeURI(path);
  }

  function query() {
    var out = { brand: "", category: "", filter: "", q: "", id: "" };
    var search = location.search.charAt(0) === "?" ? location.search.substring(1) : location.search;
    if (!search) return out;
    var pairs = search.split("&");
    for (var i = 0; i < pairs.length; i++) {
      if (!pairs[i]) continue;
      var idx = pairs[i].indexOf("=");
      var key = decodeURIComponent((idx < 0 ? pairs[i] : pairs[i].substring(0, idx)).replace(/\+/g, " "));
      var value = decodeURIComponent((idx < 0 ? "" : pairs[i].substring(idx + 1)).replace(/\+/g, " "));
      if (out.hasOwnProperty(key)) out[key] = value;
    }
    return out;
  }

  function listHref(opts) {
    var keys = ["brand", "category", "filter", "q"];
    var parts = [];
    for (var i = 0; i < keys.length; i++) {
      if (opts[keys[i]]) parts.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(opts[keys[i]]));
    }
    return "product_list.html" + (parts.length ? "?" + parts.join("&") : "");
  }

  function currentPage() {
    var path = location.pathname || "";
    var file = path.split("/").pop();
    if (!file) return "index.html";
    return file;
  }

  function navActive(href) {
    var file = currentPage();
    var targetFile = href.split("?")[0];
    if (file !== targetFile) return false;
    var qpos = href.indexOf("?");
    if (qpos < 0) return !location.search;
    var want = queryFrom(href.substring(qpos + 1));
    var have = query();
    var keys = Object.keys(want);
    for (var i = 0; i < keys.length; i++) {
      if (have[keys[i]] !== want[keys[i]]) return false;
    }
    return true;
  }

  function queryFrom(search) {
    var out = {};
    var pairs = search.split("&");
    for (var i = 0; i < pairs.length; i++) {
      var idx = pairs[i].indexOf("=");
      var key = decodeURIComponent(pairs[i].substring(0, idx));
      var value = decodeURIComponent(pairs[i].substring(idx + 1));
      out[key] = value;
    }
    return out;
  }

  function priceBlock(product) {
    var wrap = document.createElement("p");
    wrap.className = "price";
    var unit = unitPrice(product);
    if (product.isSale && Number(product.saleDiscountPercent) > 0) {
      var was = document.createElement("s");
      was.textContent = formatHKD(product.price);
      var now = document.createElement("strong");
      now.textContent = formatHKD(unit);
      wrap.appendChild(was);
      wrap.appendChild(document.createTextNode(" "));
      wrap.appendChild(now);
    } else {
      var plain = document.createElement("strong");
      plain.textContent = formatHKD(product.price);
      wrap.appendChild(plain);
    }
    return wrap;
  }

  function productFlagBadges(product) {

    // Convert independent product flags into DOM badges; these flags are separate from category.

    var badges = document.createElement("span");
    badges.className = "product-badge-list";
    var flags = [
      { enabled: product.isFeatured === true, text: "Featured", className: "product-flag-featured" },
      { enabled: product.isSale === true, text: "Sale", className: "product-flag-sale" },
      { enabled: product.isNewArrival === true, text: "New", className: "product-flag-new" },
      { enabled: product.isBestSeller === true, text: "Best Seller", className: "product-flag-best" }
    ];
    for (var i = 0; i < flags.length; i++) {
      if (!flags[i].enabled) continue;
      var badge = document.createElement("span");
      badge.className = "product-flag " + flags[i].className;
      badge.textContent = flags[i].text;
      badges.appendChild(badge);
    }
    return badges;
  }

  function appendCard(parent, product) {
    if (!product || product.noStock === true) return;
    var link = document.createElement("a");
    link.className = "card";
    link.href = "product.html?id=" + encodeURIComponent(product.id);
    var media = document.createElement("div");
    media.className = "card-media";
    var img = document.createElement("img");
    img.width = 420;
    img.height = 210;
    img.alt = product.brand + " " + product.model;
    setImg(img, product.image0 || product.image1 || product.image2 || product.image3);
    media.appendChild(img);
    var brand = document.createElement("p");
    brand.className = "card-brand";
    brand.textContent = product.brand;
    var model = document.createElement("p");
    model.className = "card-model";
    model.textContent = product.model;
    var badges = productFlagBadges(product);
    if (badges.childElementCount) {
      model.appendChild(document.createTextNode(" "));
      model.appendChild(badges);
    }
    link.appendChild(media);
    link.appendChild(brand);
    link.appendChild(model);
    link.appendChild(priceBlock(product));
    parent.appendChild(link);
  }

  function renderChrome() {
    var header = document.getElementById("site-header");
    var footer = document.getElementById("site-footer");
    if (header) {
      var params = query();
      header.innerHTML = "";
      var skip = document.createElement("a");
      skip.className = "skip";
      skip.href = "#content";
      skip.textContent = "Skip to content";
      var announce = document.createElement("div");
      announce.className = "announce";
      announce.innerHTML = '<a href="account.html">New here? Sign up and take 10% off with code WELCOME10</a>';
      var sticky = document.createElement("div");
      sticky.className = "sticky-bar";
      var inner = document.createElement("div");
      inner.className = "header-inner";
      var logo = document.createElement("a");
      logo.className = "logo";
      logo.href = "index.html";
      logo.appendChild(document.createTextNode("COOL"));
      var logoIcon = document.createElement("img");
      logoIcon.src = "Banner/logo_icon.png";
      logoIcon.alt = "Cooley Eyeglasses";
      logo.appendChild(logoIcon);
      var form = document.createElement("form");
      form.className = "search";
      form.action = "product_list.html";
      form.method = "get";
      var input = document.createElement("input");
      input.type = "search";
      input.name = "q";
      input.setAttribute("aria-label", "Search eyewear");
      input.placeholder = "Search brand or model";
      if (params.q) input.value = params.q;
      var submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Search";
      form.appendChild(input);
      form.appendChild(submit);
      var tools = document.createElement("div");
      tools.className = "header-tools";
      tools.innerHTML = '<a href="account.html">Account</a><a href="cart.html">' + ICONS.bag + '<span>Cart</span> <span class="bag-count" id="bag-count">0</span></a><a href="admin.html">Admin</a>';
      inner.appendChild(logo);
      inner.appendChild(form);
      inner.appendChild(tools);
      var nav = document.createElement("nav");
      nav.className = "nav";
      nav.setAttribute("aria-label", "Store");
      var links = [
        ["All Eyewear", "product_list.html"],
        ["Eyeglasses", "product_list.html?category=Eyeglasses"],
        ["Sunglasses", "product_list.html?category=Sunglasses"],
        ["Sportsglasses", "product_list.html?category=Sportsglasses"],
        ["New Arrivals", "product_list.html?filter=new"],
        ["Featured", "product_list.html?filter=featured"],
        ["Best Sellers", "product_list.html?filter=best"],
        ["Sale", "product_list.html?filter=sale"]
      ];
      for (var i = 0; i < links.length; i++) {
        var a = document.createElement("a");
        a.href = links[i][1];
        a.textContent = links[i][0];
        if (navActive(links[i][1])) a.className = "is-active";
        nav.appendChild(a);
      }
      sticky.appendChild(inner);
      sticky.appendChild(nav);
      var perks = document.createElement("div");
      perks.className = "perks";
      perks.innerHTML = ''
        + '<a class="perk" href="terms.html#warranty" target="_blank" rel="noopener noreferrer"><img src="Banner/header_icon1.png" alt=""><span>Quality Lenses &amp; Frames</span></a>'
        + '<a class="perk" href="terms.html#returns" target="_blank" rel="noopener noreferrer"><img src="Banner/header_icon2.png" alt=""><span>30-Day Returns</span></a>'
        + '<a class="perk" href="terms.html#delivery" target="_blank" rel="noopener noreferrer"><img src="Banner/header_icon3.png" alt=""><span>Free Shipping</span></a>'
        + '<a class="perk" href="terms.html#CS" target="_blank" rel="noopener noreferrer"><img src="Banner/header_icon4.png" alt=""><span>Customer Support</span></a>';
      header.appendChild(skip);
      header.appendChild(announce);
      header.appendChild(sticky);
      header.appendChild(perks);
      var count = document.getElementById("bag-count");
      if (count) count.textContent = String(cartCount());
    }
    if (footer) {
      footer.innerHTML = ''
        + '<footer class="footer"><div class="footer-grid">'
        + '<div><h2>Shop</h2><a href="product_list.html">All Eyewear</a><a href="product_list.html?category=Eyeglasses">Eyeglasses</a><a href="product_list.html?category=Sunglasses">Sunglasses</a><a href="product_list.html?category=Sportsglasses">Sportsglasses</a><a href="product_list.html?filter=new">New Arrivals</a><a href="product_list.html?filter=featured">Featured</a><a href="product_list.html?filter=sale">Sale</a></div>'
        + '<div><h2>Help</h2><a href="terms.html" target="_blank" rel="noopener noreferrer">Terms</a><a href="terms.html#warranty" target="_blank" rel="noopener noreferrer">1-Year Warranty</a><a href="terms.html#returns" target="_blank" rel="noopener noreferrer">30-Day Return</a><a href="terms.html#delivery" target="_blank" rel="noopener noreferrer">Hong Kong Delivery</a><a href="terms.html#CS" target="_blank" rel="noopener noreferrer">Customer Support</a></div>'
        + '<div><h2>Account</h2><a href="account.html">Sign In</a><a href="cart.html">Cart</a><a href="account.html">Welcome Coupon</a><a href="admin.html">Admin</a><a href="sitemap.html">Sitemap</a></div>'
        + '</div><p class="legal">Prices in HK$. Every amount is rounded to the nearest 10 with no cents. WELCOME10 takes 10% off for registered customers, then rounds again.</p></footer>';
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("site-header")) renderChrome();
  });

  seedDemoData();

  window.Cooley = {
    icons: ICONS,
    round10: round10,
    formatHKD: formatHKD,
    unitPrice: unitPrice,
    lineTotal: lineTotal,
    totals: totals,
    getProducts: getProducts,
    getStorefrontProducts: getStorefrontProducts,
    getHiddenBrands: getHiddenBrands,
    isBrandHidden: isBrandHidden,
    setBrandHidden: setBrandHidden,
    saveProducts: saveProducts,
    getProduct: getProduct,
    getBrands: getBrands,
    getVisibleBrands: getVisibleBrands,
    getUsers: getUsers,
    saveUsers: saveUsers,
    currentUser: currentUser,
    userByEmail: userByEmail,
    login: login,
    logout: logout,
    register: register,
    updateUser: updateUser,
    setWelcome10Available: setWelcome10Available,
    deleteUser: deleteUser,
    getCart: getCart,
    addToCart: addToCart,
    setQty: setQty,
    clearCart: clearCart,
    cartCount: cartCount,
    cartLines: cartLines,
    couponOn: couponOn,
    applyCoupon: applyCoupon,
    clearCoupon: clearCoupon,
    armCoupon: armCoupon,
    getReviews: getReviews,
    reviewsFor: reviewsFor,
    verifiedPurchaseOrder: verifiedPurchaseOrder,
    addReview: addReview,
    setReviewHidden: setReviewHidden,
    deleteReview: deleteReview,
    getOrders: getOrders,
    saveOrders: saveOrders,
    getPending: getPending,
    setPending: setPending,
    clearPending: clearPending,
    resetDemo: resetDemo,
    setImg: setImg,
    query: query,
    listHref: listHref,
    priceBlock: priceBlock,
    productFlagBadges: productFlagBadges,
    appendCard: appendCard,
    renderChrome: renderChrome
  };
})();
