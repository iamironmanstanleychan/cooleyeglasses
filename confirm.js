(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var params = Cooley.query();
    var orders = Cooley.getOrders();
    var order = null;
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].id === params.id) order = orders[i];
    }
    if (!order && orders.length) order = orders[0];
    var root = document.getElementById("thanks");
    if (!order) {
      root.textContent = "No confirmed order was found in this browser.";
      return;
    }
    var title = document.createElement("p");
    title.textContent = "Order " + order.id + " is " + order.status + ".";
    var who = document.createElement("p");
    who.textContent = "A receipt for " + order.email + " is stored on this browser.";
    var total = document.createElement("p");
    total.textContent = "Total " + Cooley.formatHKD(order.total) + (order.coupon ? " after " + order.coupon + "." : ".");
    root.appendChild(title);
    root.appendChild(who);
    root.appendChild(total);
    var list = document.createElement("div");
    for (var n = 0; n < order.items.length; n++) {
      var line = document.createElement("p");
      line.textContent = order.items[n].brand + " " + order.items[n].model + " × " + order.items[n].qty;
      list.appendChild(line);
    }
    root.appendChild(list);
  });
})();
