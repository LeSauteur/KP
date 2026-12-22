(() => {
  "use strict";

  // Preserve inbound links to the original presentation.
  const proposalAnchors = new Set([
    "#main-content", "#entry", "#system", "#network", "#services", "#results",
    "#stories", "#team", "#launch", "#conditions", "#faq"
  ]);
  if (proposalAnchors.has(location.hash) || /^#note-\d+$/.test(location.hash)) {
    const proposal = new URL("details/", location.href);
    proposal.search = location.search;
    proposal.hash = location.hash;
    location.replace(proposal);
    return;
  }

  const one = selector => document.querySelector(selector);
  const all = selector => document.querySelectorAll(selector);
  const content = window.DOMIAN_CONTENT;
  const heroes = {
    b: "44,4 млн ₽ оборота у лидера за полгода.",
    c: "От личных сделок к своему агентству."
  };
  const variant = new URLSearchParams(location.search).get("hero");
  if (Object.hasOwn(heroes, variant)) {
    one("h1").textContent = heroes[variant];
    if (variant === "b") {
      one(".lead").textContent = "Комиссионный оборот ведущего франшизного офиса за январь–июнь 2026 года до выплат и расходов. Изучите экономику своего агентства.";
    }
  }

  // Optional event sink, unset by default. Only fixed event names leave the page.
  // Reserve calculation_submit/success/error and telegram_click/max_click for real integrations.
  function track(name) {
    try {
      window.DOMIAN_HOME_ANALYTICS?.(name);
    } catch { /* Analytics must never interrupt a contact action. */ }
  }

  if ("IntersectionObserver" in window) {
    const events = {
      figures: "results_view", economics: "economics_view",
      budget: "launch_cost_view", royalty: "royalty_conditions_view"
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        track(events[entry.target.id]);
        observer.unobserve(entry.target);
      }
    });
    Object.keys(events).forEach(id => observer.observe(document.getElementById(id)));
  }
  all('a[href="details/#system"]').forEach(a => a.onclick = () => track("system_details_click"));
  all("details").forEach(item => item.addEventListener("toggle", event => {
    if (item.open && event.oldState === "closed" && item.dataset.interacted) {
      track(item.closest("#questions") ? "faq_open" : "audience_select");
    }
  }));
  all("summary").forEach(el => el.onclick = () => el.parentElement.dataset.interacted = "true");

  if (content?.performance) {
    const periods = all("[data-period]");
    function show(period) {
      const data = content.performance[period];
      one("#period").textContent = data.caption;
      one("#leader").textContent = data.leader;
      const rows = data.items.map(item => {
        const row = document.createElement("li");
        const bar = document.createElement("i");
        bar.style.setProperty("--width", item.value / data.items[0].value * 100 + "%");
        row.append(bar, item.display);
        return row;
      });
      one(".chart").replaceChildren(...rows);
      periods.forEach(b => b.setAttribute("aria-pressed", b.dataset.period === period));
    }
    show("h1_2026");
    one(".switch").hidden = false;
    periods.forEach(b => b.onclick = () => {
      if (b.getAttribute("aria-pressed") === "true") return;
      show(b.dataset.period);
      track("results_period_change");
    });
  }

  const caseValue = content?.multiOfficeCases?.find(item => item.offices === 2)?.year2025;
  if (caseValue) one(".case strong").textContent = caseValue;
  const stories = (content?.stories || []).filter(item => item.name?.trim() && item.quote?.trim());
  for (const story of stories.slice(0, 2)) {
    const quote = document.createElement("blockquote");
    quote.textContent = story.quote;
    const credit = document.createElement("cite");
    credit.textContent = [story.name, story.city, story.path].filter(Boolean).join(" · ");
    quote.append(credit);
    one("#audience > div").append(quote);
  }

  const volume = one("#volume");
  const result = one("output");
  // Read the visible schedule so the table and calculator share the same rates.
  const tiers = Array.from(all("#rates tr"), row => ({
    row,
    minimum: Math.round(Number(row.dataset.min) * 100),
    label: row.cells[1].textContent,
    tenths: Math.round(parseFloat(row.cells[1].textContent.replace(",", ".")) * 10)
  })).reverse();
  const hint = result.textContent;
  const rubles = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
  one("#calculator").hidden = false;
  volume.addEventListener("change", () => track("economics_interaction"));
  volume.oninput = () => {
    const input = volume.value.trim().replace(/[ \u00a0\u202f]/g, "").replace(",", ".");
    tiers.forEach(tier => tier.row.classList.remove("selected"));
    if (!input) {
      result.textContent = hint;
    } else if (!/^\d{1,12}(\.\d{1,2})?$/.test(input)) {
      result.textContent = "Введите неотрицательную сумму до 12 цифр и не более двух знаков после запятой.";
    } else {
      const kopecks = Math.round(Number(input) * 100);
      const tier = tiers.find(item => kopecks >= item.minimum);
      tier.row.classList.add("selected");
      const fee = Math.round(kopecks * tier.tenths / 1000) / 100;
      result.textContent = "Роялти " + tier.label + " — " + rubles.format(fee) + " ₽";
    }
  };

  const dialog = one("dialog");
  const phone = content?.contacts?.phone || one(".call span").textContent;
  const dial = phone.replace(/[^+\d]/g, "");
  all(".call").forEach(link => {
    if (/^\+7\d{10}$/.test(dial)) {
      link.href = "tel:" + dial;
      link.querySelector("span").textContent = phone;
    }
    link.onclick = () => track("phone_click");
  });
  if (!dialog.showModal) return;

  const message = one("#message");
  const status = one('[role="status"]');
  const notice = status.textContent;
  let opener;
  dialog.onclose = () => opener?.focus({ preventScroll: true });
  all("[data-request],[data-tour]").forEach(trigger => {
    trigger.hidden = false;
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.onclick = event => {
      event.preventDefault();
      opener = trigger;
      const tour = trigger.hasAttribute("data-tour");
      const audience = trigger.closest("details")?.querySelector("summary").textContent;
      one("#subject").textContent = tour ? "Экскурсия по офису" : "Расчёт для вашего города";
      message.value = tour
        ? "Здравствуйте! Хочу посетить действующий офис Домиан и обсудить запуск агентства. Когда можно приехать?"
        : "Здравствуйте! " + (audience ? audience + ". Хочу " + trigger.textContent.replace(" →", "").toLowerCase() + ". " : "") +
          "Прошу рассчитать открытие офиса Домиан в городе ___. Какие расходы будут на старте и каждый месяц? Что входит в пакет?";
      status.textContent = notice;
      dialog.showModal();
      if (trigger.closest(".hero")) track("hero_calculation_click");
      track(tour ? "excursion_click" : "calculation_open");
    };
  });

  all("[data-copy]").forEach(button => button.onclick = async () => {
    const number = button.dataset.copy === "number";
    const text = number ? one("dialog .call span").textContent : message.value.trim();
    if (!text) {
      status.textContent = "Введите текст запроса.";
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = number ? "Номер скопирован." : "Текст скопирован. Запрос не отправлен.";
      track(number ? "phone_copy" : "request_text_copy");
    } catch {
      if (number) {
        const range = document.createRange();
        range.selectNodeContents(one("dialog .call span"));
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
      } else {
        message.select();
      }
      status.textContent = "Скопируйте выделенное вручную.";
    }
  });
})();
