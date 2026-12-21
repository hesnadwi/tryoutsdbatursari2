const STORAGE_KEY_PACKAGES = "cbt_tka_packages_v1";
const STORAGE_KEY_RESULTS = "cbt_tka_results_v1";
const STORAGE_KEY_SETTINGS = "cbt_tka_settings_v1";

let state = {
  packages: [],
  results: [],
  settings: {
    schoolName: "SD NEGERI HARAPAN BANGSA",
    schoolYear: "Tahun Pelajaran 2026/2027",
    logo: "",
    kkm: 75,
    totalStudents: 32
  },
  session: null, // current student exam session
  timerInterval: null,
  charts: []
};

function initApp() {
  if (window.CloudDB) window.CloudDB.init();

  const savedPkgs = localStorage.getItem(STORAGE_KEY_PACKAGES);
  state.packages = savedPkgs ? JSON.parse(savedPkgs) : structuredClone(window.DEFAULT_PACKAGES);

  const savedRes = localStorage.getItem(STORAGE_KEY_RESULTS);
  state.results = savedRes ? JSON.parse(savedRes) : [];

  const savedSet = localStorage.getItem(STORAGE_KEY_SETTINGS);
  if (savedSet) state.settings = { ...state.settings, ...JSON.parse(savedSet) };

  applySchoolSettings();
  populatePackageDropdown();

  document.getElementById("stuSubject").addEventListener("change", populatePackageDropdown);
  document.getElementById("studentLoginForm").addEventListener("submit", handleStudentLogin);
  document.getElementById("teacherLoginForm").addEventListener("submit", handleTeacherLogin);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY_PACKAGES, JSON.stringify(state.packages));
  localStorage.setItem(STORAGE_KEY_RESULTS, JSON.stringify(state.results));
  localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(state.settings));
}

function applySchoolSettings() {
  document.getElementById("headerSchoolName").textContent = state.settings.schoolName;
  document.getElementById("headerSchoolYear").textContent = state.settings.schoolYear;
  if (state.settings.logo) {
    document.getElementById("headerLogo").src = state.settings.logo;
    document.getElementById("homeLogo").src = state.settings.logo;
  }
}

