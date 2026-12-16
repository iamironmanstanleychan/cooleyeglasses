(function () {
  "use strict";

  function bannerFor(params, brands) {
    if (params.q) return { src: "Banner/BANNER_SEARCH.jpg", alt: "Search" };
    if (params.brand) {
      for (var i = 0; i < brands.length; i++) {
        if (brands[i].name === params.brand && brands[i].banner) {
          return { src: brands[i].banner, alt: params.brand };
        }
      }
      return { src: "Banner/BANNER_DEFAULT.jpg", alt: params.brand || "Cooley" };
    }
    if (params.category === "Eyeglasses") return { src: "Banner/BANNER_EYE_ALL.jpg", alt: "Eyeglasses" };
    if (params.category === "Sunglasses") return { src: "Banner/BANNER_SUN_ALL.jpg", alt: "Sunglasses" };
    if (params.category === "Sportsglasses") return { src: "Banner/BANNER_SPORT_ALL.jpg", alt: "Sportsglasses" };
    if (params.filter === "new") return { src: "Banner/BANNER_NEWARRIVALS.jpg", alt: "New arrivals" };
    if (params.filter === "sale") return { src: "Banner/BANNER_SALE.jpg", alt: "Sale" };
    if (params.filter === "featured") return { src: "Banner/BANNER_DEFAULT.jpg", alt: "Featured" };
    return { src: "Banner/BANNER_VIEWALL.jpg", alt: "View all" };
  }

  function normalizeSearch(value) {
    return String(value || "").toLowerCase()
      .replace(/\s*-\s*/g, "")
      .replace(/&/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^\s+|\s+$/g, "");
  }

  function searchableText(product) {
    var fields = [product.brand, product.model, product.category, product.id];
    if (product.isSale === true) fields.push("sale");
    if (product.isNewArrival === true) fields.push("new");
    if (product.isFeatured === true) fields.push("featured");
    if (product.isBestSeller === true) fields.push("best");
    return normalizeSearch(fields.join(" "));
  }

  function matchesSearch(product, tokens) {
    var text = searchableText(product);
    for (var i = 0; i < tokens.length; i++) {
      if (text.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function listHref(options) {
    var href = Cooley.listHref(options);
    if (options.sort) {
      href += (href.indexOf("?") === -1 ? "?" : "&") + "sort=" + encodeURIComponent(options.sort);
    }
    return href;
  }

  document.addEventListener("DOMContentLoaded", function () {

    // The URL supplies the active brand/category/flag filters; this script builds the controls and results with DOM APIs.

    sessionStorage.setItem("cooley_last_list_url", location.href);

    var params = Cooley.query();
    var sortParam = new URLSearchParams(location.search).get("sort") || "";
    params.sort = sortParam === "price-asc" || sortParam === "price-desc" ? sortParam : "";
    sessionStorage.setItem("cooley_list_sort", params.sort);
    var normalizedQuery = normalizeSearch(params.q);
    var searchTokens = normalizedQuery ? normalizedQuery.split(" ") : [];
    var brands = Cooley.getVisibleBrands();
    var foundZadig = false;
    for (var b = 0; b < brands.length; b++) {
      if (brands[b].name === "Zadig & Voltaire") foundZadig = true;
    }
    if (!foundZadig) brands.push({ name: "Zadig & Voltaire", banner: "" });
    var banner = bannerFor(params, brands);
    var bannerImg = document.getElementById("collection-banner");
    bannerImg.alt = banner.alt;
    bannerImg.onerror = function () {
      if (bannerImg.getAttribute("data-fallback")) return;
      bannerImg.setAttribute("data-fallback", "1");
      Cooley.setImg(bannerImg, "Banner/BANNER_DEFAULT.jpg");
    };
    Cooley.setImg(bannerImg, banner.src);

    var select = document.getElementById("brand");
    var sortSelect = document.getElementById("sort");
    var all = document.createElement("option");
    all.value = "";
    all.textContent = "All Brands";
    select.appendChild(all);
    for (var i = 0; i < brands.length; i++) {
      var option = document.createElement("option");
      option.value = brands[i].name;
      option.textContent = brands[i].name;
      if (brands[i].name === params.brand) option.selected = true;
      select.appendChild(option);
    }
    sortSelect.value = params.sort;
    select.addEventListener("change", function () {
      location.href = listHref({
        brand: select.value,
        category: params.category,
        filter: params.filter,
        q: params.q,
        sort: params.sort
      });
    });
    sortSelect.addEventListener("change", function () {
      params.sort = sortSelect.value;
      sessionStorage.setItem("cooley_list_sort", params.sort);
      location.href = listHref({
        brand: params.brand,
        category: params.category,
        filter: params.filter,
        q: params.q,
        sort: params.sort
      });
    });

    // Category chips match product.category; merchandising chips match boolean product flags.

    var chips = [
      ["New Arrivals", { category: "", filter: "new" }],
      ["Featured", { category: "", filter: "featured" }],
      ["Best Sellers", { category: "", filter: "best" }],
      ["Sale", { category: "", filter: "sale" }],
      ["Eyeglasses", { category: "Eyeglasses", filter: "" }],
      ["Sunglasses", { category: "Sunglasses", filter: "" }],
      ["Sport-glasses", { category: "Sportsglasses", filter: "" }],
      ["All", { category: "", filter: "" }]
    ];
    var filterRow = document.getElementById("filters");
    filterRow.hidden = params.brand === "";
    var brandProducts = params.brand
      ? Cooley.getStorefrontProducts().filter(function (product) {
          return product.brand === params.brand;
        })
      : null;

    function chipHasMatches(chip) {
      if (!brandProducts) return true;
      var category = chip.category;
      var filter = chip.filter;

      // When both are set, a product must match both its category and its flag.

      return brandProducts.some(function (product) {
        if (category && product.category !== category) return false;
        if (filter === "new" && !product.isNewArrival) return false;
        if (filter === "featured" && product.isFeatured !== true) return false;
        if (filter === "best" && !product.isBestSeller) return false;
        if (filter === "sale" && !product.isSale) return false;
        return true;
      });
    }

    for (var c = 0; c < chips.length; c++) {
      if (c === 4 || c === 7) {
        var divider = document.createElement("span");
        divider.className = "filter-divider";
        divider.setAttribute("aria-hidden", "true");
        filterRow.appendChild(divider);
      }
      var link = document.createElement("a");
      var chip = { category: chips[c][1].category, filter: chips[c][1].filter };
      var next = {
        brand: params.brand,
        category: chip.category,
        filter: chip.filter,
        q: chip.category === "" && chip.filter === "" ? "" : params.q,
        sort: params.sort
      };
      link.href = listHref(next);
      link.textContent = chips[c][0];
      var active = params.category === chip.category && params.filter === chip.filter;
      if (active) link.className = "is-active";
      if (active) {
        var filterBadgeClasses = {
          new: "product-flag-new",
          featured: "product-flag-featured",
          best: "product-flag-best",
          sale: "product-flag-sale"
        };
        if (filterBadgeClasses[chip.filter]) {
          link.className += " product-flag " + filterBadgeClasses[chip.filter];
        }
      }
      if (!chipHasMatches(chip)) {
        link.className += " is-disabled";
        link.setAttribute("aria-disabled", "true");
        link.tabIndex = -1;
        link.addEventListener("click", function (event) {
          event.preventDefault();
        });
      }
      filterRow.appendChild(link);
    }

    var title = document.getElementById("list-title");
    if (params.q) title.textContent = "Search";
    else if (params.brand) title.textContent = params.brand;
    else if (params.category) title.textContent = params.category;
    else if (params.filter === "new") title.textContent = "New Arrivals";
    else if (params.filter === "best") title.textContent = "Best Sellers";
    else if (params.filter === "sale") title.textContent = "Sale";
    else if (params.filter === "featured") title.textContent = "Featured";
    else title.textContent = "All Eyewear";

    var products = Cooley.getStorefrontProducts().filter(function (product) {
      if (params.brand && product.brand !== params.brand) return false;
      if (params.category && product.category !== params.category) return false;
      if (params.filter === "new" && !product.isNewArrival) return false;
      if (params.filter === "best" && !product.isBestSeller) return false;
      if (params.filter === "sale" && !product.isSale) return false;
      if (params.filter === "featured" && product.isFeatured !== true) return false;
      if (searchTokens.length && !matchesSearch(product, searchTokens)) return false;
      return true;
    });

    if (params.sort) {
      var sortableProducts = [];
      for (var p = 0; p < products.length; p++) {
        sortableProducts.push({
          product: products[p],
          index: p,
          price: Cooley.unitPrice(products[p])
        });
      }
      var direction = params.sort === "price-asc" ? 1 : -1;
      sortableProducts.sort(function (a, b) {
        return direction * (a.price - b.price) || a.index - b.index;
      });
      products = sortableProducts.map(function (item) { return item.product; });
    } else if (searchTokens.length) {
      var rankedProducts = [];
      for (var p = 0; p < products.length; p++) {
        var product = products[p];
        var model = normalizeSearch(product.model);
        var brand = normalizeSearch(product.brand);
        var relevance = model === normalizedQuery ? 0 : (brand.indexOf(normalizedQuery) === 0 ? 1 : 2);
        rankedProducts.push({ product: product, relevance: relevance, index: p });
      }
      rankedProducts.sort(function (a, b) {
        return a.relevance - b.relevance || a.index - b.index;
      });
      products = rankedProducts.map(function (item) { return item.product; });
    }

    var selection = [];
    if (params.brand) selection.push(params.brand);
    if (params.category) {
      selection.push(params.category === "Sportsglasses" ? "Sport-glasses" : params.category);
    } else if (params.filter) {
      var filterLabels = {
        new: "New Arrivals",
        featured: "Featured",
        best: "Best Sellers",
        sale: "Sale"
      };
      selection.push(filterLabels[params.filter] || params.filter);
    }
    if (params.q) selection.push("Search: " + params.q);
    if (!selection.length) selection.push("All Eyewear");
    document.getElementById("result-count").textContent = selection.join(" / ") + " — "
      + products.length + (products.length === 1 ? " Frame" : " Frames");
    var grid = document.getElementById("grid");
    if (!products.length) {
      var empty = document.createElement("p");
      empty.textContent = "No frames match this selection.";
      grid.appendChild(empty);
      return;
    }
    for (var n = 0; n < products.length; n++) Cooley.appendCard(grid, products[n]);
  });
})();
