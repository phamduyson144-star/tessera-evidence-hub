(() => {
  "use strict";

  const PALETTE = {
    ink: "#10262f",
    soft: "#3a5560",
    doughnut: ["#062228", "#1aa596", "#d4a84b", "#5f7f88"],
    bars: ["#062228", "#0d4f5a", "#1aa596", "#3ecfbb", "#d4a84b", "#8a6428", "#5f7f88"],
  };

  const SHORT_LABELS = {
    "Mất nhiều thời gian chấm Rubric thủ công bằng giấy": "Chấm Rubric thủ công bằng giấy",
    "Học sinh gian lận bằng thủ thuật Web (F12) và AI": "Gian lận Web (F12) và AI",
    "Bị phân mảnh do dùng quá nhiều phần mềm rời rạc": "Nhiều phần mềm rời rạc",
    "Nghẽn Wi-Fi trường học, học sinh thiếu mạng 4G": "Nghẽn Wi-Fi / thiếu 4G",
    'Tích hợp "Tất cả trong một" (All-in-One)': "Giải pháp All-in-One",
    "Chống gian lận bằng AI": "Chống gian lận bằng AI",
    "Tiết kiệm băng thông, hoạt động mượt trên máy yếu": "Tiết kiệm băng thông / máy yếu",
  };

  const DISPLAY_ORDER = {
    q1: ["Dưới 5 năm", "Từ 5 - 10 năm", "Trên 10 năm"],
    q3: ["Rất hiếm khi", "Thỉnh thoảng", "Rất thường xuyên"],
  };

  const INSIGHTS = {
    q1: "Mẫu gồm giáo viên ở các mức thâm niên khác nhau; nhóm 5–10 năm chiếm tỷ lệ cao nhất (60%). Kết quả phản ánh ý kiến từ nhiều giai nghề nghiệp trong mẫu khảo sát, không khẳng định tính đại diện cho toàn bộ giáo viên phổ thông.",
    q2: "Phản hồi đến từ nhiều bộ môn (Công nghệ, Tin học, các môn khoa học tự nhiên và nhóm khác). Khảo sát phản ánh thực trạng và nhu cầu về kiểm tra–đánh giá có yếu tố CNTT trên phạm vi liên môn trong mẫu nghiên cứu.",
    q3: "Mức độ sử dụng nền tảng trực tuyến để kiểm tra–đánh giá không đồng đều: thỉnh thoảng 42%, rất thường xuyên 30%, rất hiếm khi 28%. Dữ liệu cho thấy mức độ sẵn sàng công nghệ trong mẫu khảo sát còn phân hóa.",
    q4: "Các rào cản được lựa chọn nhiều nhất liên quan đến thời gian chấm Rubric thủ công, rủi ro gian lận Web/AI, sự phân mảnh công cụ và điều kiện kết nối. Đây là câu hỏi nhiều lựa chọn nên một giáo viên có thể gặp đồng thời nhiều rào cản.",
    q5: "Toàn bộ người trả lời trong mẫu bày tỏ nhu cầu giải pháp tích hợp All-in-One; nhu cầu chống gian lận bằng AI và tối ưu băng thông/thiết bị cùng đạt 68%. Đây là tín hiệu nhu cầu, không phải kết luận về hiệu quả của một giải pháp cụ thể sau thực nghiệm.",
  };

  const FORMS_VIEW_URL = "";
  const charts = [];
  const reduceMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function shortLabel(s) {
    return SHORT_LABELS[s] || s;
  }

  function typeLabel(t) {
    return t === "multi" ? "Nhiều lựa chọn" : "Một lựa chọn";
  }

  function formatPct(n) {
    return Number.isInteger(n) ? String(n) : String(n);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function itemsOf(q) {
    const raw = q.items || q.options || [];
    const order = DISPLAY_ORDER[q.id];
    if (!order) return raw.slice();
    const map = new Map(raw.map((it) => [it.label, it]));
    const ordered = [];
    order.forEach((lab) => {
      if (map.has(lab)) {
        ordered.push(map.get(lab));
        map.delete(lab);
      }
    });
    map.forEach((it) => ordered.push(it));
    return ordered;
  }

  /** Câu 1 & 3: doughnut. Câu 2/4/5: hàng thanh HTML (tránh lỗi nhãn canvas). */
  function useDoughnut(q) {
    return q.id === "q1" || q.id === "q3";
  }

  async function loadStats() {
    const res = await fetch("data/stats.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Không tải được data/stats.json");
    return res.json();
  }

  function renderMeta(meta) {
    const grid = document.getElementById("metaGrid");
    const rows = [
      ["Quy mô mẫu", `${meta.n_respondents} giáo viên · ${meta.n_questions} câu hỏi`],
      ["Loại khảo sát", "Thực trạng và nhu cầu (không phải trước–sau)"],
      ["Đối tượng", "Giáo viên phổ thông · nhiều bộ môn"],
      ["Thực nghiệm TESSERA", `Bắt đầu ${meta.experiment.tessera_start} · ${meta.experiment.students} HS · 05 lớp CN12`],
    ];
    grid.innerHTML = rows
      .map(([k, v]) => `<div class="meta-card"><b>${k}</b><span>${v}</span></div>`)
      .join("");
    document.getElementById("badgeScope").textContent =
      `Minh chứng khảo sát · ${meta.n_respondents} giáo viên`;
  }

  function renderPulse(highlights) {
    const box = document.getElementById("pulseList");
    box.innerHTML = highlights
      .map(
        (h) => `
      <button type="button" class="pulse-item" data-target="#q4" aria-label="${escapeHtml(h.label)}: ${h.pct}%">
        <span class="lbl">${escapeHtml(h.label)}</span>
        <span class="pct">${formatPct(h.pct)}%</span>
        <span class="bar" aria-hidden="true"><i data-w="${h.pct}"></i></span>
      </button>`
      )
      .join("");

    requestAnimationFrame(() => {
      box.querySelectorAll(".bar > i").forEach((el, idx) => {
        setTimeout(
          () => {
            el.style.width = el.dataset.w + "%";
          },
          reduceMotion() ? 0 : 100 + idx * 80
        );
      });
    });

    box.querySelectorAll(".pulse-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const el = document.querySelector(btn.dataset.target);
        if (!el) return;
        el.classList.add("is-focus");
        el.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
        setTimeout(() => el.classList.remove("is-focus"), 1600);
      });
    });
  }

  function renderOverview(meta) {
    document.getElementById("overviewBox").innerHTML = `
      <h2 class="panel-title">Những phát hiện chính</h2>
      <ul class="panel-list">
        <li>Khảo sát thu thập ý kiến của <strong>${meta.n_respondents} giáo viên</strong> về thực trạng ứng dụng CNTT trong kiểm tra–đánh giá và nhu cầu đổi mới tổ chức đánh giá.</li>
        <li>Ở Câu 4 (nhiều lựa chọn), bốn rào cản được lựa chọn nhiều nhất lần lượt đạt <strong>92%</strong>, <strong>86%</strong>, <strong>80%</strong> và <strong>74%</strong> người trả lời.</li>
        <li>Ở Câu 5, <strong>100%</strong> người trả lời trong mẫu bày tỏ nhu cầu giải pháp tích hợp All-in-One; hai nhóm nhu cầu khác cùng đạt <strong>68%</strong>.</li>
        <li>Kết quả phản ánh thực trạng và nhu cầu trong mẫu nghiên cứu; không dùng thay cho đo lường hiệu quả trước–sau của sáng kiến.</li>
      </ul>`;
  }

  function buildStatCards(items) {
    return `<div class="stat-cards" role="table" aria-label="Bảng số liệu">
      <div class="stat-cards-head" role="row">
        <span role="columnheader">Phương án</span>
        <span role="columnheader">Số người</span>
        <span role="columnheader">Tỷ lệ</span>
      </div>
      ${items
        .map(
          (it) => `<div class="stat-card" role="row">
          <span class="stat-name" role="cell">${escapeHtml(it.label)}</span>
          <span class="stat-count" role="cell">${it.count}/50</span>
          <span class="stat-pct" role="cell">${formatPct(it.pct)}%</span>
        </div>`
        )
        .join("")}
    </div>`;
  }

  /** Hàng thanh HTML — mỗi nhãn gắn cứng với đúng phương án (không canvas). */
  function buildHBarList(items) {
    return `<div class="hbar-list" role="img" aria-label="Biểu đồ tỷ lệ lựa chọn">
      ${items
        .map((it, i) => {
          const color = PALETTE.bars[i % PALETTE.bars.length];
          const pct = Math.max(0, Math.min(100, Number(it.pct) || 0));
          return `<div class="hbar-row">
            <div class="hbar-top">
              <span class="hbar-name">${escapeHtml(shortLabel(it.label))}</span>
              <span class="hbar-val">${it.count}/50 · ${formatPct(it.pct)}%</span>
            </div>
            <div class="hbar-track" aria-hidden="true">
              <i style="width:${pct}%;background:${color};--bar-glow:${color}"></i>
            </div>
          </div>`;
        })
        .join("")}
    </div>`;
  }

  const doughnutLabelPlugin = {
    id: "tesseraDoughnutLabels",
    afterDatasetsDraw(chart) {
      if (chart.config.type !== "doughnut") return;
      const { ctx } = chart;
      const meta = chart.getDatasetMeta(0);
      const ds = chart.data.datasets[0];
      const counts = chart.$tesseraCounts || [];
      ctx.save();
      meta.data.forEach((arc, i) => {
        if (!arc || ds.data[i] == null) return;
        const pos = arc.tooltipPosition();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0,0,0,.28)";
        ctx.shadowBlur = 3;
        ctx.font = "700 12px Be Vietnam Pro, Segoe UI, sans-serif";
        ctx.fillText(`${formatPct(ds.data[i])}%`, pos.x, pos.y - 7);
        ctx.font = "600 10px Be Vietnam Pro, Segoe UI, sans-serif";
        ctx.fillText(`${counts[i]}/50`, pos.x, pos.y + 8);
      });
      ctx.restore();
    },
  };

  function makeDoughnut(canvas, items) {
    const labels = items.map((it) => shortLabel(it.label));
    const data = items.map((it) => it.pct);
    const counts = items.map((it) => it.count);
    const chart = new Chart(canvas.getContext("2d"), {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: items.map((_, i) => PALETTE.doughnut[i % PALETTE.doughnut.length]),
            borderColor: "#ffffff",
            borderWidth: 3,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "56%",
        layout: { padding: 6 },
        animation: { duration: reduceMotion() ? 0 : 800 },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              color: PALETTE.ink,
              boxWidth: 11,
              boxHeight: 11,
              padding: 12,
              font: { size: 11, family: "Be Vietnam Pro, Segoe UI, sans-serif" },
              generateLabels(c) {
                const ds = c.data.datasets[0];
                return c.data.labels.map((lab, i) => ({
                  text: `${lab} · ${counts[i]}/50 · ${formatPct(ds.data[i])}%`,
                  fillStyle: ds.backgroundColor[i],
                  strokeStyle: "#fff",
                  lineWidth: 0,
                  hidden: false,
                  index: i,
                }));
              },
            },
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                const i = ctx.dataIndex;
                return ` ${items[i].label}: ${counts[i]}/50 · ${formatPct(data[i])}%`;
              },
            },
          },
        },
      },
      plugins: [doughnutLabelPlugin],
    });
    chart.$tesseraCounts = counts;
    return chart;
  }

  function renderQuestions(questions) {
    const grid = document.getElementById("questionGrid");
    grid.innerHTML = questions
      .map((q, idx) => {
        const items = itemsOf(q);
        const doughnut = useDoughnut(q);
        const multiNote =
          q.type === "multi"
            ? `<p class="note">${escapeHtml(
                q.note ||
                  "Câu nhiều lựa chọn: tỷ lệ = số người chọn / số người trả lời; tổng tỷ lệ có thể vượt 100%."
              )}</p>`
            : "";
        const viz = doughnut
          ? `<div class="chart-box is-doughnut"><canvas id="chart-${q.id}" aria-label="Biểu đồ ${escapeHtml(q.title)}"></canvas></div>`
          : buildHBarList(items);

        return `
        <article class="glass q-card rise" id="${q.id}" style="--rise-delay:${(0.04 * idx).toFixed(2)}s">
          <div class="q-top">
            <h3>${escapeHtml(q.title)}</h3>
            <span class="tag">${typeLabel(q.type)}</span>
          </div>
          ${viz}
          ${multiNote}
          ${buildStatCards(items)}
          <p class="note insight"><strong>Nhận định:</strong> ${INSIGHTS[q.id]}</p>
        </article>`;
      })
      .join("");

    questions.forEach((q) => {
      if (!useDoughnut(q) || !window.Chart) return;
      const canvas = document.getElementById(`chart-${q.id}`);
      if (canvas) charts.push(makeDoughnut(canvas, itemsOf(q)));
    });

    if (!reduceMotion()) {
      requestAnimationFrame(() => {
        document.querySelectorAll(".hbar-track > i").forEach((el, i) => {
          const w = el.style.width;
          el.style.width = "0";
          setTimeout(() => {
            el.style.width = w;
          }, 60 + i * 40);
        });
      });
    }
  }

  function renderMethod(meta) {
    document.getElementById("methodList").innerHTML = `
      <li><strong>Thời điểm khảo sát:</strong> dữ liệu Google Forms ghi nhận ngày <strong>25/10/2025</strong>.
        Thời điểm này đồng nhất với ngày đưa TESSERA vào thực nghiệm
        (<strong>${meta.experiment.tessera_start}</strong>) và được hiểu như mốc đo hiệu quả trước–sau.</li>
      <li>Mẫu số: <strong>${meta.n_respondents}</strong> phản hồi hợp lệ; mỗi câu đủ ${meta.n_respondents}/${meta.n_respondents}.</li>
      <li>Câu 1–3 (một lựa chọn): tỷ lệ = số người chọn phương án / ${meta.n_respondents}.</li>
      <li>Câu 4–5 (nhiều lựa chọn): tỷ lệ = số người chọn phương án / số người trả lời hợp lệ; tổng tỷ lệ có thể vượt 100%.</li>
      <li>Giao diện công khai chỉ công bố thống kê tổng hợp; dữ liệu gốc được lưu nội bộ để đối chiếu khi thẩm định.</li>
    `;
  }

  function renderSource(meta) {
    const forms = document.getElementById("linkForms");
    if (FORMS_VIEW_URL) {
      forms.href = FORMS_VIEW_URL;
      forms.removeAttribute("aria-disabled");
    } else {
      forms.setAttribute("aria-disabled", "true");
      forms.href = "#";
      forms.title = "Chờ URL minh chứng Google Forms hợp lệ";
      forms.textContent = "Minh chứng Google Forms (chờ URL hợp lệ)";
    }

    document.getElementById("sourceNote").textContent =
      "Nguồn số liệu: khảo sát Google Forms về thực trạng ứng dụng CNTT trong kiểm tra, đánh giá. " +
      "Dashboard, biểu đồ tĩnh và báo cáo PDF dùng chung một bộ thống kê tổng hợp đã kiểm chứng. " +
      meta.privacy;

    document.getElementById("versionLine").textContent =
      `${meta.product} · Bản V6.2 · Viền đồng thau + Breathing Glow · ${meta.author} · ${meta.school}`;
  }

  function setupFxToggle() {
    const btn = document.getElementById("fxToggle");
    if (!btn) return;
    const key = "tessera-eh-fx";
    const apply = (off) => {
      document.body.classList.toggle("fx-off", off);
      btn.setAttribute("aria-pressed", off ? "true" : "false");
      btn.textContent = off ? "○ Hiệu ứng tắt" : "✦ Hiệu ứng";
      btn.title = off ? "Bật hiệu ứng phát sáng" : "Tắt hiệu ứng phát sáng";
      try {
        localStorage.setItem(key, off ? "0" : "1");
      } catch (_) {}
    };
    let saved = null;
    try {
      saved = localStorage.getItem(key);
    } catch (_) {}
    apply(saved === "0" || (saved == null && reduceMotion()));
    btn.addEventListener("click", () => {
      apply(!document.body.classList.contains("fx-off"));
    });
  }

  function setupNav() {
    const links = [...document.querySelectorAll(".nav-inner a")];
    const map = links
      .map((a) => {
        const id = a.getAttribute("href").slice(1);
        return { a, el: document.getElementById(id) };
      })
      .filter((x) => x.el);

    links.forEach((a) => {
      a.addEventListener("click", (ev) => {
        const id = a.getAttribute("href").slice(1);
        const el = document.getElementById(id);
        if (!el) return;
        ev.preventDefault();
        history.replaceState(null, "", "#" + id);
        el.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
      });
    });

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const id = en.target.id;
          links.forEach((a) =>
            a.classList.toggle("active", a.getAttribute("href") === "#" + id)
          );
        });
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: 0.01 }
    );
    map.forEach(({ el }) => io.observe(el));
  }

  async function main() {
    try {
      const stats = await loadStats();
      renderMeta(stats.meta);
      renderPulse(stats.highlights);
      renderOverview(stats.meta);
      renderQuestions(stats.questions);
      renderMethod(stats.meta);
      renderSource(stats.meta);
      setupFxToggle();
      setupNav();
    } catch (err) {
      console.error(err);
      document.getElementById("questionGrid").innerHTML =
        `<div class="glass q-card"><p class="note">Không tải được dữ liệu thống kê. Kiểm tra file <code>data/stats.json</code>.</p></div>`;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main);
  } else {
    main();
  }
})();
