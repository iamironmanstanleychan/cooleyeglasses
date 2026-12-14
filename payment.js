(function () {
  "use strict";

  function drawQR(canvas) {
    var n = 29;
    var size = 210;
    var cell = size / n;
    var ctx = canvas.getContext("2d");
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#111111";
    function finder(x, y) {
      ctx.fillStyle = "#111111";
      ctx.fillRect(x * cell, y * cell, 7 * cell, 7 * cell);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect((x + 1) * cell, (y + 1) * cell, 5 * cell, 5 * cell);
      ctx.fillStyle = "#111111";
      ctx.fillRect((x + 2) * cell, (y + 2) * cell, 3 * cell, 3 * cell);
    }
    function inFinder(x, y) {
      return (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
    }
    finder(0, 0);
    finder(n - 7, 0);
    finder(0, n - 7);
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        if (inFinder(x, y)) continue;
        var on = ((x * 17 + y * 13 + (x * y) % 5) % 7) < 3;
        if ((x + y) % 11 === 0) on = true;
        if (on) {
          ctx.fillStyle = "#111111";
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var pending = Cooley.getPending();
    var intro = document.getElementById("pay-intro");
    var box = document.getElementById("pay-box");
    if (!pending || !pending.items || !pending.items.length) {
      intro.textContent = "There is no payment waiting. Return to the cart to check out again.";
      box.hidden = true;
      return;
    }
    intro.textContent = "Order for " + pending.email + ". Amount due " + Cooley.formatHKD(pending.total) + ".";
    var human = document.getElementById("human");
    var panel = document.getElementById("pay-panel");
    var tick = document.getElementById("tick");
    var timer = null;
    var finishTimer = null;
    var finished = false;

    function finish() {
      // This function runs after the payment simulation has finished. It turns
      // the temporary pending order into a permanent browser-local order.
      if (finished) return;
      finished = true;
      var again = Cooley.getPending();
      if (!again) {
        location.replace("order-confirmation.html");
        return;
      }
      var orders = Cooley.getOrders();
      var customer = Cooley.userByEmail(again.email);
      // Build the final order object. The item quantities are recorded for the
      // receipt, but no product quantity is decremented here.
      var order = {
        id: "CE" + Date.now(),
        email: again.email,
        customerName: customer ? customer.name : "",
        phone: customer ? customer.phone : "",
        address: customer ? customer.address : "",
        items: again.items,
        subtotal: again.subtotal,
        discount: again.discount,
        total: again.total,
        coupon: again.coupon || "",
        status: "Paid",
        createdAt: new Date().toISOString()
      };
      orders.unshift(order);
      // saveOrders writes the order list to localStorage through store.js.
      // It also updates first-order coupon information for the registered user.
      Cooley.saveOrders(orders);
      // Remove temporary checkout data after the order is successfully saved.
      Cooley.clearPending();
      Cooley.clearCart();
      location.replace("order-confirmation.html?id=" + encodeURIComponent(order.id));
    }

    function stop() {
      if (timer) clearInterval(timer);
      if (finishTimer) clearTimeout(finishTimer);
      timer = null;
      finishTimer = null;
    }

    human.addEventListener("change", function () {
      stop();
      if (!human.checked) {
        panel.hidden = true;
        finished = false;
        return;
      }
      panel.hidden = false;
      drawQR(document.getElementById("qr"));
      var left = 5;
      tick.textContent = "5";
      timer = setInterval(function () {
        left -= 1;
        tick.textContent = String(left);
        if (left <= 0) {
          clearInterval(timer);
          timer = null;
          finishTimer = setTimeout(finish, 400);
        }
      }, 1000);
    });
  });
})();
