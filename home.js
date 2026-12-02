(function () {
  "use strict";

  var slides = [
    { src: "Banner/BANNER_DEFAULT.jpg", href: "product_list.html", alt: "Cooley Eyeglasses" },
    { src: "Banner/BANNER_NEWARRIVALS.jpg", href: "product_list.html?filter=new", alt: "New arrivals" },
    { src: "Banner/BANNER_SALE.jpg", href: "product_list.html?filter=sale", alt: "Sale" },
    { src: "Banner/BANNER_EYE_ALL.jpg", href: "product_list.html?category=Eyeglasses", alt: "Eyeglasses" },
    { src: "Banner/BANNER_SUN_ALL.jpg", href: "product_list.html?category=Sunglasses", alt: "Sunglasses" },
    { src: "Banner/BANNER_SPORT_ALL.jpg", href: "product_list.html?category=Sportsglasses", alt: "Sportsglasses" }
  ];

  document.addEventListener("DOMContentLoaded", function () {
    var index = 0;
    var img = document.getElementById("hero-img");
    var link = document.getElementById("hero-link");

    function show(next) {
      index = (next + slides.length) % slides.length;
      var slide = slides[index];
      Cooley.setImg(img, slide.src);
      img.alt = slide.alt;
      link.href = slide.href;
    }

    function advance() {
      img.style.opacity = "0";
      window.setTimeout(function () {
        show(index + 1);
        img.style.opacity = "1";
      }, 300);
    }

    show(0);
    setInterval(advance, 3000);

    var row = document.getElementById("brand-row");
    var brands = Cooley.getVisibleBrands();
    for (var i = 0; i < brands.length; i++) {
      var a = document.createElement("a");
      a.href = Cooley.listHref({ brand: brands[i].name });
      a.textContent = brands[i].name;
      row.appendChild(a);
    }

    var content = document.getElementById("showcase-content");
    var heading = document.getElementById("showcase-title");
    var more = document.getElementById("showcase-more");
    var mode = "new";

    function paint() {
      content.innerHTML = "";
      heading.textContent = mode === "new" ? "New Arrivals" : "Featured";
      more.href = mode === "new" ? "product_list.html?filter=new" : "product_list.html?filter=featured";
      more.textContent = mode === "new" ? "View all new arrivals" : "View all featured";

      var products = Cooley.getStorefrontProducts().filter(function (product) {
        if (product.noStock === true) return false;
        return mode === "new" ? product.isNewArrival === true : product.isFeatured === true;
      });

      if (!products.length) {
        var empty = document.createElement("p");
        empty.textContent = mode === "new"
          ? "No new arrivals are currently in stock."
          : "No featured products are currently in stock.";
        content.appendChild(empty);
        return;
      }

      var categories = ["Eyeglasses", "Sunglasses", "Sportsglasses"];
      for (var c = 0; c < categories.length; c++) {
        var categoryProducts = products.filter(function (product) {
          return product.category === categories[c];
        });
        if (!categoryProducts.length) continue;

        var group = document.createElement("section");
        group.className = "showcase-category";
        var subheading = document.createElement("h3");
        subheading.textContent = categories[c];
        var categoryGrid = document.createElement("div");
        categoryGrid.className = "product-grid";
        for (var p = 0; p < categoryProducts.length; p++) {
          Cooley.appendCard(categoryGrid, categoryProducts[p]);
        }
        group.appendChild(subheading);
        group.appendChild(categoryGrid);
        content.appendChild(group);
      }
    }

    var tabs = document.querySelectorAll(".tab");
    for (var t = 0; t < tabs.length; t++) {
      tabs[t].addEventListener("click", function () {
        mode = this.getAttribute("data-tab");
        for (var k = 0; k < tabs.length; k++) {
          if (tabs[k] === this) tabs[k].className = "tab is-active";
          else tabs[k].className = "tab";
        }
        paint();
      });
    }
    paint();
  });
})();
