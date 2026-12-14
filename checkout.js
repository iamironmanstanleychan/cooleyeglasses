(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var lines = Cooley.cartLines();
    var box = document.getElementById("checkout-summary");
    var error = document.getElementById("checkout-error");
    var modal = document.getElementById("signup-modal");
    var emailInput = document.getElementById("checkout-email");
    var session = Cooley.currentUser();
    if (session) emailInput.value = session.email;

    function renderSummary(user) {
      box.innerHTML = "";
      if (!lines.length) {
        box.textContent = "Your cart is empty.";
        return;
      }
      for (var i = 0; i < lines.length; i++) {
        var p = document.createElement("p");
        p.textContent = lines[i].product.brand + " " + lines[i].product.model + " × " + lines[i].qty + " · " + Cooley.formatHKD(Cooley.lineTotal(lines[i].unitPrice, lines[i].qty));
        box.appendChild(p);
      }
      var on = user ? Cooley.couponOn(user) : false;
      var totals = Cooley.totals(lines, on);
      var sub = document.createElement("p");
      sub.textContent = "Subtotal " + Cooley.formatHKD(totals.subtotal);
      var coup = document.createElement("p");
      coup.textContent = on ? "WELCOME10 −" + Cooley.formatHKD(totals.discount) : "Coupon HK$0";
      var total = document.createElement("p");
      total.textContent = "Total " + Cooley.formatHKD(totals.total);
      box.appendChild(sub);
      box.appendChild(coup);
      box.appendChild(total);
    }

    renderSummary(session);

    function place(user) {
      // Checkout has two stages. This stage creates a temporary "pending"
      // order and moves to payment.html. The order is not saved permanently yet.
      var signedInUser = Cooley.currentUser();
      var couponUser = signedInUser && signedInUser.email === user.email ? signedInUser : null;
      Cooley.armCoupon(couponUser);
      var on = Cooley.couponOn(couponUser);
      var totals = Cooley.totals(lines, on);
      var items = [];
      for (var i = 0; i < lines.length; i++) {
        // Copy only the information needed by the order. The original product
        // object is not stored, because product details may change later.
        items.push({
          id: lines[i].product.id,
          brand: lines[i].product.brand,
          model: lines[i].product.model,
          qty: lines[i].qty,
          unitPrice: lines[i].unitPrice,
          image0: lines[i].product.image0 || ""
        });
      }
      Cooley.setPending({
        email: user.email,
        items: items,
        subtotal: totals.subtotal,
        discount: totals.discount,
        total: totals.total,
        coupon: on ? "WELCOME10" : "",
        createdAt: new Date().toISOString()
      });
      // The pending order is kept in browser storage so payment.html can read
      // it after this page navigation.
      location.href = "payment.html";
    }

    document.getElementById("checkout-form").addEventListener("submit", function (event) {
      event.preventDefault();
      error.hidden = true;
      if (!lines.length) {
        error.hidden = false;
        error.textContent = "Your cart is empty.";
        return;
      }
      var email = emailInput.value.replace(/^\s+|\s+$/g, "").toLowerCase();
      var user = Cooley.userByEmail(email);
      if (!user) {
        document.getElementById("modal-email").value = email;
        modal.hidden = false;
        return;
      }
      renderSummary(user);
      place(user);
    });

    document.getElementById("modal-cancel").addEventListener("click", function () {
      modal.hidden = true;
    });

    document.getElementById("modal-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var modalError = document.getElementById("modal-error");
      modalError.hidden = true;
      var result = Cooley.register({
        email: document.getElementById("modal-email").value,
        phone: document.getElementById("modal-phone").value,
        address: document.getElementById("modal-address").value,
        password: document.getElementById("modal-password").value,
        name: document.getElementById("modal-name").value
      });
      if (!result.ok) {
        modalError.hidden = false;
        modalError.textContent = result.message;
        return;
      }
      modal.hidden = true;
      place(result.user);
    });
  });
})();
