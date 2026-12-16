(function () {
  "use strict";

  function trustIcon(kind) {
    if (kind === "warranty") {
      return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M12 8v4l2.5 1.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    }
    if (kind === "satisfaction") {
      return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4l2.1 4.4 4.9.7-3.5 3.4.8 4.8L12 15.8 7.7 17.3l.8-4.8L5 9.1l4.9-.7L12 4z" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 7h11v8H3z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M14 10h4l3 3v2h-7" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="17.5" r="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="17" cy="17.5" r="1.4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
  }

  document.addEventListener("DOMContentLoaded", function () {

    // This page uses the shared catalog/store API, then creates the product detail UI with native DOM methods.

    var product = Cooley.getProduct(Cooley.query().id);
    var root = document.getElementById("pdp");
    if (!product) {
      root.appendChild(document.createElement("p")).textContent = "This frame is no longer in the catalog.";
      return;
    }
    var backLink = document.getElementById("back-to-selection");
    backLink.href = "product_list.html?brand=" + encodeURIComponent(product.brand);
    var lastListUrl = sessionStorage.getItem("cooley_last_list_url");
    if (lastListUrl) {
      try {
        var parsedListUrl = new URL(lastListUrl, location.href);
        var productListPath = new URL("product_list.html", location.href).pathname;
        if (parsedListUrl.origin === location.origin
            && parsedListUrl.pathname === productListPath) {
          backLink.href = parsedListUrl.href;
        }
      } catch (error) {
        // An invalid stored URL leaves the product's brand selection as the fallback.
      }
    }
    backLink.hidden = false;

    document.title = product.brand + " " + product.model + " — Cooley Eyeglasses";
    var description = "Shop " + product.brand + " " + product.model + " " + product.category.toLowerCase()
      + " at Cooley Eyeglasses in Hong Kong, with free shipping and 100% satisfaction.";
    var descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta) descriptionMeta.setAttribute("content", description);

    // Build the gallery from the product's image fields; thumbnail buttons update the main image.

    var gallery = document.createElement("div");
    var viewer = document.createElement("div");
    viewer.className = "viewer";
    var main = document.createElement("img");
    main.id = "main-view";
    main.width = 840;
    main.height = 420;
    main.alt = product.brand + " " + product.model + " front view";
    viewer.appendChild(main);
    var thumbs = document.createElement("div");
    thumbs.className = "thumbs";
    var shots = [
      { key: "image1", label: "Front 0°" },
      { key: "image2", label: "45°" },
      { key: "image3", label: "90°" }
    ];
    var buttons = [];
    var availableShots = [];
    var activeShot = 0;
    var rotationTimer = null;
    function selectShot(shot, button) {
      Cooley.setImg(main, product[shot.key]);
      main.alt = product.brand + " " + product.model + " " + shot.label;
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].className = buttons[i] === button ? "thumb is-active" : "thumb";
        if (buttons[i] === button) activeShot = i;
      }
    }
    function stopRotation() {
      if (rotationTimer) window.clearInterval(rotationTimer);
      rotationTimer = null;
    }
    function startRotation() {
      var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion || buttons.length < 2 || rotationTimer) return;
      rotationTimer = window.setInterval(function () {
        activeShot = (activeShot + 1) % buttons.length;
        selectShot(availableShots[activeShot], buttons[activeShot]);
      }, 3000);
    }
    for (var s = 0; s < shots.length; s++) {
      if (!product[shots[s].key]) continue;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "thumb";
      button.setAttribute("aria-label", shots[s].label);
      var thumb = document.createElement("img");
      thumb.width = 140;
      thumb.height = 70;
      thumb.alt = "";
      Cooley.setImg(thumb, product[shots[s].key]);
      var caption = document.createElement("span");
      caption.className = "thumb-label";
      caption.textContent = shots[s].label;
      button.appendChild(thumb);
      button.appendChild(caption);
      (function (shot, btn) {
        btn.addEventListener("click", function () { selectShot(shot, btn); });
      })(shots[s], button);
      availableShots.push(shots[s]);
      buttons.push(button);
      thumbs.appendChild(button);
    }
    gallery.appendChild(viewer);
    gallery.appendChild(thumbs);
    if (buttons.length) {
      selectShot(availableShots[0], buttons[0]);
      gallery.addEventListener("mouseenter", stopRotation);
      gallery.addEventListener("mouseleave", startRotation);
      startRotation();
    }

    var info = document.createElement("div");
    var eye = document.createElement("p");
    eye.className = "eyebrow";
    var brandLink = document.createElement("a");
    brandLink.href = Cooley.listHref({ brand: product.brand });
    brandLink.textContent = product.brand;
    eye.appendChild(brandLink);
    eye.appendChild(document.createTextNode(" · " + product.category));
    var title = document.createElement("h1");
    title.textContent = product.model;
    var badges = Cooley.productFlagBadges(product);
    if (badges.childElementCount) {
      title.appendChild(document.createTextNode(" "));
      title.appendChild(badges);
    }
    info.appendChild(eye);
    info.appendChild(title);
    var price = Cooley.priceBlock(product);
    price.className = "price pdp-price";
    info.appendChild(price);
    var copy = document.createElement("p");
    copy.textContent = product.brand + " " + product.model + " in " + product.category.toLowerCase() + ". Shown at 0°, 45°, and 90°. The price is Hong Kong dollars, rounded to the nearest 10.";
    info.appendChild(copy);
    var trust = document.createElement("div");
    trust.className = "trust";
    trust.innerHTML = "<div>" + trustIcon("warranty") + "<span>1-Year Warranty</span></div><div>" + trustIcon("satisfaction") + "<span>100% Satisfaction</span></div><div>" + trustIcon("delivery") + "<span>Free HK Delivery</span></div>";
    info.appendChild(trust);
    var add = document.createElement("button");
    add.type = "button";
    add.textContent = "Add to Cart";
    var added = document.createElement("p");
    added.className = "added";
    add.addEventListener("click", function () {
      Cooley.addToCart(product.id, 1);
      Cooley.renderChrome();
      added.textContent = "Added to cart. " + Cooley.formatHKD(Cooley.unitPrice(product)) + ".";
    });
    info.appendChild(add);
    info.appendChild(added);

    root.appendChild(gallery);
    root.appendChild(info);
  });
})();
