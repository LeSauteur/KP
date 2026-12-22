// Изометрическая сцена из assets/js/app.js. На главной подключаем только
// геометрию и описания модулей, без данных и обработчиков подробного КП.
(() => {
  "use strict";
  const content = {
    contours: ["Сделки и доход", "Управление офисом", "Развитие команды"],
    modules: [
      { contour: 0, short: "CRM", icon: "crm", officeNote: "Рабочее место и единая система учёта" },
      { contour: 0, short: "НОВОСТРОЙКИ", icon: "newbuild", officeNote: "Витрина проектов для покупателей" },
      { contour: 0, short: "ПРАВО И ИПОТЕКА", icon: "legal", officeNote: "Зона консультации и сопровождения сделки" },
      { contour: 0, short: "ПАРТНЁР. СЕРВИСЫ", icon: "partners", officeNote: "Клиентская стойка дополнительных услуг" },
      { contour: 1, short: "ЦЕНТР УПРАВЛЕНИЯ", icon: "dashboard", officeNote: "Место руководителя и показатели офиса" },
      { contour: 1, short: "ФРАНШИЗНЫЙ ОТДЕЛ", icon: "franchise", officeNote: "Прямая связь с центральной поддержкой" },
      { contour: 2, short: "НАЙМ И НОВИЧКИ", icon: "hiring", officeNote: "В офис приходит команда" },
      { contour: 2, short: "ОБУЧЕНИЕ И ТУРЫ", icon: "training", officeNote: "Руководитель обучает команду" },
    ]
  };
  const qs = (selector, scope = document) => scope.querySelector(selector);
  const qsa = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clean = (value) => String(value ?? "").trim();
  const escapeHtml = (value) => clean(value).replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[character]);
  const pad = (n) => String(n).padStart(2, "0");
  const PAPER = "#F2F0EB", WHITE = "#FBFAF7", INK = "#16171A", INK2 = "#56585E", FAINT = "#DEDAD2", LINE = "#C9C4BA", RED = "#D20A11";
  const G = 0.08;
  // Тона контуров: терракота (сделки), охра (управление), шалфей (команда).
  const TONES = [
    { top: "#F2D2C4", left: "#E4BCAA", right: "#D5A690", ink: "#9A4A2E", wash: "rgba(214, 140, 110, .16)" },
    { top: "#EFDDB1", left: "#E1CC97", right: "#D1B97E", ink: "#80611A", wash: "rgba(206, 170, 90, .18)" },
    { top: "#D1DED7", left: "#BCCDC4", right: "#A7BBB0", ink: "#3F6152", wash: "rgba(120, 160, 140, .18)" }
  ];
  const SLOTS = [[0, 1], [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2]];
  // Клетки перед офисом: их блоки рисуются «в разрезе», чтобы офис оставался виден.
  const FRONT = new Set(["2,1", "2,2", "1,2"]);
  const OUTLINES = [
    { pts: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]], label: [-0.9, -0.3], anchor: "end" },
    { pts: [[2, 1], [3, 1], [3, 3], [2, 3]], label: [3.06, 2.77], anchor: "start" },
    { pts: [[0, 2], [2, 2], [2, 3], [0, 3]], label: [3.4, 3.4], anchor: "middle" }
  ];

  function makeIso(S, ox, oy) {
    const p = (x, y, z = 0) => [ox + (x - y) * S * 0.866, oy + (x + y) * S * 0.5 - z * S];
    const pts = (list) => list.map((q) => p(...q).map((v) => v.toFixed(1)).join(",")).join(" ");
    const poly = (list, fill, stroke, sw, extra = "") => `<polygon points="${pts(list)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" ${extra}></polygon>`;
    const box = (x0, y0, x1, y1, h, top = WHITE, left = "#E2DED6", right = "#D6D1C7", stroke = INK, sw = 1) =>
      poly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], right, stroke, sw) +
      poly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], left, stroke, sw) +
      poly([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], top, stroke, sw);
    const line = (a, b, stroke = INK, sw = 1) => {
      const [x1, y1] = p(...a), [x2, y2] = p(...b);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${sw}"></line>`;
    };
    const text = (x, y, z, s, size, color, dy = 0, anchor = "middle") => {
      const [a, b] = p(x, y, z);
      return `<text x="${a.toFixed(1)}" y="${(b + dy).toFixed(1)}" text-anchor="${anchor}" class="iso-text" font-size="${size}" fill="${color}">${escapeHtml(s)}</text>`;
    };
    return { p, poly, box, line, text, S };
  }

  // Офис рассказывает одну историю: пустое помещение → рабочее место → витрина → зона сделки →
  // клиентская стойка → место руководителя → связь с центром → команда → обучение → клиент.
  // data-need — индекс модуля (0-based), с которым деталь появляется; "final" — только в финале.
  // data-until — деталь видна, пока модуль с этим индексом ещё не подключён (руководитель уходит к флипчарту).
  function officeSvg(I, lit) {
    const X = 1 + G, Y = 1 + G, L = 1 - 2 * G, hw = 0.42;
    const draw = 'pathLength="1" class="draw"';
    const at = (dx, dy, z = 0) => [X + dx, Y + dy, z];
    const wy = (a, b, z0, z1, fill, stroke = INK, sw = 1, extra = "") => I.poly([at(a, 0, z0), at(b, 0, z0), at(b, 0, z1), at(a, 0, z1)], fill, stroke, sw, extra);
    const wx = (a, b, z0, z1, fill, stroke = INK, sw = 1) => I.poly([at(0, a, z0), at(0, b, z0), at(0, b, z1), at(0, a, z1)], fill, stroke, sw);
    const part = (need, svg, until) => `<g class="office-part" data-need="${need}"${until !== undefined ? ` data-until="${until}"` : ""}>${svg}</g>`;
    const box = (dx0, dy0, dx1, dy1, h, top = WHITE, left = "#E6E2DA", right = "#DAD5CB", z = 0) => boxZ(I, X + dx0, Y + dy0, X + dx1, Y + dy1, z, h, top, left, right, INK, 1);
    const person = (dx, dy, fill = TONES[2].top) => figure(I, X + dx, Y + dy, 0, fill);
    // Монитор: панель вдоль стены wy на столе. CRM — светлый экран с полосками карточек.
    const monitor = (dx, dy, w = 0.14) => I.poly([at(dx, dy, 0.08), at(dx + w, dy, 0.08), at(dx + w, dy, 0.18), at(dx, dy, 0.18)], "#EEF4F6", INK, 0.9) +
      I.line(at(dx + 0.02, dy, 0.15), at(dx + w - 0.04, dy, 0.15), TONES[0].ink, 1.4) +
      I.line(at(dx + 0.02, dy, 0.115), at(dx + w - 0.06, dy, 0.115), TONES[0].ink, 1.4);
    const circleAt = (dx, dy, z, r, fill) => { const [a, b] = I.p(X + dx, Y + dy, z); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(I.S * r).toFixed(1)}" fill="${fill}"></circle>`; };
    const base = [];
    const floor = [];

    // Старт: пол и одна стена с пунктирным контуром будущей вывески.
    base.push(I.poly([at(0, 0), at(L, 0), at(L, L), at(0, L)], lit ? "#FFF3F2" : WHITE, RED, 2, draw));
    base.push(I.poly([at(0, 0), at(L, 0), at(L, 0, hw), at(0, 0, hw)], "#F7F4EF", RED, 2, draw));
    base.push(wy(0.04, 0.42, 0.29, 0.405, "none", RED, 1, 'stroke-dasharray="3 3"'));
    const [sx, sy] = I.p(X + 0.07, Y, 0.305);
    const sign = (fill, stroke) => `<text class="office-sign" transform="matrix(0.866 0.5 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)})" font-size="${(I.S * 0.085).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="0.6">DОМИАН</text>`;
    base.push(sign("none", RED));

    // 0 · CRM — рабочее место: вторая стена с дверью, окно, стол агента со светящимся монитором.
    base.push(part(0, I.poly([at(0, 0), at(0, L), at(0, L, hw), at(0, 0, hw)], "#EFEBE4", RED, 2) +
      wx(0.5, 0.68, 0, 0.3, "#E2DDD4") +
      wy(0.58, 0.8, 0.12, 0.32, "#E4EBEF") + I.line(at(0.69, 0, 0.12), at(0.69, 0, 0.32), INK, 0.8)));
    floor.push([0.38, part(0, box(0.2, 0.12, 0.42, 0.26, 0.08) + monitor(0.24, 0.14))]);

    // 1 · Новостройки — витрина: стенд с двумя домами на стене wy.
    base.push(part(1, wy(0.04, 0.26, 0.06, 0.25, WHITE) +
      wy(0.07, 0.13, 0.08, 0.17, TONES[0].right, INK, 0.8) +
      I.poly([at(0.06, 0, 0.17), at(0.14, 0, 0.17), at(0.1, 0, 0.21)], TONES[0].ink, INK, 0.8) +
      wy(0.16, 0.23, 0.08, 0.2, TONES[0].top, INK, 0.8) +
      I.poly([at(0.15, 0, 0.2), at(0.24, 0, 0.2), at(0.195, 0, 0.235)], TONES[0].ink, INK, 0.8)));

    // 2 · Право и ипотека — зона сделки: переговорный стол с двумя стульями и папкой с печатью.
    floor.push([1.0, part(2, box(0.6, 0.43, 0.68, 0.48, 0.05) + box(0.5, 0.5, 0.76, 0.66, 0.09) +
      I.poly([at(0.56, 0.54, 0.09), at(0.66, 0.54, 0.09), at(0.66, 0.62, 0.09), at(0.56, 0.62, 0.09)], WHITE, INK, 0.9) +
      circleAt(0.62, 0.585, 0.09, 0.02, RED))]);
    floor.push([1.35, part(2, box(0.6, 0.69, 0.68, 0.74, 0.05))]);

    // 3 · Партнёрские сервисы — клиентская стойка у двери с тремя маркерами услуг.
    floor.push([0.92, part(3, box(0.04, 0.72, 0.18, 0.82, 0.1) +
      [0, 1, 2].map((k) => I.poly([at(0.065, 0.735 + k * 0.025, 0.1), at(0.085, 0.735 + k * 0.025, 0.1), at(0.085, 0.752 + k * 0.025, 0.1), at(0.065, 0.752 + k * 0.025, 0.1)],
        [TONES[0].ink, TONES[0].right, TONES[0].left][k], INK, 0.6)).join(""))]);

    // 4 · Центр управления — место руководителя: стол под окном, кресло, доска с цифрами.
    base.push(part(4, wy(0.3, 0.5, 0.07, 0.25, WHITE) +
      wy(0.33, 0.37, 0.09, 0.14, TONES[1].ink, "none", 0) +
      wy(0.39, 0.43, 0.09, 0.18, TONES[1].ink, "none", 0) +
      wy(0.45, 0.49, 0.09, 0.22, TONES[1].ink, "none", 0)));
    floor.push([0.72, part(4, box(0.52, 0.06, 0.78, 0.2, 0.08, WHITE) + monitor(0.54, 0.08, 0.1))]);
    floor.push([0.9, part(4, box(0.61, 0.25, 0.69, 0.31, 0.05, TONES[1].top, TONES[1].left, TONES[1].right) +
      box(0.61, 0.3, 0.69, 0.32, 0.12, TONES[1].top, TONES[1].left, TONES[1].right))]);

    // 5 · Франшизный отдел — связь с центром: терминал с красным пузырём чата и постоянная линия к блоку отдела.
    floor.push([0.73, part(5, I.poly([at(0.66, 0.08, 0.08), at(0.76, 0.08, 0.08), at(0.76, 0.08, 0.17), at(0.66, 0.08, 0.17)], "#3A3C42", INK, 0.9) +
      I.poly([at(0.68, 0.08, 0.19), at(0.75, 0.08, 0.19), at(0.75, 0.08, 0.24), at(0.7, 0.08, 0.24)], RED, "none", 0))]);
    // Линия идёт по полу в зазоре между офисом и блоком отдела, чтобы её не закрывал блок.
    const [la, lb] = I.p(X + L - 0.1, Y + L - 0.1, 0), [lc, ld] = I.p(2.05, 2.05, 0);
    floor.push([2, part(5, `<line x1="${la.toFixed(1)}" y1="${lb.toFixed(1)}" x2="${lc.toFixed(1)}" y2="${ld.toFixed(1)}" stroke="${RED}" stroke-width="1.6"></line>` +
      `<circle cx="${lc.toFixed(1)}" cy="${ld.toFixed(1)}" r="${(I.S * 0.022).toFixed(1)}" fill="${RED}"></circle>`)]);

    // 6 · Найм — команда: второй стол агента и первые люди (руководитель за столом, два агента).
    floor.push([0.64, part(6, box(0.2, 0.38, 0.42, 0.52, 0.08) + monitor(0.24, 0.4))]);
    floor.push([0.62, part(6, person(0.31, 0.32))]);
    floor.push([0.88, part(6, person(0.31, 0.58))]);
    floor.push([0.95, part(6, person(0.65, 0.28, TONES[1].top), 7)]);

    // 7 · Обучение: флипчарт у стены wx, у двери; руководитель переходит к нему.
    const fx = 0.06;
    floor.push([0.4, part(7,
      I.line(at(fx, 0.29, 0.1), at(fx, 0.27, 0), INK, 1) + I.line(at(fx, 0.45, 0.1), at(fx, 0.47, 0), INK, 1) +
      I.poly([at(fx, 0.27, 0.1), at(fx, 0.47, 0.1), at(fx, 0.47, 0.31), at(fx, 0.27, 0.31)], WHITE, INK, 1) +
      `<polyline points="${[[0.3, 0.14], [0.35, 0.19], [0.39, 0.17], [0.44, 0.26]].map(([y, z]) => I.p(X + fx, Y + y, z).map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${TONES[2].ink}" stroke-width="1.4"></polyline>`)]);
    floor.push([0.55, part(7, person(0.14, 0.4, TONES[1].top))]);

    // Финал: вывеска горит, окно тёплое, клиент за переговорным столом.
    base.push(part("final", wy(0.04, 0.42, 0.29, 0.405, WHITE, RED, 1.2) + sign(RED, "none") + wy(0.58, 0.8, 0.12, 0.32, "#FFE7A3") +
      I.line(at(0.69, 0, 0.12), at(0.69, 0, 0.32), INK, 0.8)));
    floor.push([1.45, part("final", person(0.64, 0.78, "#CFC9BE"))]);

    floor.sort((a, b) => a[0] - b[0]);
    return `<g class="iso-office">${base.join("")}${floor.map((f) => f[1]).join("")}</g>`;
  }

  function boxZ(I, x0, y0, x1, y1, z, h, top, left, right, stroke = INK, sw = 1) {
    return I.poly([[x1, y0, z], [x1, y1, z], [x1, y1, z + h], [x1, y0, z + h]], right, stroke, sw) +
      I.poly([[x0, y1, z], [x1, y1, z], [x1, y1, z + h], [x0, y1, z + h]], left, stroke, sw) +
      I.poly([[x0, y0, z + h], [x1, y0, z + h], [x1, y1, z + h], [x0, y1, z + h]], top, stroke, sw);
  }

  // Геометрическая фигурка без лица: корпус и голова.
  function figure(I, x, y, z, fill) {
    const [hx, hy] = I.p(x, y, z + 0.19);
    return boxZ(I, x - 0.03, y - 0.03, x + 0.03, y + 0.03, z, 0.13, fill, fill, fill, INK, 1) +
      `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${(I.S * 0.036).toFixed(1)}" fill="${fill}" stroke="${INK}" stroke-width="1"></circle>`;
  }

  function keySvg(I, x, y, z, stroke) {
    const [a, b] = I.p(x - 0.02, y, z);
    const [c, d] = I.p(x + 0.05, y, z);
    return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(I.S * 0.018).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="1.4"></circle>` +
      `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${c.toFixed(1)}" y2="${d.toFixed(1)}" stroke="${stroke}" stroke-width="1.4"></line>`;
  }

  // Предмет на верхней грани модуля: рисуется в тоне направления, занимает заднюю часть грани.
  function moduleIcon(I, icon, cx, cy, z, tone) {
    const ink = tone.ink;
    const py = (x0, x1, z0, z1, fill, stroke = ink, sw = 1) => I.poly([[x0, cy, z0], [x1, cy, z0], [x1, cy, z1], [x0, cy, z1]], fill, stroke, sw);
    const ln = (a, b, sw = 1.4) => I.line(a, b, ink, sw);
    const dot = (x, y, zz, r, fill, stroke = ink) => { const [a, b] = I.p(x, y, zz); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(I.S * r).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"></circle>`; };
    switch (icon) {
      case "crm":
        return ln([cx, cy, z], [cx, cy, z + 0.05]) + py(cx - 0.15, cx + 0.15, z + 0.05, z + 0.26, WHITE) +
          py(cx - 0.11, cx + 0.03, z + 0.17, z + 0.21, tone.right, "none", 0) + py(cx - 0.11, cx + 0.09, z + 0.09, z + 0.13, tone.top, ink, 0.8);
      case "newbuild":
        return boxZ(I, cx - 0.08, cy - 0.08, cx + 0.08, cy + 0.08, z, 0.34, WHITE, tone.top, tone.right, ink, 1) +
          ln([cx + 0.08, cy - 0.05, z + 0.12], [cx + 0.08, cy + 0.05, z + 0.12], 1) + ln([cx + 0.08, cy - 0.05, z + 0.22], [cx + 0.08, cy + 0.05, z + 0.22], 1);
      case "legal":
        return I.poly([[cx - 0.13, cy - 0.15, z], [cx + 0.13, cy - 0.15, z], [cx + 0.13, cy + 0.15, z], [cx - 0.13, cy + 0.15, z]], WHITE, ink, 1) +
          ln([cx - 0.08, cy - 0.1, z], [cx + 0.08, cy - 0.1, z], 1) + ln([cx - 0.08, cy - 0.04, z], [cx + 0.05, cy - 0.04, z], 1) +
          dot(cx + 0.04, cy + 0.07, z, 0.035, "none");
      case "partners":
        return boxZ(I, cx - 0.1, cy - 0.1, cx + 0.1, cy + 0.1, z, 0.13, WHITE, tone.top, tone.right, ink, 1) + keySvg(I, cx, cy, z + 0.13, ink);
      case "dashboard":
        return py(cx - 0.15, cx + 0.15, z + 0.02, z + 0.27, WHITE) +
          py(cx - 0.11, cx - 0.05, z + 0.05, z + 0.12, ink, "none", 0) + py(cx - 0.03, cx + 0.03, z + 0.05, z + 0.17, ink, "none", 0) + py(cx + 0.05, cx + 0.11, z + 0.05, z + 0.23, ink, "none", 0);
      case "franchise":
        return I.poly([[cx - 0.14, cy, z + 0.1], [cx - 0.06, cy, z + 0.1], [cx - 0.15, cy, z + 0.02]], WHITE, ink, 1) +
          py(cx - 0.15, cx + 0.14, z + 0.1, z + 0.27, WHITE) + ln([cx - 0.1, cy, z + 0.21], [cx + 0.08, cy, z + 0.21], 1.2) + ln([cx - 0.1, cy, z + 0.15], [cx + 0.03, cy, z + 0.15], 1.2);
      case "hiring":
        return figure(I, cx - 0.07, cy + 0.05, z, tone.top) + figure(I, cx + 0.07, cy - 0.05, z, tone.top);
      case "training":
        return ln([cx - 0.09, cy, z + 0.1], [cx - 0.12, cy, z]) + ln([cx + 0.09, cy, z + 0.1], [cx + 0.12, cy, z]) +
          py(cx - 0.13, cx + 0.13, z + 0.1, z + 0.32, WHITE) +
          `<polyline points="${[[-0.09, 0.14], [-0.03, 0.2], [0.02, 0.17], [0.09, 0.27]].map(([dx, dz]) => I.p(cx + dx, cy, z + dz).map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${ink}" stroke-width="1.4"></polyline>`;
      default:
        return "";
    }
  }

  // Финал системы: модули собираются в трёхэтажное здание. Этаж = направление.
  // Первый этаж — ваш офис со стеклянным фасадом (живой офис виден внутри), выше — управление и команда.
  function buildingSvg(I, labels) {
    const X0 = 0.8, X1 = 2.2, Y0 = 0.8, Y1 = 2.2;
    const floors = [[0, 0.72], [0.72, 1.22], [1.22, 1.72]];
    const contours = Array.isArray(content.contours) ? content.contours : [];
    const modules = Array.isArray(content.modules) ? content.modules : [];
    const faceR = (z0, z1, fill, extra = "") => I.poly([[X1, Y0, z0], [X1, Y1, z0], [X1, Y1, z1], [X1, Y0, z1]], fill, INK, 1.2, extra);
    const faceL = (z0, z1, fill, extra = "") => I.poly([[X0, Y1, z0], [X1, Y1, z0], [X1, Y1, z1], [X0, Y1, z1]], fill, INK, 1.2, extra);
    const mullions = (z0, z1, step, sw = 0.8) => {
      let o = "";
      for (let t = X0 + step; t < X1 - 0.01; t += step) o += I.line([t, Y1, z0], [t, Y1, z1], INK, sw);
      for (let t = Y0 + step; t < Y1 - 0.01; t += step) o += I.line([X1, t, z0], [X1, t, z1], INK, sw);
      return o;
    };
    const part = (d, svg) => `<g class="bld-part" style="--d:${d}ms">${svg}</g>`;
    let o = "";
    // Первый этаж: стекло, красная полоса с вывеской, вход.
    const [g0, g1] = floors[0];
    o += part(0,
      faceR(g0, g1, "#EEF3F4", 'fill-opacity=".16"') + faceL(g0, g1, "#EEF3F4", 'fill-opacity=".16"') + mullions(g0, 0.6, 0.35, 0.6) +
      faceR(0.6, g1, RED) + faceL(0.6, g1, RED) +
      I.poly([[1.72, Y1, 0], [1.98, Y1, 0], [1.98, Y1, 0.36], [1.72, Y1, 0.36]], "#2A2B30", INK, 1, 'fill-opacity=".35"'));
    const [sx, sy] = I.p(X0 + 0.18, Y1, 0.63);
    o += part(0, `<text class="office-sign" transform="matrix(0.866 0.5 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)})" font-size="${(I.S * 0.085).toFixed(1)}" fill="${WHITE}">DОМИАН</text>`);
    // 2-й и 3-й этажи: плиты в тоне направления с полосой остекления.
    [1, 2].forEach((k) => {
      const [z0, z1] = floors[k];
      const t = TONES[k];
      o += part(180 * k,
        faceR(z0, z1, t.right) + faceL(z0, z1, t.left) +
        faceR(z0 + 0.15, z1 - 0.13, "#EEF3F4") + faceL(z0 + 0.15, z1 - 0.13, "#EEF3F4") + mullions(z0 + 0.15, z1 - 0.13, 0.35));
    });
    // Крыша, парапет и вентиляция.
    const top = floors[2][1];
    o += part(540,
      I.poly([[X0, Y0, top], [X1, Y0, top], [X1, Y1, top], [X0, Y1, top]], "#E9E6DF", INK, 1.2) +
      I.poly([[X0 + 0.08, Y0 + 0.08, top], [X1 - 0.08, Y0 + 0.08, top], [X1 - 0.08, Y1 - 0.08, top], [X0 + 0.08, Y1 - 0.08, top]], "none", INK2, 0.8) +
      boxZ(I, 1.0, 1.0, 1.3, 1.22, top, 0.12, WHITE, "#E2DED6", "#D6D1C7") +
      boxZ(I, 1.5, 1.0, 1.72, 1.18, top, 0.09, WHITE, "#E2DED6", "#D6D1C7"));
    // Выноски этажей справа: этаж, направление, номера модулей.
    const full = labels === "full";
    floors.forEach(([z0, z1], k) => {
      const [ax, ay] = I.p(X1, Y0 + 0.3, (z0 + z1) / 2);
      const nums = modules.map((m, i) => (m.contour === k ? pad(i + 1) : "")).filter(Boolean).join(" · ");
      const tx = full ? 560 : ax + 34;
      let tag;
      if (full) {
        tag = `<text x="${tx}" y="${(ay - 12).toFixed(1)}" class="iso-text" font-size="11" fill="${INK2}">ЭТАЖ ${k + 1}</text>` +
          `<text x="${tx}" y="${(ay + 3).toFixed(1)}" class="iso-text" font-size="12" fill="${TONES[k].ink}">${escapeHtml((contours[k] || "").toUpperCase())}</text>` +
          `<text x="${tx}" y="${(ay + 18).toFixed(1)}" class="iso-text" font-size="11" fill="${INK}">${nums}</text>`;
      } else {
        tag = `<rect x="${tx}" y="${(ay - 24).toFixed(1)}" width="48" height="44" fill="${WHITE}" stroke="${TONES[k].ink}" stroke-width="2"></rect>` +
          `<text x="${tx + 24}" y="${(ay + 8).toFixed(1)}" text-anchor="middle" class="iso-text" font-size="26" fill="${TONES[k].ink}">${k + 1}</text>`;
      }
      o += part(180 * k + 300, `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="${full ? 2.5 : 5}" fill="${INK}"></circle>` +
        `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${(tx - 6).toFixed(1)}" y2="${ay.toFixed(1)}" stroke="${INK}" stroke-width="${full ? 1 : 2}"></line>` + tag);
    });
    return `<g class="iso-building">${o}</g>`;
  }

  function buildIso(options) {
    const { width = 720, height = 580, S = 120, ox = 360, oy = 140, labels = "full", contourLabels = true, grid = true, legend = false, lit = false, slotNumbers = true } = options;
    const I = makeIso(S, ox, oy);
    const modules = Array.isArray(content.modules) ? content.modules : [];
    const contours = Array.isArray(content.contours) ? content.contours : [];
    const fs = labels === "full" ? 14 : 26;
    let floor = "";
    if (grid) {
      for (let k = -1; k <= 4; k += 1) {
        floor += `<line class="iso-grid" x1="${I.p(k, -1)[0]}" y1="${I.p(k, -1)[1]}" x2="${I.p(k, 4)[0]}" y2="${I.p(k, 4)[1]}"></line>`;
        floor += `<line class="iso-grid" x1="${I.p(-1, k)[0]}" y1="${I.p(-1, k)[1]}" x2="${I.p(4, k)[0]}" y2="${I.p(4, k)[1]}"></line>`;
      }
    }
    OUTLINES.forEach((o, index) => {
      floor += I.poly(o.pts.map(([x, y]) => [x, y, 0]), TONES[index].wash, TONES[index].ink, 1.2, 'stroke-dasharray="2 6" class="iso-contour"');
      if (contourLabels && contours[index]) {
        const [a, b] = I.p(o.label[0], o.label[1]);
        floor += `<text x="${a.toFixed(1)}" y="${b.toFixed(1)}" text-anchor="${o.anchor}" class="iso-text iso-contour-label" font-size="15" fill="${TONES[index].ink}">НАПРАВЛЕНИЕ ${index + 1} · ${escapeHtml(contours[index].toUpperCase())}</text>`;
      }
    });
    const cells = SLOTS.map(([i, j], n) => ({ i, j, n, order: i + j })).concat([{ i: 1, j: 1, n: -1, order: 2 }]);
    cells.sort((a, b) => a.order - b.order || a.i - b.i);
    let body = "";
    let labelLayer = "";
    let calloutLayer = "";
    // На широком экране подписи живут по периметру схемы: предметы и офис остаются чистыми.
    const callouts = [
      { x: 12, y: 175, side: "left" },
      { x: 524, y: 72, side: "right" },
      { x: 524, y: 132, side: "right" },
      { x: 524, y: 200, side: "right" },
      { x: 524, y: 292, side: "right" },
      { x: 524, y: 392, side: "right" },
      { x: 12, y: 382, side: "left" },
      { x: 12, y: 315, side: "left" }
    ];
    const callout = (n, ax, ay, tone, name) => {
      const pos = callouts[n];
      const w = 184, h = 38;
      const edgeX = pos.side === "left" ? pos.x + w : pos.x;
      const edgeY = pos.y + h / 2;
      const midX = (ax + edgeX) / 2;
      return `<g class="iso-callout" data-i="${n}">` +
        `<polyline class="callout-line" points="${ax.toFixed(1)},${ay.toFixed(1)} ${midX.toFixed(1)},${ay.toFixed(1)} ${midX.toFixed(1)},${edgeY.toFixed(1)} ${edgeX.toFixed(1)},${edgeY.toFixed(1)}"></polyline>` +
        `<circle class="callout-dot" cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.5"></circle>` +
        `<rect class="callout-card" x="${pos.x}" y="${pos.y}" width="${w}" height="${h}" rx="5" fill="${WHITE}" stroke="${tone.ink}"></rect>` +
        `<rect class="callout-num-bg" x="${pos.x + 7}" y="${pos.y + 7}" width="28" height="24" rx="4" fill="${tone.top}"></rect>` +
        `<text x="${pos.x + 21}" y="${pos.y + 24}" text-anchor="middle" class="iso-text callout-num" font-size="11" fill="${tone.ink}">${pad(n + 1)}</text>` +
        `<text x="${pos.x + 43}" y="${pos.y + 24}" class="iso-text callout-name" font-size="11" fill="${INK}">${escapeHtml(name)}</text></g>`;
    };
    cells.forEach(({ i, j, n }) => {
      if (n === -1) { body += officeSvg(I, lit); return; }
      const x0 = i + G, y0 = j + G, x1 = i + 1 - G, y1 = j + 1 - G;
      const name = modules[n]?.short || "";
      const tone = TONES[modules[n]?.contour ?? 0] || TONES[0];
      // Предмет — в задней части грани, подпись — в передней, чтобы не перекрывались.
      const cut = FRONT.has(`${i},${j}`) ? " is-cut" : "";
      const icon = (h) => moduleIcon(I, modules[n]?.icon, i + 0.36, j + 0.36, h, tone);
      body += `<g class="iso-slot" data-i="${n}">${I.poly([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], "none", "#A9A49A", 1.2, 'stroke-dasharray="5 5" pathLength="1" class="draw-dash"')}${slotNumbers ? I.text(i + 0.5, j + 0.5, 0, pad(n + 1), fs, INK2, 5) : ""}</g>`;
      const [sx0, sy0] = I.p(i + 0.5, j + 0.5, 0);
      const [cx0, cy0] = I.p(1.5, 1.5, 0.7);
      const gather = `--gx:${(cx0 - sx0).toFixed(1)}px;--gy:${(cy0 - sy0).toFixed(1)}px`;
      body += `<g class="iso-tile" style="${gather}" data-i="${n}" data-sx="${sx0.toFixed(1)}" data-sy="${sy0.toFixed(1)}" data-tone="${tone.ink}"><g class="iso-shell${cut}">${I.box(x0, y0, x1, y1, 0.16, tone.top, tone.left, tone.right)}</g>${icon(0.16)}</g>`;
      const [ax, ay] = I.p(i + 0.5, j + 0.5, 0.16);
      if (labels === "full") {
        calloutLayer += callout(n, ax, ay, tone, name);
      } else {
        // На телефоне остаётся только компактный номер на передней части грани.
        const [lx, ly] = I.p(i + 0.7, j + 0.7, 0.175);
        labelLayer += `<g class="iso-tile iso-label" style="${gather}" data-i="${n}"><rect x="${(lx - 17).toFixed(1)}" y="${(ly - 15).toFixed(1)}" width="34" height="28" rx="4" fill="${WHITE}" fill-opacity=".9" stroke="${tone.ink}" stroke-width="2"></rect><text x="${lx.toFixed(1)}" y="${(ly + 6).toFixed(1)}" text-anchor="middle" class="iso-text" font-size="20" fill="${tone.ink}">${pad(n + 1)}</text></g>`;
      }
    });
    // Импульс: маркер бежит по полу от текущего модуля к офису. Координаты — в data-атрибутах плиток.
    const pulseSize = labels === "full" ? 10 : 22;
    const [tx, ty] = I.p(1.5, 1.5, 0);
    const pulse = `<g class="iso-pulse" data-tx="${tx.toFixed(1)}" data-ty="${ty.toFixed(1)}"><line class="pulse-path" x1="0" y1="0" x2="0" y2="0"></line><rect class="pulse-dot" x="${-pulseSize / 2}" y="${-pulseSize / 2}" width="${pulseSize}" height="${pulseSize}"></rect></g>`;
    let legendSvg = "";
    if (legend) {
      const lx = I.p(0, 3)[0] + 30, ly = I.p(3, 3)[1] + 30;
      legendSvg = `<rect x="${lx}" y="${ly - 11}" width="16" height="12" fill="none" stroke="${RED}" stroke-width="2"></rect>` +
        `<text x="${lx + 26}" y="${ly}" class="iso-text" font-size="${labels === "full" ? 15 : 24}" fill="${RED}">ВАШ ОФИС</text>`;
    }
    return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" focusable="false">${floor}${body}${buildingSvg(I, labels)}${labelLayer}${calloutLayer}${pulse}${legendSvg}</svg>`;
  }

  function setIsoState(root, built, current, final) {
    if (!root) return;
    qsa(".iso-tile", root).forEach((g) => {
      const i = Number(g.dataset.i);
      g.classList.toggle("is-on", i < built || final);
      g.classList.toggle("is-current", i === current && !final);
      g.classList.toggle("is-gather", final);
    });
    qsa(".iso-slot", root).forEach((g) => g.classList.toggle("is-off", Number(g.dataset.i) < built || final));
    qsa(".iso-callout", root).forEach((g) => {
      const i = Number(g.dataset.i);
      g.classList.toggle("is-on", i < built && !final);
      g.classList.toggle("is-current", i === current && !final);
    });
    qsa(".office-part", root).forEach((g) => {
      const need = g.dataset.need;
      const until = g.dataset.until;
      const shown = need === "final" ? final : Number(need) < built || final;
      // data-until: деталь исчезает, когда подключён модуль с этим индексом (и в финале).
      const gone = until !== undefined && (Number(until) < built || final);
      g.classList.toggle("is-on", shown && !gone);
    });
    root.classList.toggle("is-final", final);
  }
  function playPulse(root, index) {
    const tile = root && qs(`.iso-tile[data-i="${index}"]`, root);
    const pulse = root && qs(".iso-pulse", root);
    if (!tile || !pulse) return;
    const sx = Number(tile.dataset.sx), sy = Number(tile.dataset.sy);
    const tx = Number(pulse.dataset.tx), ty = Number(pulse.dataset.ty);
    const path = qs(".pulse-path", pulse), dot = qs(".pulse-dot", pulse);
    path.setAttribute("x1", sx); path.setAttribute("y1", sy); path.setAttribute("x2", tx); path.setAttribute("y2", ty);
    path.style.stroke = tile.dataset.tone;
    dot.setAttribute("transform", `translate(${sx} ${sy})`);
    dot.style.fill = tile.dataset.tone;
    dot.style.setProperty("--dx", `${tx - sx}px`);
    dot.style.setProperty("--dy", `${ty - sy}px`);
    pulse.classList.remove("is-playing");
    pulse.getBoundingClientRect();
    pulse.classList.add("is-playing");
    dot.addEventListener("animationend", () => pulse.classList.remove("is-playing"), { once: true });
  }

  const scene = qs("#construction");
  const root = qs(".iso", scene);
  const caption = qs("#stage", scene);
  const replay = qs("#replay", scene);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 620px)");
  const total = content.modules.length;
  let timer;
  let step = 0;
  let playing = false;

  function display(index) {
    step = index;
    const final = index > total;
    setIsoState(root, Math.min(index, total), index - 1, final);
    caption.textContent = final ? "Все 8 модулей подключены" :
      index ? pad(index) + " / 08 · " + content.modules[index - 1].short : "Ваш офис";
    if (!final && index) playPulse(root, index - 1);
  }
  function stop() {
    clearTimeout(timer);
    playing = false;
    replay.textContent = step > total ? "Повторить сборку" : "Продолжить";
  }
  function advance() {
    display(step + 1);
    if (step > total) return stop();
    timer = setTimeout(advance, 950);
  }
  function play() {
    if (playing || motion.matches) return;
    if (step > total) display(0);
    playing = true;
    replay.textContent = "Пауза";
    timer = setTimeout(advance, 400);
  }
  function render() {
    root.innerHTML = buildIso({ labels: compact.matches ? "num" : "full", contourLabels: !compact.matches, lit: true });
    display(motion.matches ? total + 1 : step);
    if (motion.matches) stop();
  }
  render();
  scene.hidden = false;
  compact.addEventListener("change", render);
  motion.addEventListener("change", render);
  replay.onclick = () => playing ? stop() : play();
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.intersectionRatio >= 0.4)) return;
      observer.disconnect();
      play();
    }, { threshold: 0.4 });
    observer.observe(scene);
  } else {
    display(total + 1);
    stop();
  }
})();
