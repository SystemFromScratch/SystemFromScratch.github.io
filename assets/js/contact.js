/*
 * "Request a call" form on the home page.
 *
 * <form data-call-form data-endpoint="" data-sitekey="">
 *   Both set:  sends JSON to the contact worker (contact-worker/), protected by Turnstile.
 *   Any empty: opens the visitor's email app with the request filled in.
 *
 * The calendar link is never part of this site: it is sent by hand after a request is read.
 */
(function () {
  "use strict";

  var FIELDS = [
    ["name", "Name"],
    ["company", "Company"],
    ["email", "Email"],
    ["country", "Country"],
    ["role", "I am"],
    ["work", "Type of work"],
    ["start", "Planned start"],
    ["message", "Project"],
  ];

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.querySelector("[data-call-form]");
    if (!form) return;

    var endpoint = form.getAttribute("data-endpoint");
    var sitekey = form.getAttribute("data-sitekey");
    var online = Boolean(endpoint && sitekey);
    var status = form.querySelector("[data-form-status]");
    var button = form.querySelector('button[type="submit"]');
    var widgetId = null;

    function show(text, kind) {
      status.textContent = text;
      status.className = "form-status wide" + (kind ? " is-" + kind : "");
    }

    function read() {
      var data = {};
      FIELDS.forEach(function (f) {
        var el = form.elements[f[0]];
        data[f[0]] = el.value.trim();
      });
      return data;
    }

    function openEmail(data) {
      var country = form.elements.country;
      var lines = FIELDS.map(function (f) {
        var value = f[0] === "country" ? country.options[country.selectedIndex].text : data[f[0]];
        return f[1] + ": " + (value || "-");
      });
      window.location.href =
        "mailto:contact@systemfromscratch.com?subject=" +
        encodeURIComponent("Call request: " + data.company) +
        "&body=" + encodeURIComponent(lines.join("\r\n"));
      show("Your email app should now show the request. Send it from there. If nothing opened, write to contact@systemfromscratch.com.");
    }

    if (online) {
      form.querySelector("[data-email-mode]").hidden = true;
      window.sfsTurnstileReady = function () {
        widgetId = window.turnstile.render(form.querySelector("[data-turnstile]"), {
          sitekey: sitekey,
          theme: "dark",
          action: "call-request",
        });
      };
      var script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=sfsTurnstileReady";
      script.async = true;
      document.head.appendChild(script);
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = read();
      if (!online) {
        openEmail(data);
        return;
      }

      data.website = form.elements.website.value;
      data.token = widgetId !== null ? window.turnstile.getResponse(widgetId) || "" : "";
      if (!data.token) {
        show("The spam check has not finished yet. Wait a moment and try again.", "error");
        return;
      }

      button.disabled = true;
      show("Sending your request…");
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
        .then(function (res) {
          if (!res.ok) throw new Error(String(res.status));
          form.reset();
          show("Thanks, I've got your request. I read every message myself and will reply by email.", "ok");
        })
        .catch(function () {
          show("Your request was not sent. Try again, or write to contact@systemfromscratch.com.", "error");
        })
        .then(function () {
          button.disabled = false;
          window.turnstile.reset(widgetId);
        });
    });
  });
})();
