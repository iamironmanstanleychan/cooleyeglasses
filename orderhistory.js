(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("order-history");
    var user = Cooley.currentUser();
    if (!user) {
      var signIn = document.createElement("p");
      signIn.appendChild(document.createTextNode("Please sign in to view your order history. "));
      var link = document.createElement("a");
      link.href = "account.html";
      link.textContent = "Go to your account";
      signIn.appendChild(link);
      root.appendChild(signIn);
      return;
    }

    var orders = Cooley.getOrders().filter(function (order) {
      return order.email === user.email;
    });
    if (!orders.length) {
      root.textContent = "You have not placed any orders yet.";
      return;
    }

    for (var i = 0; i < orders.length; i++) {
      var order = orders[i];
      var article = document.createElement("article");
      article.className = "panel";
      var heading = document.createElement("h2");
      heading.textContent = "Order " + order.id;
      article.appendChild(heading);

      var date = document.createElement("p");
      var createdAt = order.createdAt ? new Date(order.createdAt) : null;
      date.textContent = "Placed: " + (createdAt && !isNaN(createdAt.getTime()) ? createdAt.toLocaleString() : "Date unavailable");
      article.appendChild(date);

      var status = document.createElement("p");
      status.textContent = "Status: " + (order.status || "Paid");
      article.appendChild(status);

      var items = document.createElement("div");
      for (var j = 0; j < order.items.length; j++) {
        var item = order.items[j];
        var line = document.createElement("p");
        var unit = Number(item.unitPrice) || 0;
        var qty = Number(item.qty) || 0;
        line.textContent = item.brand + " " + item.model + " × " + qty + " · "
          + Cooley.formatHKD(Cooley.lineTotal(unit, qty));
        items.appendChild(line);
      }
      article.appendChild(items);

      var summary = document.createElement("div");
      summary.className = "summary";
      var subtotal = document.createElement("p");
      subtotal.textContent = "Subtotal: " + Cooley.formatHKD(order.subtotal);
      summary.appendChild(subtotal);
      if (Number(order.discount) > 0) {
        var discount = document.createElement("p");
        discount.textContent = (order.coupon || "Discount") + ": −" + Cooley.formatHKD(order.discount);
        summary.appendChild(discount);
      }
      var total = document.createElement("p");
      total.className = "price";
      var strong = document.createElement("strong");
      strong.textContent = "Total: " + Cooley.formatHKD(order.total);
      total.appendChild(strong);
      summary.appendChild(total);
      article.appendChild(summary);
      root.appendChild(article);
    }
  });
})();
