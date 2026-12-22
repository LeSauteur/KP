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

  const heroes = {
    b: "84 млн ₽+ оборота у лидера за 11 месяцев.",
    c: "От личных сделок к своему агентству."
  };
  const variant = new URLSearchParams(location.search).get("hero");
  if (Object.hasOwn(heroes, variant)) {
    one("h1").textContent = heroes[variant];
    if (variant === "b") {
      one(".lead").textContent = "Комиссионный оборот ведущего франшизного офиса за январь–ноябрь 2026 года до выплат и расходов. Изучите экономику своего агентства.";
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

  all("details").forEach(item => item.addEventListener("toggle", event => {
    if (item.open && event.oldState === "closed" && item.dataset.interacted) {
      track(item.closest("#questions") ? "faq_open" : "audience_select");
    }
  }));
  all("summary").forEach(el => el.onclick = () => el.parentElement.dataset.interacted = "true");

  // Only rounded figures are shipped to the landing page.
  const rankings = {
    nov_2026: ["январь–ноябрь 2026 года", [84, 63.9, 47, 45.4, 41.7]],
    h1_2026: ["январь–июнь 2026 года", [44.4, 34.8, 17.5, 16.9, 14.9]],
    year_2025: ["2025 год", [60.2, 56.5, 53.4, 34.5, 30.7]]
  };
  const periods = all("[data-period]");
  one(".switch").hidden = false;
  periods.forEach(button => button.onclick = () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    const period = button.dataset.period;
    const [caption, values] = rankings[period];
    const label = n => n.toLocaleString("ru-RU") + " млн ₽";
    one("#period").textContent = "Комиссионный оборот за " + caption;
    one("#leader").textContent = label(values[0]) + (period === "nov_2026" ? "+" : "");
    one(".chart").replaceChildren(...values.map(value => {
      const row = document.createElement("li");
      const bar = document.createElement("i");
      bar.style.setProperty("--width", Math.round(value / values[0] * 100) + "%");
      row.append(bar, label(value));
      return row;
    }));
    periods.forEach(b => b.setAttribute("aria-pressed", b === button));
    track("results_period_change");
  });

  const months = all(".history button");
  months.forEach(button => button.onclick = () => {
    months.forEach(b => b.setAttribute("aria-pressed", b === button));
    const label = button.getAttribute("aria-label");
    one("#month-total").textContent = button === months[0] ? label : "Январь — " + label.toLowerCase();
    track("growth_month_select");
  });

  for (const selector of [".history button", ".photos a", ".facts span", ".flow li"]) {
    all(selector).forEach((item, index) => {
      const order = selector === ".photos a" ? index % 3 : index;
      item.style.setProperty("--delay", order * 85 + "ms");
    });
  }
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = one("#construction button");
  const scene = one("#construction");
  function playScene() {
    scene.classList.remove("play");
    void scene.offsetWidth;
    scene.classList.add("play");
  }
  replay.onclick = playScene;
  replay.hidden = false;
  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("play");
        reveal.unobserve(entry.target);
      }
    }, { threshold: 0.18 });
    all("#construction,.chart,.history,.photos a,.flow,.facts").forEach(node => reveal.observe(node));
  }

  // Rounded network turnover per minute, January–November 2026 (334 calendar days).
  const clock = one("#elapsed");
  const pause = one("#pause");
  let accumulated = 0;
  let stopped = motion.matches;
  let started = stopped || document.hidden ? null : performance.now();
  let timer;
  function showTime() {
    const milliseconds = accumulated + (started === null ? 0 : performance.now() - started);
    clock.textContent = "≈ " + Math.floor(milliseconds * 1533 / 60000).toLocaleString("ru-RU") + " ₽";
  }
  function updateClock() {
    clearInterval(timer);
    if (started !== null) accumulated += performance.now() - started;
    started = stopped || document.hidden ? null : performance.now();
    pause.textContent = stopped ? "Запустить счётчик" : "Приостановить счётчик";
    if (started !== null) timer = setInterval(showTime, 250);
    if (stopped && accumulated === 0) clock.textContent = "≈ 1 533 ₽/мин";
    else showTime();
  }
  pause.hidden = false;
  pause.onclick = () => { stopped = !stopped; updateClock(); };
  document.addEventListener("visibilitychange", updateClock);
  motion.addEventListener("change", () => { stopped = motion.matches; updateClock(); });
  updateClock();

  const viewer = one("#viewer");
  const photos = Array.from(all(".photos a"));
  let current = 0;
  function select(index) {
    current = (index + photos.length) % photos.length;
    const img = photos[current].querySelector("img");
    one("#viewer img").src = img.src;
    one("#viewer img").alt = img.alt;
    one("#viewer span").textContent = (current + 1) + " / " + photos.length + " · " + img.alt;
  }
  if (viewer.showModal) {
    photos.forEach((a, i) => a.onclick = event => {
      event.preventDefault();
      select(i);
      viewer.showModal();
      track("photo_open");
    });
    one("#viewer div button:first-child").onclick = () => select(current - 1);
    one("#viewer div button:last-child").onclick = () => select(current + 1);
    viewer.onkeydown = event => {
      if (event.key === "ArrowRight") select(current + 1);
      if (event.key === "ArrowLeft") select(current - 1);
    };
    let startX;
    viewer.ontouchstart = event => { startX = event.touches[0].clientX; };
    viewer.ontouchend = event => {
      const dx = event.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 60) select(current - Math.sign(dx));
    };
  }

  const volume = one("#volume");
  const result = one("output");
  // Minimum in kopecks, rate in tenths of a percent. Apply to the entire turnover.
  const tiers = [[500000000, 20], [300000001, 25], [200000001, 30], [100000001, 35], [0, 40]];
  const rubles = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
  one("#calculator").hidden = false;
  volume.addEventListener("change", () => track("economics_interaction"));
  volume.oninput = () => {
    const input = volume.value.trim().replace(/[ \u00a0\u202f]/g, "").replace(",", ".");
    if (!input) {
      result.textContent = "";
    } else if (!/^\d{1,12}(\.\d{1,2})?$/.test(input)) {
      result.textContent = "Введите неотрицательную сумму до 12 цифр и не более двух знаков после запятой.";
    } else {
      const kopecks = Math.round(Number(input) * 100);
      const [, tenths] = tiers.find(([minimum]) => kopecks >= minimum);
      const fee = Math.round(kopecks * tenths / 1000) / 100;
      result.textContent = "Роялти " + rubles.format(tenths / 10) + "% — " + rubles.format(fee) + " ₽";
    }
  };

  const dialog = one("#request");
  const phone = one(".call span").textContent;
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
    const text = number ? one("#request .call span").textContent : message.value.trim();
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
        range.selectNodeContents(one("#request .call span"));
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
      } else {
        message.select();
      }
      status.textContent = "Скопируйте выделенное вручную.";
    }
  });
})();