function showView(viewName) {
  const views = ["home", "studentLogin", "exam", "result", "teacherLogin", "teacher"];
  views.forEach(v => document.getElementById("view-" + v).classList.add("hidden"));
  document.getElementById("view-" + viewName).classList.remove("hidden");
  if (viewName !== "exam" && state.timerInterval) {
    clearInterval(state.timerInterval);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function populatePackageDropdown() {
  const subj = document.getElementById("stuSubject").value;
  const sel = document.getElementById("stuPackage");
  sel.innerHTML = "";
  state.packages
    .filter(p => p.subject === subj)
    .forEach(p => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} ${p.active ? "" : "(Nonaktif)"}`;
      sel.appendChild(opt);
    });
}

function handleStudentLogin(e) {
  e.preventDefault();
  const errBox = document.getElementById("stuLoginError");
  errBox.classList.add("hidden");

  const name = document.getElementById("stuName").value.trim();
  const absen = document.getElementById("stuAbsen").value.trim();
  const kelas = document.getElementById("stuClass").value.trim();
  const pkgId = document.getElementById("stuPackage").value;
  const token = document.getElementById("stuToken").value.trim().toUpperCase();

  const pkg = state.packages.find(p => p.id === pkgId);
  if (!pkg || !pkg.active) {
    errBox.textContent = "Paket soal belum diaktifkan oleh guru.";
    errBox.classList.remove("hidden");
    return;
  }
  if (pkg.token.toUpperCase() !== token) {
    errBox.textContent = "Token ujian salah! Silakan periksa kembali token dari guru.";
    errBox.classList.remove("hidden");
    return;
  }

  state.session = {
    studentName: name,
    absen,
    kelas,
    pkgId: pkg.id,
    subject: pkg.subject,
    packageName: pkg.name,
    startTime: Date.now(),
    remainingSec: (pkg.duration || 75) * 60,
    currentIndex: 0,
    answers: {},
    doubts: {},
    submitted: false
  };

  startExamUI();
}

function startExamUI() {
  showView("exam");
  document.getElementById("examStudentInfo").textContent = `${state.session.studentName} | No. ${state.session.absen} | Kelas ${state.session.kelas}`;
  document.getElementById("examPackageInfo").textContent = `${state.session.subject} — ${state.session.packageName}`;
  renderQuestion();
  renderPalette();
  startTimer();
}

function startTimer() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  updateTimerDisplay();
  state.timerInterval = setInterval(() => {
    state.session.remainingSec--;
    updateTimerDisplay();
    if (state.session.remainingSec <= 0) {
      clearInterval(state.timerInterval);
      alert("Waktu ujian telah habis! Jawaban Anda disimpan otomatis.");
      submitExam();
    }
  }, 1000);
}

function updateTimerDisplay() {
  const s = Math.max(0, state.session.remainingSec);
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  document.getElementById("examTimer").textContent = `${m}:${sec}`;
}

function getCurrentPkg() {
  return state.packages.find(p => p.id === state.session.pkgId);
}

function renderQuestion() {
  const pkg = getCurrentPkg();
  const q = pkg.questions[state.session.currentIndex];
  document.getElementById("examQNumberBadge").textContent = `Soal ${state.session.currentIndex + 1} / ${pkg.questions.length}`;
  const typeMap = { PG: "Pilihan Ganda", PGK: "Pilihan Ganda Kompleks (Bisa > 1)", BS: "Benar / Salah" };
  document.getElementById("examQTypeBadge").textContent = typeMap[q.type] || q.type;
  document.getElementById("examStimulus").innerHTML = q.stimulus || "";
  document.getElementById("examQText").textContent = q.text;

  const optContainer = document.getElementById("examOptions");
  optContainer.innerHTML = "";
  const curAns = state.session.answers[q.id];

  q.options.forEach((optText, idx) => {
    const label = document.createElement("label");
    const isChecked = q.type === "PGK"
      ? Array.isArray(curAns) && curAns.includes(idx)
      : curAns === idx;
    label.className = "option-label" + (isChecked ? " selected" : "");

    const input = document.createElement("input");
    input.type = q.type === "PGK" ? "checkbox" : "radio";
    input.name = "q_option";
    input.checked = isChecked;
    input.className = "mt-1 w-4 h-4 accent-blue-700";
    input.addEventListener("change", () => {
      if (q.type === "PGK") {
        let arr = Array.isArray(state.session.answers[q.id]) ? [...state.session.answers[q.id]] : [];
        if (input.checked && !arr.includes(idx)) arr.push(idx);
        if (!input.checked) arr = arr.filter(x => x !== idx);
        state.session.answers[q.id] = arr.sort();
      } else {
        state.session.answers[q.id] = idx;
      }
      renderQuestion();
      renderPalette();
    });

    const span = document.createElement("span");
    span.className = "text-sm md:text-base text-slate-800";
    span.textContent = q.type === "BS" ? optText : `${String.fromCharCode(65 + idx)}. ${optText}`;

    label.appendChild(input);
    label.appendChild(span);
    optContainer.appendChild(label);
  });

  const btnNext = document.getElementById("btnNextQuestion");
  btnNext.textContent = state.session.currentIndex === pkg.questions.length - 1 ? "SELESAI" : "SELANJUTNYA";
}

function renderPalette() {
  const pkg = getCurrentPkg();
  const pal = document.getElementById("examPalette");
  pal.innerHTML = "";
  pkg.questions.forEach((q, idx) => {
    const btn = document.createElement("button");
    btn.textContent = idx + 1;
    const ans = state.session.answers[q.id];
    const hasAns = q.type === "PGK" ? Array.isArray(ans) && ans.length > 0 : ans !== undefined;
    let cls = "q-num-btn ";
    if (state.session.doubts[q.id]) cls += "q-num-doubt";
    else if (hasAns) cls += "q-num-answered";
    else cls += "q-num-unanswered";
    if (idx === state.session.currentIndex) cls += " q-num-active";
    btn.className = cls;
    btn.onclick = () => {
      state.session.currentIndex = idx;
      renderQuestion();
      renderPalette();
    };
    pal.appendChild(btn);
  });
}

function prevQuestion() {
  if (state.session.currentIndex > 0) {
    state.session.currentIndex--;
    renderQuestion();
    renderPalette();
  }
}

function nextQuestion() {
  const pkg = getCurrentPkg();
  if (state.session.currentIndex < pkg.questions.length - 1) {
    state.session.currentIndex++;
    renderQuestion();
    renderPalette();
  } else {
    openFinishModal();
  }
}

function toggleDoubt() {
  const pkg = getCurrentPkg();
  const q = pkg.questions[state.session.currentIndex];
  state.session.doubts[q.id] = !state.session.doubts[q.id];
  renderPalette();
}

function openFinishModal() {
  const pkg = getCurrentPkg();
  let answered = 0;
  pkg.questions.forEach(q => {
    const ans = state.session.answers[q.id];
    const hasAns = q.type === "PGK" ? Array.isArray(ans) && ans.length > 0 : ans !== undefined;
    if (hasAns) answered++;
  });
  document.getElementById("finishSummaryText").textContent =
    `Anda telah menjawab ${answered} dari ${pkg.questions.length} soal.`;
  document.getElementById("finishModal").classList.remove("hidden");
}

function closeFinishModal() {
  document.getElementById("finishModal").classList.add("hidden");
}

async function submitExam() {
  if (!state.session || state.session.submitted) return;
  state.session.submitted = true;
  closeFinishModal();
  if (state.timerInterval) clearInterval(state.timerInterval);

  const pkg = getCurrentPkg();
  let correct = 0, wrong = 0, empty = 0;
  const details = [];

  pkg.questions.forEach(q => {
    const ans = state.session.answers[q.id];
    const hasAns = q.type === "PGK" ? Array.isArray(ans) && ans.length > 0 : ans !== undefined;
    let isCorrect = false;
    if (!hasAns) {
      empty++;
    } else if (q.type === "PGK") {
      const sortedA = [...ans].sort().join(",");
      const sortedK = [...q.answer].sort().join(",");
      isCorrect = sortedA === sortedK;
      if (isCorrect) correct++; else wrong++;
    } else {
      isCorrect = ans === q.answer;
      if (isCorrect) correct++; else wrong++;
    }
    details.push({ qid: q.id, number: q.number, materi: q.materi, userAns: ans ?? null, key: q.answer, isCorrect });
  });

  const score = Math.round((correct / pkg.questions.length) * 100);
  const elapsedSec = Math.max(1, Math.round((Date.now() - state.session.startTime) / 1000));
  const durationText = `${Math.floor(elapsedSec / 60)}m ${elapsedSec % 60}d`;

  const result = {
    id: "RES-" + Date.now(),
    name: state.session.studentName,
    absen: state.session.absen,
    kelas: state.session.kelas,
    subject: pkg.subject,
    packageId: pkg.id,
    packageName: pkg.name,
    score,
    correct,
    wrong,
    empty,
    duration: durationText,
    date: new Date().toLocaleString("id-ID"),
    details
  };

  state.results.unshift(result);
  saveState();
  if (window.CloudDB) await window.CloudDB.saveResult(result);

  document.getElementById("resScore").textContent = score;
  document.getElementById("resCorrect").textContent = correct;
  document.getElementById("resWrong").textContent = wrong;
  document.getElementById("resEmpty").textContent = empty;
  document.getElementById("resMeta").textContent = `${result.name} • ${result.subject} (${result.packageName}) • Waktu: ${durationText}`;

  const discEl = document.getElementById("studentDiscussionContainer");
  if (pkg.showDiscussion) {
    discEl.classList.remove("hidden");
    discEl.innerHTML = `<h3 class="font-bold text-blue-800 mb-3">Pembahasan Soal</h3>` +
      pkg.questions.map(q => `<div class="p-3 mb-2 bg-slate-50 rounded-xl text-sm"><strong>No ${q.number}:</strong> ${q.explanation}</div>`).join("");
  } else {
    discEl.classList.add("hidden");
  }

  showView("result");
}

function handleTeacherLogin(e) {
  e.preventDefault();
  const u = document.getElementById("tUser").value.trim();
  const p = document.getElementById("tPass").value.trim();
  const err = document.getElementById("tLoginError");
  if (u === "guru" && p === "admin123") {
    err.classList.add("hidden");
    showView("teacher");
    switchTeacherTab("overview");
  } else {
    err.textContent = "Username atau password guru salah!";
    err.classList.remove("hidden");
  }
}

function destroyCharts() {
  state.charts.forEach(c => c.destroy());
  state.charts = [];
}

function switchTeacherTab(tab) {
  destroyCharts();
  document.querySelectorAll(".sidebar-link").forEach(b => b.classList.remove("active"));
  const activeBtn = document.getElementById("tab-" + tab);
  if (activeBtn) activeBtn.classList.add("active");

  const container = document.getElementById("teacherTabContent");
  if (tab === "overview") renderOverview(container);
  if (tab === "packages") renderPackages(container);
  if (tab === "tokens") renderTokens(container);
  if (tab === "results") renderResults(container);
  if (tab === "analysis") renderAnalysis(container);
  if (tab === "discussion") renderDiscussion(container);
  if (tab === "settings") renderSettings(container);
}

function renderOverview(container) {
  const uniqueStudents = new Set(state.results.map(r => r.name.toLowerCase())).size;
  const totalStudents = state.settings.totalStudents || 32;
  const mtk = state.results.filter(r => r.subject === "Matematika");
  const bin = state.results.filter(r => r.subject === "Bahasa Indonesia");
  const avg = arr => arr.length ? Math.round(arr.reduce((a, b) => a + b.score, 0) / arr.length) : 0;
  const scores = state.results.map(r => r.score);
  const maxScore = scores.length ? Math.max(...scores) : 0;
  const minScore = scores.length ? Math.min(...scores) : 0;

  container.innerHTML = `
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Total Siswa</div><div class="text-2xl font-extrabold text-blue-700">${totalStudents}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Sudah Ujian</div><div class="text-2xl font-extrabold text-green-600">${uniqueStudents}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Belum Ujian</div><div class="text-2xl font-extrabold text-amber-500">${Math.max(0, totalStudents - uniqueStudents)}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Ujian Selesai</div><div class="text-2xl font-extrabold text-slate-800">${state.results.length}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Rata-rata MTK</div><div class="text-2xl font-extrabold text-blue-700">${avg(mtk)}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Rata-rata B. Indo</div><div class="text-2xl font-extrabold text-emerald-600">${avg(bin)}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Nilai Tertinggi</div><div class="text-2xl font-extrabold text-green-700">${maxScore}</div></div>
      <div class="card-modern p-4"><div class="text-xs text-slate-500 font-bold">Nilai Terendah</div><div class="text-2xl font-extrabold text-red-600">${minScore}</div></div>
    </div>
    <div class="card-modern p-5">
      <h3 class="font-extrabold text-slate-800 mb-3">Grafik Rata-rata Mata Pelajaran</h3>
      <canvas id="overviewChart" height="100"></canvas>
    </div>
  `;

  const ctx = document.getElementById("overviewChart");
  if (ctx && window.Chart) {
    state.charts.push(new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Matematika", "Bahasa Indonesia"],
        datasets: [{
          label: "Rata-rata Nilai",
          data: [avg(mtk), avg(bin)],
          backgroundColor: ["#2563eb", "#16a34a"],
          borderRadius: 8
        }]
      },
      options: { scales: { y: { beginAtZero: true, max: 100 } } }
    }));
  }
}

function renderPackages(container) {
  container.innerHTML = `
    <div class="card-modern p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 class="text-lg font-extrabold text-blue-800">Manajemen Paket Soal</h3>
      </div>
      <div class="space-y-3">
        ${state.packages.map(p => `
          <div class="border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
            <div>
              <div class="font-bold text-slate-900">${p.name} <span class="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-700">${p.subject}</span></div>
              <div class="text-xs text-slate-600">${p.questions.length} Soal • Durasi ${p.duration} menit • Status: <strong>${p.active ? "Aktif" : "Nonaktif"}</strong></div>
            </div>
            <div class="flex gap-2">
              <button onclick="togglePackageActive('${p.id}')" class="px-3 py-1.5 rounded-lg text-xs font-bold ${p.active ? 'bg-amber-400 text-slate-900' : 'bg-green-600 text-white'}">${p.active ? "Nonaktifkan" : "Aktifkan"}</button>
              <button onclick="toggleDiscussion('${p.id}')" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white">Pembahasan: ${p.showDiscussion ? "ON" : "OFF"}</button>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function togglePackageActive(id) {
  const pkg = state.packages.find(p => p.id === id);
  if (pkg) { pkg.active = !pkg.active; saveState(); populatePackageDropdown(); switchTeacherTab("packages"); }
}

function toggleDiscussion(id) {
  const pkg = state.packages.find(p => p.id === id);
  if (pkg) { pkg.showDiscussion = !pkg.showDiscussion; saveState(); switchTeacherTab("packages"); }
}

function renderTokens(container) {
  container.innerHTML = `
    <div class="card-modern p-5">
      <h3 class="text-lg font-extrabold text-blue-800 mb-4">Manajemen Token Ujian</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${state.packages.map(p => `
          <div class="border rounded-xl p-4 bg-white">
            <div class="font-bold text-slate-800">${p.name}</div>
            <div class="flex items-center gap-2 mt-2">
              <input id="tok-${p.id}" value="${p.token}" class="border rounded-lg px-3 py-1.5 font-mono font-bold uppercase w-36" />
              <button onclick="updateToken('${p.id}')" class="btn-primary text-xs py-2 px-3">Simpan</button>
              <button onclick="randomizeToken('${p.id}')" class="btn-warning text-xs py-2 px-3">Acak</button>
            </div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function updateToken(id) {
  const pkg = state.packages.find(p => p.id === id);
  const val = document.getElementById("tok-" + id).value.trim().toUpperCase();
  if (pkg && val) { pkg.token = val; saveState(); alert("Token diperbarui: " + val); }
}

function randomizeToken(id) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let t = "";
  for (let i = 0; i < 6; i++) t += chars[Math.floor(Math.random() * chars.length)];
  document.getElementById("tok-" + id).value = t;
  updateToken(id);
}

function renderResults(container) {
  container.innerHTML = `
    <div class="card-modern p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-4 no-print">
        <h3 class="text-lg font-extrabold text-blue-800">Data Hasil Ujian</h3>
        <div class="flex gap-2">
          <button onclick="exportExcel()" class="btn-success text-xs py-2 px-3">Unduh Excel</button>
          <button onclick="exportPDF()" class="btn-danger text-xs py-2 px-3">Unduh PDF</button>
          <button onclick="window.print()" class="btn-primary text-xs py-2 px-3">Cetak</button>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm border-collapse">
          <thead>
            <tr class="bg-blue-50 text-left">
              <th class="p-2 border">No</th><th class="p-2 border">Nama</th><th class="p-2 border">Absen</th>
              <th class="p-2 border">Kelas</th><th class="p-2 border">Mapel</th><th class="p-2 border">Paket</th>
              <th class="p-2 border">Nilai</th><th class="p-2 border">B/S/K</th><th class="p-2 border">Waktu</th>
              <th class="p-2 border no-print">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${state.results.length ? state.results.map((r, i) => `
              <tr class="hover:bg-slate-50">
                <td class="p-2 border">${i + 1}</td>
                <td class="p-2 border font-semibold">${r.name}</td>
                <td class="p-2 border">${r.absen}</td>
                <td class="p-2 border">${r.kelas}</td>
                <td class="p-2 border">${r.subject}</td>
                <td class="p-2 border">${r.packageName}</td>
                <td class="p-2 border font-extrabold text-blue-700">${r.score}</td>
                <td class="p-2 border">${r.correct}/${r.wrong}/${r.empty}</td>
                <td class="p-2 border">${r.duration}</td>
                <td class="p-2 border no-print"><button onclick="deleteResult('${r.id}')" class="text-xs text-red-600 font-bold">Hapus</button></td>
              </tr>
            `).join("") : `<tr><td colspan="10" class="p-6 text-center text-slate-500">Belum ada data hasil ujian.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function deleteResult(id) {
  if (confirm("Yakin ingin menghapus data hasil ujian ini?")) {
    state.results = state.results.filter(r => r.id !== id);
    saveState();
    if (window.CloudDB) window.CloudDB.deleteResult(id);
    switchTeacherTab("results");
  }
}

function renderAnalysis(container) {
  const kkm = state.settings.kkm || 75;
  const tuntas = state.results.filter(r => r.score >= kkm).length;
  const pct = state.results.length ? Math.round((tuntas / state.results.length) * 100) : 0;

  container.innerHTML = `
    <div class="card-modern p-5">
      <h3 class="text-lg font-extrabold text-blue-800 mb-3">Analisis Hasil TKA (KKM: ${kkm})</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
        <div class="bg-green-50 p-4 rounded-xl"><div class="text-xs font-bold text-green-700">Ketuntasan Klasikal</div><div class="text-3xl font-extrabold text-green-800">${pct}%</div></div>
        <div class="bg-blue-50 p-4 rounded-xl"><div class="text-xs font-bold text-blue-700">Peserta Tuntas</div><div class="text-3xl font-extrabold text-blue-800">${tuntas}</div></div>
        <div class="bg-red-50 p-4 rounded-xl"><div class="text-xs font-bold text-red-700">Perlu Remedial</div><div class="text-3xl font-extrabold text-red-800">${state.results.length - tuntas}</div></div>
      </div>
      <p class="text-sm text-slate-600">Gunakan data ketuntasan ini untuk menentukan program remedial bagi siswa di bawah KKM dan pengayaan bagi siswa di atas KKM.</p>
    </div>
  `;
}

function renderDiscussion(container) {
  const pkg = state.packages[0];
  container.innerHTML = `
    <div class="card-modern p-5">
      <h3 class="text-lg font-extrabold text-blue-800 mb-3">Pembahasan Soal (${pkg.name})</h3>
      <div class="space-y-3 max-h-[500px] overflow-y-auto pr-2">
        ${pkg.questions.map(q => `
          <div class="p-3 border rounded-xl bg-slate-50 text-sm">
            <div class="font-bold text-blue-800">No. ${q.number} — ${q.materi} (${q.level} / ${q.difficulty})</div>
            <div class="my-1">${q.text}</div>
            <div class="text-xs text-green-700 font-semibold">Pembahasan: ${q.explanation}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderSettings(container) {
  container.innerHTML = `
    <div class="card-modern p-5 max-w-xl">
      <h3 class="text-lg font-extrabold text-blue-800 mb-4">Pengaturan Sekolah</h3>
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-bold mb-1">Nama Sekolah</label>
          <input id="setSchoolName" value="${state.settings.schoolName}" class="w-full border rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block text-sm font-bold mb-1">Tahun Pelajaran</label>
          <input id="setSchoolYear" value="${state.settings.schoolYear}" class="w-full border rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block text-sm font-bold mb-1">KKM Ketuntasan</label>
          <input id="setKkm" type="number" value="${state.settings.kkm}" class="w-full border rounded-xl px-3 py-2" />
        </div>
        <div>
          <label class="block text-sm font-bold mb-1">Logo Sekolah (Upload Gambar)</label>
          <input id="setLogoFile" type="file" accept="image/*" class="w-full text-sm" />
        </div>
        <button onclick="saveSchoolSettings()" class="btn-primary">Simpan Pengaturan</button>
      </div>
    </div>
  `;
}

function saveSchoolSettings() {
  state.settings.schoolName = document.getElementById("setSchoolName").value.trim() || state.settings.schoolName;
  state.settings.schoolYear = document.getElementById("setSchoolYear").value.trim() || state.settings.schoolYear;
  state.settings.kkm = parseInt(document.getElementById("setKkm").value) || 75;
  const fileInput = document.getElementById("setLogoFile");
  if (fileInput.files && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = ev => {
      state.settings.logo = ev.target.result;
      saveState();
      applySchoolSettings();
      alert("Pengaturan dan logo sekolah disimpan!");
    };
    reader.readAsDataURL(fileInput.files[0]);
  } else {
    saveState();
    applySchoolSettings();
    alert("Pengaturan sekolah disimpan!");
  }
}

function exportExcel() {
  if (!window.XLSX) return alert("Library Excel belum dimuat.");
  const rows = state.results.map((r, i) => ({
    No: i + 1, Nama: r.name, Absen: r.absen, Kelas: r.kelas,
    Mapel: r.subject, Paket: r.packageName, Nilai: r.score,
    Benar: r.correct, Salah: r.wrong, Kosong: r.empty,
    Waktu: r.duration, Tanggal: r.date
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Hasil_TKA");
  XLSX.writeFile(wb, "Hasil_CBT_TKA_Kelas6.xlsx");
}

function exportPDF() {
  if (!window.jspdf) return alert("Library PDF belum dimuat.");
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.text("LAPORAN HASIL CBT TKA KELAS 6 SD", 14, 15);
  doc.autoTable({
    startY: 22,
    head: [["No", "Nama", "Kelas", "Mapel", "Paket", "Nilai", "B/S/K"]],
    body: state.results.map((r, i) => [i + 1, r.name, r.kelas, r.subject, r.packageName, r.score, `${r.correct}/${r.wrong}/${r.empty}`])
  });
  doc.save("Laporan_CBT_TKA_Kelas6.pdf");
}

window.addEventListener("DOMContentLoaded", initApp);
