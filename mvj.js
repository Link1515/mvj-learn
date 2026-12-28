'use strict';
// Data source selection, refresh and rendering coordination.
const progressFileName = 'mvj-progress.json';
let loadedProgress = null, loadRequest = 0, loadPending = true;
function sourceStatus(text, warn = false) {
    $('source').innerHTML = `<span class="dot ${warn ? 'warn' : ''}"></span>${text}`;
}
function showError(msg) {
    $('error').textContent = msg;
    $('error').classList.remove('hidden');
}
function clearError() {
    $('error').classList.add('hidden');
}
function beginLoad() {
    const request = ++loadRequest;
    loadPending = true;
    clearError();
    $('welcome').classList.add('hidden');
    if (!state)
        sourceStatus('正在讀取進度檔…');
    return request;
}
function finishLoad(request) {
    if (request !== loadRequest)
        return;
    loadPending = false;
    renderAll();
}
function accept(raw, blob, name, kind) {
    const parsed = parse(raw);
    loadedProgress = { name, blob, kind };
    state = parsed;
    today = getToday();
    obsPage = 0;
    sourceStatus(`<strong>${E(name)}</strong> · Revision ${E(state.revision)} · 最後學習 ${E(dateFmt(state.calendar?.last_session_date))}`);
}
async function refresh() {
    if (location.protocol === 'file:') {
        sourceStatus('本機檔案模式：請選擇進度檔。', true);
        finishLoad(loadRequest);
        return;
    }
    const request = beginLoad();
    try {
        const r = await fetch('./' + progressFileName, { cache: 'no-store' });
        if (!r.ok)
            throw Error(r.status === 404 ? '尚未放入 ' + progressFileName : '進度檔讀取失敗（HTTP ' + r.status + '）');
        const blob = await r.blob();
        const raw = await blob.text();
        if (request === loadRequest)
            accept(raw, blob, progressFileName, 'server');
    }
    catch (e) {
        if (request !== loadRequest)
            return;
        sourceStatus(E(e.message) + ' · 尚未更新', true);
        if (state)
            showError(e.message + '。保留上一次成功載入的資料。');
        else if (!e.message.startsWith('尚未放入'))
            showError(e.message);
    }
    finally {
        finishLoad(request);
    }
}
function reloadSource() {
    if (location.protocol === 'file:')
        $('file').click();
    else
        refresh();
}
$('choose').onclick = () => $('file').click();
$('reload').onclick = reloadSource;
$('header-reload').onclick = reloadSource;
document.querySelector('[data-import-source]').onclick = () => $('file').click();
$('file').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f)
        return;
    const request = beginLoad();
    e.target.value = '';
    try {
        const raw = await f.text();
        if (request === loadRequest)
            accept(raw, f, f.name, 'manual');
    }
    catch (err) {
        if (request !== loadRequest)
            return;
        if (!state)
            sourceStatus(E(err.message), true);
        showError(state ? err.message + ' 保留上一次成功載入的資料。' : err.message);
    }
    finally {
        finishLoad(request);
    }
};
function renderAll() {
    today = getToday();
    $('welcome').classList.toggle('hidden', loadPending || !!state);
    document.querySelectorAll('[data-requires-state]').forEach(el => el.disabled = !state);
    if (loadPending && !state)
        return;
    if (state) {
        populateSelect('obs-mode', [...new Set(observations().map(o => o.mode || 'unknown'))], '全部媒介', label);
        populateSelect('obs-date', [...new Set(observations().map(o => o.date || 'unknown'))].sort().reverse(), '全部日期', v => v === 'unknown' ? '日期未知' : v);
        renderReviews();
        renderTasks();
        renderDimensions();
        renderWords();
        renderObservations();
        renderNotes();
        renderOutcomes();
    }
    document.dispatchEvent(new Event('mvj-data'));
}
