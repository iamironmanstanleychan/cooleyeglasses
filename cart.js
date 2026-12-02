(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("cart-root");
    var summary = document.getElementById("summary");
    var message = document.getElementById("cart-message");
    var codeInput = document.getElementById("coupon-code");

    function moneyRows(lines) {
      var user = Cooley.currentUser();
      var on = Cooley.couponOn(user);
      var totals = Cooley.totals(lines, on);
      summary.innerHTML = "";
      function row(label, value, cls) {
        var line = document.createElement("div");
        line.className = "summary-row" + (cls ? " " + cls : "");
        var a = document.createElement("span");
        a.textContent = label;
        var b = document.createElement("span");
        b.textContent = value;
        line.appendChild(a);
        line.appendChild(b);
        summary.appendChild(line);
      }
      row("Subtotal", Cooley.formatHKD(totals.subtotal));
      row(on ? "WELCOME10 (−10%)" : "Coupon", on ? "−" + Cooley.formatHKD(totals.discount) : "HK$0");
      row("Total", Cooley.formatHKD(totals.total), "total");
      codeInput.value = on ? "WELCOME10" : (codeInput.value || "");
    }

    function draw() {
      var lines = Cooley.cartLines();
      root.innerHTML = "";
      if (!lines.length) {
        var empty = document.createElement("p");
        empty.textContent = "Your cart is empty.";
        root.appendChild(empty);
        summary.innerHTML = "";
        return;
      }
      for (var i = 0; i < lines.length; i++) {
        (function (line) {
          var row = document.createElement("article");
          row.className = "cart-line";
          var img = document.createElement("img");
          img.width = 160;
          img.height = 80;
          img.alt = "";
          Cooley.setImg(img, line.product.image0 || line.product.image1);
          var mid = document.createElement("div");
          var brand = document.createElement("p");
          brand.className = "card-brand";
          brand.textContent = line.product.brand;
          var model = document.createElement("p");
          model.className = "card-model";
          var modelLink = document.createElement("a");
          modelLink.href = "product.html?id=" + encodeURIComponent(line.product.id);
          modelLink.textContent = line.product.model;
          model.appendChild(modelLink);
          mid.appendChild(brand);
          mid.appendChild(model);
          mid.appendChild(Cooley.priceBlock(line.product));
          var qty = document.createElement("div");
          qty.className = "qty";
          var minus = document.createElement("button");
          minus.type = "button";
          minus.className = "icon-btn";
          minus.setAttribute("aria-label", "Remove one");
          minus.innerHTML = Cooley.icons.minus;
          var num = document.createElement("span");
          num.textContent = String(line.qty);
          var plus = document.createElement("button");
          plus.type = "button";
          plus.className = "icon-btn";
          plus.setAttribute("aria-label", "Add one");
          plus.innerHTML = Cooley.icons.plus;
          var remove = document.createElement("button");
          remove.type = "button";
          remove.className = "icon-btn";
          remove.setAttribute("aria-label", "Remove from cart");
          remove.innerHTML = Cooley.icons.remove;
          minus.addEventListener("click", function () {
            Cooley.setQty(line.product.id, line.qty - 1);
            Cooley.renderChrome();
            draw();
          });
          plus.addEventListener("click", function () {
            Cooley.setQty(line.product.id, line.qty + 1);
            Cooley.renderChrome();
            draw();
          });
          remove.addEventListener("click", function () {
            Cooley.setQty(line.product.id, 0);
            Cooley.renderChrome();
            draw();
          });
          qty.appendChild(minus);
          qty.appendChild(num);
          qty.appendChild(plus);
          qty.appendChild(remove);
          mid.appendChild(qty);
          var end = document.createElement("p");
          end.className = "price";
          var strong = document.createElement("strong");
          strong.textContent = Cooley.formatHKD(Cooley.lineTotal(line.unitPrice, line.qty));
          end.appendChild(strong);
          row.appendChild(img);
          row.appendChild(mid);
          row.appendChild(end);
          root.appendChild(row);
        })(lines[i]);
      }
      moneyRows(lines);
    }

    document.getElementById("apply-coupon").addEventListener("click", function () {
      var result = Cooley.applyCoupon(codeInput.value);
      message.hidden = false;
      message.textContent = result.ok ? "WELCOME10 applied. The total is rounded to the nearest HK$10." : result.message;
      draw();
    });
    document.getElementById("remove-coupon").addEventListener("click", function () {
      Cooley.clearCoupon();
      codeInput.value = "";
      message.hidden = false;
      message.textContent = "Coupon removed.";
      draw();
    });

    var user = Cooley.currentUser();
    if (user) Cooley.armCoupon(user);
    draw();
  });
})();
