(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var guest = document.getElementById("guest-view");
    var member = document.getElementById("member-view");
    var signInError = document.getElementById("signin-error");
    var signUpError = document.getElementById("signup-error");

    function showReviewReturnLink() {
      var link = document.getElementById("return-to-review");
      var savedUrl = sessionStorage.getItem("cooley_return_product_url");
      if (!savedUrl) return;

      try {
        var returnUrl = new URL(savedUrl, location.href);
        var productPath = new URL("product.html", location.href).pathname;
        if (returnUrl.origin !== location.origin
            || returnUrl.pathname !== productPath
            || !returnUrl.searchParams.get("id")) {
          return;
        }
        link.href = returnUrl.href;
        link.hidden = false;
        link.addEventListener("click", function () {
          sessionStorage.removeItem("cooley_return_product_url");
        }, { once: true });
      } catch (error) {
        return;
      }
    }

    function showMember() {
      var user = Cooley.currentUser();
      guest.hidden = true;
      member.hidden = false;
      document.getElementById("member-email").textContent = user.email;
      document.getElementById("member-phone").textContent = user.phone;
      document.getElementById("member-address").textContent = user.address;
      document.getElementById("member-code").textContent = user.welcomeCoupon ? "WELCOME10" : "Used";
      showReviewReturnLink();
      var orders = Cooley.getOrders().filter(function (order) { return order.email === user.email; });
      var box = document.getElementById("my-orders");
      box.innerHTML = "";
      if (!orders.length) {
        box.textContent = "No orders yet.";
        return;
      }
      for (var i = 0; i < orders.length; i++) {
        var p = document.createElement("p");
        p.textContent = orders[i].id + " · " + orders[i].status + " · " + Cooley.formatHKD(orders[i].total);
        box.appendChild(p);
      }
    }

    if (Cooley.currentUser()) showMember();

    document.getElementById("signin-form").addEventListener("submit", function (event) {
      event.preventDefault();
      var result = Cooley.login(
        document.getElementById("signin-email").value,
        document.getElementById("signin-password").value
      );
      if (!result.ok) {
        signInError.hidden = false;
        signInError.textContent = result.message;
        return;
      }
      Cooley.renderChrome();
      showMember();
    });

    document.getElementById("signup-form").addEventListener("submit", function (event) {
      event.preventDefault();
      signUpError.hidden = true;
      var result = Cooley.register({
        email: document.getElementById("signup-email").value,
        phone: document.getElementById("signup-phone").value,
        address: document.getElementById("signup-address").value,
        password: document.getElementById("signup-password").value,
        name: document.getElementById("signup-name").value
      });
      if (!result.ok) {
        signUpError.hidden = false;
        signUpError.textContent = result.message;
        return;
      }
      Cooley.renderChrome();
      showMember();
    });

    document.getElementById("logout").addEventListener("click", function () {
      Cooley.logout();
      Cooley.renderChrome();
      member.hidden = true;
      guest.hidden = false;
    });
  });
})();
