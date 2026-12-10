'use strict';
// Data source selection, refresh and rendering coordination.
let sourceMode = location.protocol === 'file:' ? 'manual' : 'server', manualFile = null, busy = false;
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
function accept(raw, name, file = null) {
    const parsed = parse(raw);
    if (file) {
        manualFile = file;
        sourceMode = 'manual';
    }
    state = parsed;
    today = getToday();
    obsPage = 0;
    clearError();
    sourceStatus(`<strong>${E(name)}</strong> · Revision ${E(state.revision)} · 最後學習 ${E(dateFmt(state.calendar?.last_session_date))}`);
    renderAll();
}
async function refresh() {
    if (busy)
        return;
    busy = true;
    try {
        if (sourceMode === 'manual' && manualFile) {
            accept(await manualFile.text(), manualFile.name);
        }
        else if (location.protocol === 'file:') {
            sourceStatus('本機檔案模式：請選擇進度檔，或以 start.bat 啟動。', true);
            if (!state)
                renderAll();
        }
        else {
            let r = await fetch('./mvj-progress.md', { cache: 'no-store' });
            if (!r.ok)
                throw Error(r.status === 404 ? '尚未放入 mvj-progress.md' : '進度檔讀取失敗（HTTP ' + r.status + '）');
            accept(await r.text(), 'mvj-progress.md');
        }
    }
    catch (e) {
        sourceStatus(E(e.message) + ' · 尚未更新', true);
        if (state)
            showError(e.message + '。保留上一次成功載入的資料。');
        else {
            renderAll();
            if (!e.message.startsWith('尚未放入'))
                showError(e.message);
        }
    }
    finally {
        busy = false;
    }
}
function reloadSource() {
    if (location.protocol === 'file:')
        $('file').click();
    else {
        sourceMode = 'server';
        refresh();
    }
}
$('choose').onclick = () => $('file').click();
$('reload').onclick = reloadSource;
$('header-reload').onclick = reloadSource;
document.querySelector('[data-import-source]').onclick = () => $('file').click();
$('file').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f)
        return;
    try {
        const raw = await f.text();
        accept(raw, f.name, f);
    }
    catch (err) {
        showError(err.message + '。原有資料未變更。');
    }
    finally {
        e.target.value = '';
    }
};
function renderAll() {
    today = getToday();
    $('welcome').classList.toggle('hidden', !!state);
    document.querySelectorAll('[data-requires-state]').forEach(el => el.disabled = !state);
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
