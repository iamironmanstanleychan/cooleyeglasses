(function () {
  "use strict";

  var ADMIN_PASSWORD_DIGEST = "1f73d0cf0a2dcd5db78a0ade56cca3501c6073ec861dd6cc7af35ec74bb1b1ba";

  function rotateRight(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }

  function sha256Fallback(value) {
    var constants = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var state = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    var encoded = unescape(encodeURIComponent(value));
    var bytes = [];
    var i;
    for (i = 0; i < encoded.length; i++) bytes.push(encoded.charCodeAt(i));
    var bitLength = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var highBits = Math.floor(bitLength / 0x100000000);
    var lowBits = bitLength >>> 0;
    bytes.push((highBits >>> 24) & 255, (highBits >>> 16) & 255, (highBits >>> 8) & 255, highBits & 255);
    bytes.push((lowBits >>> 24) & 255, (lowBits >>> 16) & 255, (lowBits >>> 8) & 255, lowBits & 255);

    for (var offset = 0; offset < bytes.length; offset += 64) {
      var words = new Array(64);
      for (i = 0; i < 16; i++) {
        var index = offset + i * 4;
        words[i] = ((bytes[index] << 24) | (bytes[index + 1] << 16)
          | (bytes[index + 2] << 8) | bytes[index + 3]) >>> 0;
      }
      for (i = 16; i < 64; i++) {
        var x = words[i - 15];
        var y = words[i - 2];
        var small0 = rotateRight(x, 7) ^ rotateRight(x, 18) ^ (x >>> 3);
        var small1 = rotateRight(y, 17) ^ rotateRight(y, 19) ^ (y >>> 10);
        words[i] = (words[i - 16] + small0 + words[i - 7] + small1) >>> 0;
      }

      var a = state[0];
      var b = state[1];
      var c = state[2];
      var d = state[3];
      var e = state[4];
      var f = state[5];
      var g = state[6];
      var h = state[7];
      for (i = 0; i < 64; i++) {
        var large1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
        var choose = (e & f) ^ (~e & g);
        var temp1 = (h + large1 + choose + constants[i] + words[i]) >>> 0;
        var large0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
        var majority = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (large0 + majority) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }
      state[0] = (state[0] + a) >>> 0;
      state[1] = (state[1] + b) >>> 0;
      state[2] = (state[2] + c) >>> 0;
      state[3] = (state[3] + d) >>> 0;
      state[4] = (state[4] + e) >>> 0;
      state[5] = (state[5] + f) >>> 0;
      state[6] = (state[6] + g) >>> 0;
      state[7] = (state[7] + h) >>> 0;
    }

    var digest = "";
    for (i = 0; i < state.length; i++) digest += ("00000000" + state[i].toString(16)).slice(-8);
    return digest;
  }

  function digestPassword(value) {
    var cryptoApi = window.crypto;
    if (cryptoApi && cryptoApi.subtle && typeof TextEncoder !== "undefined") {
      try {
        var bytes = new TextEncoder().encode(value);
        return cryptoApi.subtle.digest("SHA-256", bytes).then(function (buffer) {
          var result = "";
          var digest = new Uint8Array(buffer);
          for (var i = 0; i < digest.length; i++) result += ("0" + digest[i].toString(16)).slice(-2);
          return result;
        }, function () {
          return sha256Fallback(value);
        });
      } catch (error) {
        return Promise.resolve(sha256Fallback(value));
      }
    }
    return Promise.resolve(sha256Fallback(value));
  }

  document.addEventListener("DOMContentLoaded", function () {
    var gate = document.getElementById("admin-gate");
    var dashboard = document.getElementById("admin-dashboard");
    var loginForm = document.getElementById("admin-login-form");
    var passwordField = document.getElementById("admin-password");
    var loginMessage = document.getElementById("admin-login-message");
    var idleWarning = document.getElementById("admin-idle-warning");
    var idleCountdown = document.getElementById("admin-idle-countdown");
    var adminInitialized = false;
    var isUnlocked = false;
    var idleTimer = null;
    var lastActivityAt = 0;
    var idleTimeoutMs = 300000;
    var idleWarningMs = 30000;

    function stopIdleTimer() {
      if (idleTimer !== null) {
        window.clearInterval(idleTimer);
        idleTimer = null;
      }
      lastActivityAt = 0;
      idleWarning.hidden = true;
    }

    function showGate(message) {
      isUnlocked = false;
      stopIdleTimer();
      gate.hidden = false;
      dashboard.hidden = true;
      passwordField.value = "";
      if (message) {
        loginMessage.hidden = false;
        loginMessage.textContent = message;
      }
      passwordField.focus();
    }

    function lockForInactivity() {
      var storageCleared = true;
      try {
        sessionStorage.removeItem("cooley_admin_auth");
      } catch (error) {
        storageCleared = false;
      }
      showGate(storageCleared
        ? "Your session expired due to inactivity. Enter your password to continue."
        : "Your session expired due to inactivity, but browser storage could not be cleared. Close this tab to end the session.");
    }

    function updateIdleTimer() {
      if (!isUnlocked) return;
      var remainingMs = idleTimeoutMs - (Date.now() - lastActivityAt);
      if (remainingMs <= 0) {
        lockForInactivity();
        return;
      }
      if (remainingMs <= idleWarningMs) {
        idleWarning.hidden = false;
        idleCountdown.textContent = String(Math.ceil(remainingMs / 1000));
      } else {
        idleWarning.hidden = true;
      }
    }

    function resetIdleTimer() {
      if (!isUnlocked) return;
      lastActivityAt = Date.now();
      idleWarning.hidden = true;
    }

    function startIdleTimer() {
      stopIdleTimer();
      isUnlocked = true;
      lastActivityAt = Date.now();
      idleTimer = window.setInterval(updateIdleTimer, 1000);
    }

    function initializeDashboard() {
      gate.hidden = true;
      dashboard.hidden = false;
      startIdleTimer();
      if (!adminInitialized) {
        adminInitialized = true;
        initializeAdmin();
      }
    }

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      loginMessage.hidden = true;
      var verification;
      try {
        verification = digestPassword(passwordField.value);
      } catch (error) {
        showGate("Could not verify the password. Please try again.");
        return;
      }
      verification.then(function (digest) {
        if (digest !== ADMIN_PASSWORD_DIGEST) {
          showGate("Incorrect password. Please try again.");
          return;
        }
        try {
          sessionStorage.setItem("cooley_admin_auth", "1");
        } catch (error) {
          showGate("Unable to save the admin session in this browser.");
          return;
        }
        initializeDashboard();
      }).catch(function () {
        showGate("Could not verify the password. Please try again.");
      });
    });

    document.getElementById("lock-admin").addEventListener("click", function () {
      try {
        sessionStorage.removeItem("cooley_admin_auth");
      } catch (error) {
        showGate("Admin is locked for this view, but storage could not be cleared. Close this tab to end the session.");
        return;
      }
      showGate("");
      loginMessage.hidden = true;
    });

    document.getElementById("stay-logged-in").addEventListener("click", resetIdleTimer);

    ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "change"].forEach(function (eventName) {
      document.addEventListener(eventName, resetIdleTimer, true);
    });

    var authenticated = false;
    try {
      authenticated = sessionStorage.getItem("cooley_admin_auth") === "1";
    } catch (error) {
      authenticated = false;
    }
    if (authenticated) initializeDashboard();
    else showGate("");
  });

  function initializeAdmin() {
    var status = document.getElementById("admin-message");
    var productForm = document.getElementById("product-form");
    var productTable = document.getElementById("products-table");
    var userTable = document.getElementById("users-table");
    var reviewTable = document.getElementById("reviews-table");
    var orderTable = document.getElementById("orders-table");
    var brandFilter = document.getElementById("product-brand-filter");
    var brandVisibilityButton = document.getElementById("toggle-brand-visibility");
    var categoryFilter = document.getElementById("product-category-filter");
    var stockFilter = document.getElementById("product-stock-filter");
    var reviewOrderPopover = document.getElementById("review-order-popover");
    var reviewOrderPopoverTimer = null;
    var activeReviewOrderLink = null;

    function notify(message) {
      status.hidden = false;
      status.textContent = message;
    }

    function cell(row, value) {
      var td = document.createElement("td");
      td.textContent = value == null ? "" : String(value);
      row.appendChild(td);
      return td;
    }

    function actionButton(label, action) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", action);
      return button;
    }

    function findReviewOrder(review, orderId) {
      var customerEmail = String(review.userEmail || "").trim().toLowerCase();
      var orders = Cooley.getOrders();
      for (var orderIndex = 0; orderIndex < orders.length; orderIndex++) {
        var candidate = orders[orderIndex];
        var status = String(candidate.status || "").toLowerCase();
        if ((orderId && candidate.id !== orderId)
            || String(candidate.email || "").trim().toLowerCase() !== customerEmail
            || status === "cancelled" || status === "canceled"
            || !Array.isArray(candidate.items)) continue;
        for (var itemIndex = 0; itemIndex < candidate.items.length; itemIndex++) {
          var item = candidate.items[itemIndex];
          if (item && (item.id === review.productId || item.productId === review.productId)) {
            return candidate;
          }
        }
      }
      return null;
    }

    function appendOrderPopoverField(parent, label, value) {
      var field = document.createElement("p");
      var heading = document.createElement("strong");
      heading.textContent = label + ": ";
      field.appendChild(heading);
      field.appendChild(document.createTextNode(value == null || value === "" ? "Not available" : String(value)));
      parent.appendChild(field);
    }

    function renderReviewOrderPopover(order) {
      reviewOrderPopover.innerHTML = "";
      var heading = document.createElement("h3");
      heading.textContent = "Order Details";
      reviewOrderPopover.appendChild(heading);

      var orderDate = order.createdAt ? new Date(order.createdAt) : null;
      appendOrderPopoverField(reviewOrderPopover, "Order #", order.id);
      appendOrderPopoverField(reviewOrderPopover, "Order Date",
        orderDate && !isNaN(orderDate.getTime()) ? orderDate.toLocaleString() : "Date unavailable");
      appendOrderPopoverField(reviewOrderPopover, "Status", order.status);
      var customer = Cooley.userByEmail(order.email);
      appendOrderPopoverField(reviewOrderPopover, "Customer",
        order.customerName || (customer && customer.name));
      appendOrderPopoverField(reviewOrderPopover, "Email", order.email);

      var itemsHeading = document.createElement("h4");
      itemsHeading.textContent = "Purchased Items";
      reviewOrderPopover.appendChild(itemsHeading);
      var itemsList = document.createElement("ul");
      var items = Array.isArray(order.items) ? order.items : [];
      var products = Cooley.getProducts();
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var product = null;
        for (var j = 0; j < products.length; j++) {
          if (products[j].id === item.id || products[j].id === item.productId) {
            product = products[j];
            break;
          }
        }
        var sku = product && (product.sku || product.model);
        sku = sku || item.sku || item.model || item.id || item.productId || "";
        var itemLine = document.createElement("li");
        itemLine.textContent = (item.brand || (product && product.brand) || "Eyewear")
          + " / " + sku + " × " + (Number(item.qty) || 0);
        itemsList.appendChild(itemLine);
      }
      reviewOrderPopover.appendChild(itemsList);
      appendOrderPopoverField(reviewOrderPopover, "Order Total", Cooley.formatHKD(order.total));
    }

    function hideReviewOrderPopover() {
      if (reviewOrderPopoverTimer) window.clearTimeout(reviewOrderPopoverTimer);
      reviewOrderPopoverTimer = window.setTimeout(function () {
        reviewOrderPopover.hidden = true;
        if (activeReviewOrderLink) activeReviewOrderLink.setAttribute("aria-expanded", "false");
        activeReviewOrderLink = null;
      }, 180);
    }

    function showReviewOrderPopover(orderId, review, link) {
      if (reviewOrderPopoverTimer) window.clearTimeout(reviewOrderPopoverTimer);
      var order = findReviewOrder(review, orderId);
      if (!order) {
        reviewOrderPopover.hidden = true;
        return;
      }
      activeReviewOrderLink = link;
      renderReviewOrderPopover(order);
      reviewOrderPopover.hidden = false;
      link.setAttribute("aria-expanded", "true");

      var linkRect = link.getBoundingClientRect();
      var popoverRect = reviewOrderPopover.getBoundingClientRect();
      var gap = 8;
      var left = linkRect.right + gap;
      if (left + popoverRect.width > window.innerWidth - gap) {
        left = linkRect.left - popoverRect.width - gap;
      }
      left = Math.max(gap, Math.min(left, window.innerWidth - popoverRect.width - gap));
      var top = Math.max(gap, Math.min(linkRect.top,
        window.innerHeight - popoverRect.height - gap));
      reviewOrderPopover.style.left = left + "px";
      reviewOrderPopover.style.top = top + "px";
    }

    reviewOrderPopover.addEventListener("mouseenter", function () {
      if (reviewOrderPopoverTimer) window.clearTimeout(reviewOrderPopoverTimer);
    });
    reviewOrderPopover.addEventListener("mouseleave", hideReviewOrderPopover);

    function clearProductForm() {
      productForm.reset();
      document.getElementById("product-id").readOnly = false;
      document.getElementById("product-form-title").textContent = "Add a product";
    }

    function editProduct(product) {
      document.getElementById("product-id").value = product.id || "";
      document.getElementById("product-id").readOnly = true;
      document.getElementById("product-brand").value = product.brand || "";
      document.getElementById("product-model").value = product.model || "";
      document.getElementById("product-category").value = product.category || "Eyeglasses";
      document.getElementById("product-price").value = product.price == null ? "" : product.price;
      document.getElementById("product-discount").value = product.saleDiscountPercent || 0;
      document.getElementById("product-is-new").checked = product.isNewArrival === true;
      document.getElementById("product-is-sale").checked = product.isSale === true;
      document.getElementById("product-is-best").checked = product.isBestSeller === true;
      document.getElementById("product-is-featured").checked = product.isFeatured === true;
      document.getElementById("product-no-stock").checked = product.noStock === true;
      document.getElementById("product-image0").value = product.image0 || "";
      document.getElementById("product-image1").value = product.image1 || "";
      document.getElementById("product-image2").value = product.image2 || "";
      document.getElementById("product-image3").value = product.image3 || "";
      document.getElementById("product-form-title").textContent = "Edit product";
      productForm.scrollIntoView();
    }

    function productMatchesFilters(product) {
      return (!brandFilter.value || product.brand === brandFilter.value)
        && (!categoryFilter.value || product.category === categoryFilter.value)
        && (!stockFilter.value
          || (stockFilter.value === "no-stock" && product.noStock === true)
          || (stockFilter.value === "in-stock" && product.noStock !== true));
    }

    function rowCheckbox(row, flag, label, checked) {
      var wrap = document.createElement("label");
      wrap.className = "inline-flag";
      var input = document.createElement("input");
      input.type = "checkbox";
      input.checked = checked === true;
      input.dataset.flag = flag;
      input.setAttribute("aria-label", label);
      wrap.appendChild(input);
      wrap.appendChild(document.createTextNode(label));
      return { wrap: wrap, input: input };
    }

    function updateRowPrice(row, product) {
      var priceCell = row.querySelector(".product-price-cell");
      var discount = row.querySelector(".sale-discount").value;
      var sale = row.querySelector('[data-flag="isSale"]').checked;
      var discountPercent = Number(discount);
      var discountValid = isFinite(discountPercent) && discountPercent >= 0 && discountPercent <= 100;
      var current = {
        price: product.price,
        isSale: sale,
        saleDiscountPercent: discountValid ? discountPercent : 0
      };
      priceCell.innerHTML = "";
      var base = document.createElement("span");
      base.textContent = Cooley.formatHKD(product.price);
      priceCell.appendChild(base);
      if (current.isSale && discountValid && current.saleDiscountPercent > 0) {
        var discounted = document.createElement("strong");
        discounted.className = "discounted-price";
        discounted.textContent = Cooley.formatHKD(Cooley.unitPrice(current));
        priceCell.appendChild(discounted);
      }
    }

    function saveInlineRow(row, productId) {
      var products = Cooley.getProducts();
      var product = null;
      for (var i = 0; i < products.length; i++) {
        if (products[i].id === productId) {
          product = products[i];
          break;
        }
      }
      if (!product) {
        notify("Could not find the product being updated.");
        return;
      }
      product.isNewArrival = row.querySelector('[data-flag="isNewArrival"]').checked;
      product.isBestSeller = row.querySelector('[data-flag="isBestSeller"]').checked;
      product.isSale = row.querySelector('[data-flag="isSale"]').checked;
      product.isFeatured = row.querySelector('[data-flag="isFeatured"]').checked;
      // The No Stock checkbox is a manual availability control. Checking it
      // sets noStock to true; the storefront then hides this product.
      product.noStock = row.querySelector('[data-flag="noStock"]').checked;
      var discountPercent = Number(row.querySelector(".sale-discount").value);
      var discountValid = isFinite(discountPercent) && discountPercent >= 0 && discountPercent <= 100;
      if (discountValid) product.saleDiscountPercent = discountPercent;
      // Save the complete product list to browser storage. This is where the
      // admin's manual stock change becomes visible to storefront pages.
      Cooley.saveProducts(products);
      row.className = product.noStock === true ? "is-no-stock" : "";
      updateRowPrice(row, product);
      notify(discountValid ? "Product updated." : "Flags saved. Enter a sale discount from 0 to 100.");
    }

    function saveRowCategory(productId, category) {
      var products = Cooley.getProducts();
      for (var i = 0; i < products.length; i++) {
        if (products[i].id !== productId) continue;
        products[i].category = category;
        Cooley.saveProducts(products);
        notify("Product category updated.");
        return;
      }
      notify("Could not find the product being updated.");
    }

    function renderProducts() {
      var products = Cooley.getProducts();
      productTable.innerHTML = "";
      for (var i = 0; i < products.length; i++) {
        (function (product) {
          if (!productMatchesFilters(product)) return;
          var row = document.createElement("tr");
          row.dataset.productId = product.id;
          if (product.noStock === true) row.className = "is-no-stock";

          var thumbCell = document.createElement("td");
          var thumb = document.createElement("img");
          thumb.className = "product-thumb";
          thumb.alt = product.brand + " " + product.model;
          Cooley.setImg(thumb, product.image0);
          thumbCell.appendChild(thumb);
          row.appendChild(thumbCell);

          var identity = document.createElement("td");
          var idText = document.createElement("strong");
          idText.textContent = product.id;
          var brandModel = document.createElement("span");
          brandModel.className = "brand-model";
          brandModel.textContent = product.brand + " " + product.model;
          identity.appendChild(idText);
          identity.appendChild(brandModel);
          row.appendChild(identity);
          var categoryCell = document.createElement("td");
          var categorySelect = document.createElement("select");
          categorySelect.className = "category-select";
          categorySelect.setAttribute("aria-label", "Category for " + product.id);
          categorySelect.appendChild(document.getElementById("product-category-options").content.cloneNode(true));
          categorySelect.value = product.category;
          categorySelect.addEventListener("change", function () {
            saveRowCategory(product.id, categorySelect.value);
          });
          categoryCell.appendChild(categorySelect);
          row.appendChild(categoryCell);

          var flagsCell = document.createElement("td");
          var flags = document.createElement("div");
          flags.className = "inline-flags";
          var flagInputs = [
            rowCheckbox(row, "isNewArrival", "New", product.isNewArrival),
            rowCheckbox(row, "isBestSeller", "Best Seller", product.isBestSeller),
            rowCheckbox(row, "isSale", "Sale", product.isSale),
            rowCheckbox(row, "isFeatured", "Featured", product.isFeatured)
          ];
          for (var f = 0; f < flagInputs.length; f++) {
            flags.appendChild(flagInputs[f].wrap);
          }
          var discountLabel = document.createElement("label");
          discountLabel.className = "discount-control";
          discountLabel.appendChild(document.createTextNode("Sale %"));
          var discountInput = document.createElement("input");
          discountInput.type = "number";
          discountInput.min = "0";
          discountInput.max = "100";
          discountInput.step = "1";
          discountInput.value = String(Number(product.saleDiscountPercent) || 0);
          discountInput.className = "sale-discount";
          discountInput.setAttribute("aria-label", "Sale discount for " + product.id);
          discountLabel.appendChild(discountInput);
          flags.appendChild(discountLabel);
          flagsCell.appendChild(flags);
          row.appendChild(flagsCell);

          var priceCell = document.createElement("td");
          priceCell.className = "product-price-cell";
          row.appendChild(priceCell);

          var stockCell = document.createElement("td");
          var stock = rowCheckbox(row, "noStock", "No Stock", product.noStock);
          stockCell.appendChild(stock.wrap);
          row.appendChild(stockCell);

          var actions = document.createElement("td");
          actions.className = "row-actions";
          actions.appendChild(actionButton("Save", function () { saveInlineRow(row, product.id); }));
          actions.appendChild(actionButton("Edit", function () {
            editProduct(Cooley.getProduct(product.id) || product);
          }));
          actions.appendChild(actionButton("Delete", function () {
            if (!window.confirm("Delete " + product.brand + " " + product.model + "?")) return;
            Cooley.saveProducts(Cooley.getProducts().filter(function (item) { return item.id !== product.id; }));
            clearProductForm();
            renderProducts();
            notify("Product deleted.");
          }));
          row.appendChild(actions);

          var inputs = row.querySelectorAll('input[type="checkbox"]');
          for (var c = 0; c < inputs.length; c++) {
            inputs[c].addEventListener("change", function () {
              updateRowPrice(row, product);
              saveInlineRow(row, product.id);
            });
          }
          discountInput.addEventListener("input", function () { updateRowPrice(row, product); });
          discountInput.addEventListener("change", function () { saveInlineRow(row, product.id); });
          updateRowPrice(row, product);
          productTable.appendChild(row);
        })(products[i]);
      }
      if (!productTable.children.length) {
        var empty = document.createElement("tr");
        var emptyCell = cell(empty, "No products match these filters.");
        emptyCell.colSpan = 7;
        productTable.appendChild(empty);
      }
    }

    function populateBrandFilter() {
      var brands = Cooley.getBrands();
      var foundRequested = false;
      for (var i = 0; i < brands.length; i++) {
        if (brands[i].name === "Zadig & Voltaire") foundRequested = true;
      }
      if (!foundRequested) brands.push({ name: "Zadig & Voltaire", banner: "" });
      brands.sort(function (a, b) { return a.name.localeCompare(b.name); });
      for (var j = 0; j < brands.length; j++) {
        var option = document.createElement("option");
        option.value = brands[j].name;
        option.textContent = brands[j].name;
        brandFilter.appendChild(option);
      }
      brandFilter.addEventListener("change", renderProducts);
      brandFilter.addEventListener("change", updateBrandVisibilityButton);
      categoryFilter.addEventListener("change", renderProducts);
      stockFilter.addEventListener("change", renderProducts);
      brandVisibilityButton.addEventListener("click", function () {
        var brand = brandFilter.value;
        if (!brand) return;
        var hide = !Cooley.isBrandHidden(brand);
        Cooley.setBrandHidden(brand, hide);
        updateBrandVisibilityButton();
        notify(brand + (hide ? " is now hidden from the storefront." : " is now visible on the storefront."));
      });
    }

    function updateBrandVisibilityButton() {
      var brand = brandFilter.value;
      var hidden = brand && Cooley.isBrandHidden(brand);
      brandVisibilityButton.textContent = hidden ? "Show Brand" : "Hide Brand";
      brandVisibilityButton.disabled = !brand;
    }

    function renderUsers() {
      var users = Cooley.getUsers();
      userTable.innerHTML = "";
      for (var i = 0; i < users.length; i++) {
        (function (user) {
          var row = document.createElement("tr");
          cell(row, user.email);
          var name = document.createElement("input");
          name.type = "text";
          name.value = user.name || "";
          name.setAttribute("aria-label", "Name for " + user.email);
          var phone = document.createElement("input");
          phone.type = "text";
          phone.value = user.phone || "";
          phone.setAttribute("aria-label", "Phone for " + user.email);
          var address = document.createElement("input");
          address.type = "text";
          address.value = user.address || "";
          address.setAttribute("aria-label", "Address for " + user.email);
          var details = document.createElement("td");
          details.appendChild(name);
          details.appendChild(phone);
          details.appendChild(address);
          row.appendChild(details);
          var welcome10Available = user.welcome10Available === 1;
          cell(row, welcome10Available ? "1 (Available)" : "0 (Used)");
          var actions = document.createElement("td");
          var actionButtons = document.createElement("div");
          actionButtons.className = "user-action-buttons";
          var resetCoupon = actionButton("Reset WELCOME10", function () {
            if (!Cooley.setWelcome10Available(user.email, 1)) {
              notify("WELCOME10 cannot be reset for this account.");
              return;
            }
            renderUsers();
            notify("WELCOME10 is available for " + user.email + ".");
          });
          var userEmail = String(user.email || "").trim().toLowerCase();
          var isSeedDemoUser = user.isSeedUser === true
            || userEmail === "gtc@elchk.org.hk" || userEmail === "headoffice@cice.edu.hk";
          resetCoupon.disabled = welcome10Available || isSeedDemoUser;
          if (isSeedDemoUser) resetCoupon.title = "Seed demo users cannot use WELCOME10";
          resetCoupon.className = "user-action-reset";
          actionButtons.appendChild(resetCoupon);
          var saveUser = actionButton("Save", function () {
            if (!Cooley.updateUser(user.email, { name: name.value, phone: phone.value, address: address.value })) {
              notify("Could not find that account.");
              return;
            }
            notify("Account updated.");
          });
          saveUser.className = "user-action-save";
          actionButtons.appendChild(saveUser);
          var deleteUser = actionButton("Delete", function () {
            if (!window.confirm("Delete the account for " + user.email + "?")) return;
            Cooley.deleteUser(user.email);
            renderUsers();
            notify("Account deleted.");
          });
          deleteUser.className = "user-action-delete";
          actionButtons.appendChild(deleteUser);
          actions.appendChild(actionButtons);
          row.appendChild(actions);
          userTable.appendChild(row);
        })(users[i]);
      }
      if (!users.length) {
        var empty = document.createElement("tr");
        var emptyCell = cell(empty, "No registered users.");
        emptyCell.colSpan = 4;
        userTable.appendChild(empty);
      }
    }

    function renderReviews() {
      var reviews = Cooley.getReviews();
      var products = Cooley.getProducts();
      reviewTable.innerHTML = "";
      for (var i = 0; i < reviews.length; i++) {
        (function (review) {
          var productCode = review.productId;
          for (var j = 0; j < products.length; j++) {
            if (products[j].id === review.productId) {
              productCode = products[j].sku || products[j].model || review.productId;
              break;
            }
          }
          var row = document.createElement("tr");
          cell(row, productCode);
          cell(row, review.userName || "");
          var verifiedOrder = findReviewOrder(review);
          var verifiedCell = document.createElement("td");
          if (verifiedOrder) {
            var orderLink = document.createElement("a");
            orderLink.className = "review-order-link";
            orderLink.href = "order-confirmation.html?id=" + encodeURIComponent(verifiedOrder.id);
            orderLink.textContent = "Order #" + verifiedOrder.id;
            orderLink.setAttribute("aria-haspopup", "true");
            orderLink.setAttribute("aria-expanded", "false");
            orderLink.setAttribute("aria-controls", "review-order-popover");
            orderLink.setAttribute("aria-describedby", "review-order-popover");
            orderLink.addEventListener("mouseenter", function () {
              showReviewOrderPopover(verifiedOrder.id, review, orderLink);
            });
            orderLink.addEventListener("mouseleave", hideReviewOrderPopover);
            orderLink.addEventListener("focus", function () {
              showReviewOrderPopover(verifiedOrder.id, review, orderLink);
            });
            orderLink.addEventListener("blur", hideReviewOrderPopover);
            orderLink.addEventListener("keydown", function (event) {
              if (event.key === "Escape") {
                reviewOrderPopover.hidden = true;
                orderLink.setAttribute("aria-expanded", "false");
                activeReviewOrderLink = null;
              }
            });
            verifiedCell.appendChild(orderLink);
          } else {
            verifiedCell.textContent = "—";
          }
          row.appendChild(verifiedCell);
          var demoReviewRating = String(review.id || "").indexOf("DEMO-REVIEW-") === 0 ? 5 : 0;
          var rating = Number(review.rating || review.stars || demoReviewRating);
          var filledStars = Number.isFinite(rating) ? Math.max(0, Math.min(5, Math.round(rating))) : 0;
          var ratingDisplay = document.createElement("span");
          ratingDisplay.setAttribute("aria-label", filledStars + " out of 5 stars");
          ratingDisplay.textContent = " " + "★".repeat(filledStars) + "☆".repeat(5 - filledStars)
            + " (" + (Number.isFinite(rating) ? rating : 0) + "/5)";
          var commentCell = document.createElement("td");
          commentCell.appendChild(ratingDisplay);
          commentCell.appendChild(document.createElement("br"));
          commentCell.appendChild(document.createTextNode(review.comment || ""));
          row.appendChild(commentCell);
          var reviewDate = review.date ? new Date(review.date) : null;
          cell(row, reviewDate && !isNaN(reviewDate.getTime())
            ? reviewDate.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
            : "");
          var actions = document.createElement("td");
          var reviewActions = document.createElement("div");
          reviewActions.className = "review-action-buttons";
          var toggleReview = actionButton(review.hidden ? "Show" : "Hide", function () {
            Cooley.setReviewHidden(review.id, !review.hidden);
            renderReviews();
            notify(review.hidden ? "Review is now visible on the storefront." : "Review is now hidden from the storefront.");
          });
          toggleReview.className = "review-action-toggle";
          reviewActions.appendChild(toggleReview);
          var deleteReview = actionButton("Delete", function () {
            if (!window.confirm("Delete this customer comment?")) return;
            Cooley.deleteReview(review.id);
            renderReviews();
            notify("Comment deleted.");
          });
          deleteReview.className = "review-action-delete";
          reviewActions.appendChild(deleteReview);
          actions.appendChild(reviewActions);
          row.appendChild(actions);
          reviewTable.appendChild(row);
        })(reviews[i]);
      }
      if (!reviews.length) {
        var empty = document.createElement("tr");
        cell(empty, "No customer comments.");
        reviewTable.appendChild(empty);
      }
    }

    function orderDetailField(grid, label, value, wide) {
      var field = document.createElement("div");
      field.className = wide ? "order-detail-field is-wide" : "order-detail-field";
      var heading = document.createElement("strong");
      heading.textContent = label;
      var text = document.createElement("span");
      text.textContent = value == null || value === "" ? "Not available" : String(value);
      field.appendChild(heading);
      field.appendChild(text);
      grid.appendChild(field);
      return text;
    }

    function buildOrderDetails(order) {
      var detailRow = document.createElement("tr");
      detailRow.className = "order-detail-row";
      detailRow.hidden = true;
      var detailCell = document.createElement("td");
      detailCell.colSpan = 6;
      var panel = document.createElement("div");
      panel.className = "order-details";

      var heading = document.createElement("h3");
      heading.textContent = "Order Details";
      panel.appendChild(heading);

      var customer = Cooley.userByEmail(order.email);
      var date = order.createdAt ? new Date(order.createdAt) : null;
      var dateText = date && !isNaN(date.getTime()) ? date.toLocaleString() : "Date unavailable";
      var grid = document.createElement("div");
      grid.className = "order-detail-grid";
      orderDetailField(grid, "Order ID", order.id);
      orderDetailField(grid, "Order Date / Time", dateText);
      orderDetailField(grid, "Customer Name", order.customerName || (customer && customer.name));
      orderDetailField(grid, "Email", order.email);
      orderDetailField(grid, "Mobile Phone", order.phone || (customer && customer.phone));
      orderDetailField(grid, "Hong Kong Shipping Address", order.address || (customer && customer.address), true);
      var statusValue = orderDetailField(grid, "Current Status", order.status);
      statusValue.className = "order-status-value";
      panel.appendChild(grid);

      var itemsHeading = document.createElement("h4");
      itemsHeading.textContent = "Eyewear";
      panel.appendChild(itemsHeading);
      var itemsWrap = document.createElement("div");
      itemsWrap.className = "order-items-wrap";
      var itemsTable = document.createElement("table");
      itemsTable.className = "order-items";
      var thead = document.createElement("thead");
      var headerRow = document.createElement("tr");
      var headers = ["Brand", "Model", "SKU ID", "Quantity", "Unit HK$ Price", "Line Total"];
      for (var h = 0; h < headers.length; h++) {
        var th = document.createElement("th");
        th.scope = "col";
        th.textContent = headers[h];
        headerRow.appendChild(th);
      }
      thead.appendChild(headerRow);
      itemsTable.appendChild(thead);
      var tbody = document.createElement("tbody");
      var items = Array.isArray(order.items) ? order.items : [];
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var itemRow = document.createElement("tr");
        var quantity = Number(item.qty) || 0;
        var unitPrice = Number(item.unitPrice) || 0;
        var values = [
          item.brand,
          item.model,
          item.id || item.productId,
          quantity,
          Cooley.formatHKD(unitPrice),
          Cooley.formatHKD(Cooley.lineTotal(unitPrice, quantity))
        ];
        for (var j = 0; j < values.length; j++) {
          var td = document.createElement("td");
          td.textContent = values[j] == null ? "" : String(values[j]);
          itemRow.appendChild(td);
        }
        tbody.appendChild(itemRow);
      }
      itemsTable.appendChild(tbody);
      itemsWrap.appendChild(itemsTable);
      panel.appendChild(itemsWrap);

      var summary = document.createElement("div");
      summary.className = "order-detail-summary";
      var subtotal = document.createElement("p");
      subtotal.textContent = "Subtotal: " + Cooley.formatHKD(order.subtotal);
      summary.appendChild(subtotal);
      if (order.coupon === "WELCOME10" && Number(order.discount) > 0) {
        var discount = document.createElement("p");
        discount.textContent = "WELCOME10 Coupon Discount: −" + Cooley.formatHKD(order.discount);
        summary.appendChild(discount);
      }
      var total = document.createElement("p");
      total.className = "order-detail-total";
      total.textContent = "Final HK$ Total: " + Cooley.formatHKD(order.total);
      summary.appendChild(total);
      panel.appendChild(summary);

      detailCell.appendChild(panel);
      detailRow.appendChild(detailCell);
      return detailRow;
    }

    function renderOrders() {
      var orders = Cooley.getOrders();
      orderTable.innerHTML = "";
      for (var i = 0; i < orders.length; i++) {
        (function (order) {
          var row = document.createElement("tr");
          cell(row, order.id);
          cell(row, order.email);
          cell(row, order.createdAt ? order.createdAt.substring(0, 10) : "");
          cell(row, Cooley.formatHKD(order.total));
          var statusCell = document.createElement("td");
          var select = document.createElement("select");
          select.setAttribute("aria-label", "Status for order " + order.id);
          select.appendChild(document.getElementById("order-status-options").content.cloneNode(true));
          select.value = order.status;
          statusCell.appendChild(select);
          row.appendChild(statusCell);
          var actions = document.createElement("td");
          var detailRow = buildOrderDetails(order);
          var detailsButton = actionButton("Details", function () {
            detailRow.hidden = !detailRow.hidden;
            detailsButton.textContent = detailRow.hidden ? "Details" : "Hide Details";
            detailsButton.setAttribute("aria-expanded", String(!detailRow.hidden));
          });
          detailsButton.setAttribute("aria-expanded", "false");
          actions.appendChild(detailsButton);
          select.addEventListener("change", function () {
            var latest = Cooley.getOrders();
            var found = false;
            for (var n = 0; n < latest.length; n++) {
              if (latest[n].id === order.id) {
                latest[n].status = select.value;
                found = true;
              }
            }
            if (!found) {
              notify("Could not find order " + order.id + ".");
              return;
            }
            Cooley.saveOrders(latest);
            order.status = select.value;
            detailRow.querySelector(".order-status-value").textContent = select.value;
            notify("Order status updated.");
          });
          row.appendChild(actions);
          orderTable.appendChild(row);
          orderTable.appendChild(detailRow);
        })(orders[i]);
      }
      if (!orders.length) {
        var empty = document.createElement("tr");
        cell(empty, "No orders have been placed.");
        orderTable.appendChild(empty);
      }
    }

    productForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var idField = document.getElementById("product-id");
      var editing = idField.readOnly;
      var id = idField.value.replace(/^\s+|\s+$/g, "");
      var brand = document.getElementById("product-brand").value.replace(/^\s+|\s+$/g, "");
      var model = document.getElementById("product-model").value.replace(/^\s+|\s+$/g, "");
      if (!id) {
        id = (brand + "-" + model).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        idField.value = id;
      }
      if (!id || !brand || !model) {
        notify("Product ID, brand, and model are required.");
        return;
      }
      var products = Cooley.getProducts();
      var existing = -1;
      for (var i = 0; i < products.length; i++) {
        if (products[i].id === id) existing = i;
      }
      if (!editing && existing >= 0) {
        notify("That product ID already exists.");
        return;
      }
      if (editing && existing < 0) {
        notify("Could not find the product being edited.");
        return;
      }
      var product = {
        id: id,
        brand: brand,
        model: model,
        category: document.getElementById("product-category").value,
        price: Number(document.getElementById("product-price").value),
        saleDiscountPercent: Number(document.getElementById("product-discount").value) || 0,
        isNewArrival: document.getElementById("product-is-new").checked,
        isBestSeller: document.getElementById("product-is-best").checked,
        isSale: document.getElementById("product-is-sale").checked,
        isFeatured: document.getElementById("product-is-featured").checked,
        noStock: document.getElementById("product-no-stock").checked,
        image0: document.getElementById("product-image0").value.replace(/^\s+|\s+$/g, ""),
        image1: document.getElementById("product-image1").value.replace(/^\s+|\s+$/g, ""),
        image2: document.getElementById("product-image2").value.replace(/^\s+|\s+$/g, ""),
        image3: document.getElementById("product-image3").value.replace(/^\s+|\s+$/g, "")
      };
      if (!isFinite(product.price) || product.price < 0 || product.saleDiscountPercent < 0 || product.saleDiscountPercent > 100) {
        notify("Enter a non-negative price and a discount from 0 to 100.");
        return;
      }
      if (existing < 0) products.push(product);
      else products[existing] = product;
      Cooley.saveProducts(products);
      clearProductForm();
      renderProducts();
      notify("Product saved.");
    });

    document.getElementById("new-product").addEventListener("click", function () {
      clearProductForm();
      document.getElementById("product-brand").focus();
    });

    document.getElementById("export-products").addEventListener("click", function () {
      var source = "window.COOLEY_PRODUCTS = " + JSON.stringify(Cooley.getProducts(), null, 2) + ";\n"
        + "window.COOLEY_BRANDS = " + JSON.stringify(Cooley.getBrands(), null, 2) + ";\n";
      var blob = new Blob([source], { type: "application/javascript;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "products.js";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      notify("Catalog exported as products.js.");
    });

    document.getElementById("reset-demo").addEventListener("click", function () {
      if (!window.confirm("Reset demo products, cart, orders, reviews, and checkout state? Registered accounts are kept.")) return;
      Cooley.resetDemo();
      clearProductForm();
      renderAll();
      notify("Demo data reset. Catalog defaults have been restored.");
    });

    var tabs = document.querySelectorAll(".admin-tab");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener("click", function () {
        var target = this.getAttribute("data-panel");
        var panels = document.querySelectorAll(".admin-panel");
        for (var j = 0; j < panels.length; j++) panels[j].hidden = panels[j].id !== target;
        for (var k = 0; k < tabs.length; k++) {
          tabs[k].className = tabs[k] === this ? "admin-tab is-active" : "admin-tab";
        }
      });
    }

    function renderAll() {
      renderProducts();
      renderUsers();
      renderReviews();
      renderOrders();
    }

    populateBrandFilter();
    renderAll();
    window.addEventListener("storage", function (event) {
      if (!event.key || event.key === "cooley_reviews" || event.key === "cooley_orders") {
        renderReviews();
      }
      if (!event.key || event.key === "cooley_orders") renderOrders();
    });
  }
})();
