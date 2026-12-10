'use strict';
// Read-only presentation; previous hibi-journal-v1 storage is deliberately left untouched.
const noData = () => '<div class="empty-state"><h3>尚未載入進度</h3><p>載入 MVJ_STATE 後即可查看真實學習證據。</p><button data-import-source>選擇進度檔</button></div>';
const modeLevel = v => v == null ? '未測' : 'L' + v;
function openResources() {
    const d = $('log-dialog');
    if (!d.open)
        d.showModal();
    document.dispatchEvent(new Event('mvj-resources-open'));
    $('close-log').focus();
}
$('start-learning').onclick = openResources;
$('close-log').onclick = () => $('log-dialog').close();
$('log-dialog').addEventListener('click', e => {
    if (e.target === $('log-dialog'))
        $('log-dialog').close();
});
$('log-dialog').addEventListener('close', () => $('start-learning').focus());
const pages = ['today', 'journal', 'journey', 'achievements', 'settings'];
function route() {
    const page = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';
    document.querySelectorAll('.screen').forEach(el => el.hidden = el.id !== 'screen-' + page);
    document.querySelectorAll('.navitem').forEach(el => {
        if (el.dataset.page === page)
            el.setAttribute('aria-current', 'page');
        else
            el.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
}
function go(page) {
    if (!pages.includes(page))
        return;
    if (location.hash === '#' + page)
        route();
    else
        location.hash = page;
}
window.addEventListener('hashchange', route);
function renderToday() {
    const date = getToday();
    $('header-date').textContent = date.replaceAll('-', ' / ');
    if (!state) {
        $('today-heading').textContent = '準備好開始學習了嗎？';
        $('today-status').innerHTML = '<p>下載指南與進度檔，在 LLM 家教中繼續學習。</p>';
        $('today-reviews').innerHTML = empty('載入進度後顯示待複習項目');
        $('next-recommend').innerHTML = noData();
        $('today-ability').innerHTML = empty('能力尚未載入');
        return;
    }
    const active = arr(state.totals?.active_dates).filter(validDate), reliable = state.calendar?.date_confidence !== 'unknown', done = reliable && active.includes(date);
    $('today-heading').textContent = state.in_progress ? '繼續尚未完成的任務' : done ? '今天已有學習紀錄' : '今天，繼續你的日語旅程。';
    $('today-status').innerHTML = `<p>${state.in_progress ? '家教可從上次暫停的步驟接續。' : done ? '可以繼續到期複習，也可以安心休息。' : '以少量到期複習或一個 Can-do 任務開始。'}</p><small>最新進度：${E(dateFmt(state.calendar?.last_session_date))} · Rev. ${E(state.revision)}</small>`;
    const due = dueReviews();
    $('today-reviews').innerHTML = `<div class="big-number">${due.length}<small> 項</small></div><p class="muted">${due.length ? '挑少量高價值項目，不必一次完成。' : '目前沒有已知到期項目。'}</p>${due.slice(0, 3).map(r => `<div class="review-preview"><strong lang="ja">${E(targetName(r.target_id))}</strong><small>${E(label(r.dimension))} · ${E(label(r.mode))}</small></div>`).join('')}`;
    const n = state.next_action, ip = state.in_progress;
    $('next-recommend').innerHTML = ip ? `<div class="surface next-copy"><span class="kicker">RESUME / 待續</span><h3>${E(ip.task_id)} · ${E(taskName(ip.task_id))}</h3><p>${E(label(ip.mode))} · ${E(ip.stage || '階段未定')}</p>${arr(ip.remaining_steps).length ? `<ul>${arr(ip.remaining_steps).map(x => `<li>${E(x)}</li>`).join('')}</ul>` : ''}<p class="hint">依家教紀錄接續；若媒介不相容，先做相容複習。</p></div>` : n ? `<div class="surface next-copy"><span class="kicker">${E(n.task_id || 'NEXT')} / ${E(label(n.target_dimension))}</span><h3>${E(taskName(n.task_id))}</h3><p>${E(n.activity || '尚無具體活動')}</p><p class="hint">${E(n.reason || '')}</p><small>${E(n.due_date || (n.due_day != null ? '學習日 ' + n.due_day : '日期未定'))}</small></div>` : empty('家教尚未安排下一步。開始學習後由家教決定。');
    const known = Object.entries(state.task_states).filter(([, t]) => t.text_level != null || t.oral_level != null);
    $('today-ability').innerHTML = known.length ? `<div class="surface today-skills">${known.slice(0, 4).map(([id, t]) => `<button class="skill-preview" data-task-id="${E(id)}"><span><b>${E(id)}</b> ${E(taskName(id))}</span><small>文字 ${modeLevel(t.text_level)} · 語音 ${modeLevel(t.oral_level)}</small></button>`).join('')}</div>` : empty('目前尚無 Can-do 評估；未測不是零分。');
}
function renderJournal() {
    if (!state) {
        $('journal-list').innerHTML = noData();
        return;
    }
    const q = $('journal-search').value.toLowerCase().trim(), notes = sessionNotes(), groups = new Map();
    for (const o of observations()) {
        const k = o.date && validDate(o.date) ? o.date : '日期未知';
        if (!groups.has(k))
            groups.set(k, { obs: [], notes: [] });
        groups.get(k).obs.push(o);
    }
    for (const n of notes) {
        const k = validDate(n.date) ? n.date : '日期未知';
        if (!groups.has(k))
            groups.set(k, { obs: [], notes: [] });
        groups.get(k).notes.push(n);
    }
    const entries = [...groups.entries()].sort(([a], [b]) => a === '日期未知' ? 1 : b === '日期未知' ? -1 : b.localeCompare(a)).filter(([d, g]) => !q || [d, ...g.obs.flatMap(o => [o.task_id, taskName(o.task_id), targetName(o.target_id), o.notes, o.observation_id]), ...g.notes.flatMap(n => [...arr(n.self_reported_practice), ...arr(n.assessment_limitations)])].join(' ').toLowerCase().includes(q));
    $('journal-list').innerHTML = entries.length ? entries.map(([d, g]) => {
        const ids = [...new Set(g.obs.map(o => o.task_id).filter(Boolean))], modes = [...new Set(g.obs.map(o => label(o.mode)))], results = g.obs.filter(isTask);
        return `<article class="surface journal-session"><div class="section-title"><div><span class="kicker">${E(modes.join(' / ') || '媒介未知')}</span><h2>${E(d)}</h2></div><button data-history-date="${E(d === '日期未知' ? 'unknown' : d)}">作答明細 ↗</button></div><p>${ids.length ? ids.map(id => `${E(id)} ${E(taskName(id))}`).join(' · ') : '無任務 ID'}</p>${results.length ? `<div class="session-results">${results.map(o => `<div><span>${E(taskName(o.task_id))} · ${E(label(o.mode))}</span>${statusTag(o.outcome)}</div>`).join('')}</div>` : ''}${g.notes.map(n => `<details><summary>家教回饋與評估限制</summary>${[...arr(n.self_reported_practice), ...arr(n.assessment_limitations)].map(t => `<p>${E(t)}</p>`).join('')}</details>`).join('')}</article>`;
    }).join('') : empty(q ? '沒有符合搜尋的學習紀錄' : '目前沒有原始學習紀錄。');
}
function renderAbility() {
    if (!state) {
        $('ability-map').innerHTML = noData();
        $('metric-results').innerHTML = empty('載入進度後顯示各媒介的有效評估。');
        return;
    }
    const all = allTasks();
    const groups = {};
    for (const id of Object.keys(all))
        (groups[id[0]] ??= []).push(id);
    const tile = (id, m) => {
        const v = state.task_states[id]?.[m + '_level'];
        return `<button class="tile ${v == null ? 'unmeasured' : 'l' + v}" data-task-id="${E(id)}" title="${E(id + ' ' + taskName(id) + ' · ' + (m === 'text' ? '文字' : '語音') + ' ' + modeLevel(v))}" aria-label="${E(id + ' ' + taskName(id) + ' ' + (m === 'text' ? '文字' : '語音') + ' ' + modeLevel(v))}"><span>${E(id)}</span><b>${v == null ? '—' : 'L' + v}</b></button>`;
    };
    $('ability-map').innerHTML = `<div class="skill-map"><div class="skill-map-header"><span>情境</span><span>文字能力</span><span>語音能力</span></div>${Object.entries(groups).map(([g, ids]) => `<div class="skill-map-row" data-skill-region="${E(g)}"><strong>${E(GROUPS[g] || '其他')}</strong><div class="skill-tiles">${ids.map(id => tile(id, 'text')).join('')}</div><div class="skill-tiles">${ids.map(id => tile(id, 'oral')).join('')}</div></div>`).join('')}</div>`;
}
const medal = (level) => `<svg viewBox="0 0 80 80" class="medal" shape-rendering="crispEdges" aria-hidden="true"><path d="M28 4h24v8h12v8h8v32h-8v8H52v16H40l-8-8-12 8V60H8V20h8v-8h12z" fill="${level === 5 ? '#b78d53' : '#416e69'}" stroke="${level === 5 ? '#f1c97e' : '#9ed2a2'}" stroke-width="3"/><path d="M20 24h40v28H20z" fill="#172637"/><text x="40" y="44" font-size="19" font-family="monospace" font-weight="bold" text-anchor="middle" fill="#e9edf4">L${level}</text></svg>`;
function renderMilestones() {
    if (!state) {
        $('milestone-list').innerHTML = noData();
        $('badge-grid').innerHTML = '';
        return;
    }
    const resultLabels = { achieved: '達成', partial: '部分達成', not_achieved: '尚未達成', insufficient_evidence: '證據不足' }, ms = arr(state.milestones).filter(record);
    $('milestone-list').innerHTML = `<div class="surface"><span class="kicker">ASSESSMENT / 評估</span><h2>階段評估</h2>${ms.length ? ms.map(m => `<div class="milestone-row"><h3>${m.day != null ? 'Day ' + E(m.day) : '里程碑'} · ${E(dateFmt(m.date))}</h3>${tag(resultLabels[m.result] || '證據不足', m.result === 'achieved' ? 'good' : '')}<p>${E(arr(m.task_ids).map(id => id + ' ' + taskName(id)).join(' · '))}</p><small>媒介：${E(arr(m.assessed_modes).map(label).join('、') || '未知')}</small>${m.limitations ? `<p class="hint">${E(Array.isArray(m.limitations) ? m.limitations.join('；') : m.limitations)}</p>` : ''}</div>`).join('') : `<p class="muted">尚未有正式階段評估紀錄。</p><p class="hint">第 7／30／90／180 學習路線為參考，須依家教實測判定，不以日期自動解鎖。</p>`}</div>`;
    let earned = [];
    for (const [id, t] of Object.entries(state.task_states))
        for (const [key, zh] of [['text', '文字'], ['oral', '語音']]) {
            const current = t[key + '_level'], highest = Math.max(current ?? -1, t['highest_' + key + '_level'] ?? -1);
            if (highest >= 4)
                earned.push({ id, t, zh, current, highest });
        }
    $('badge-grid').innerHTML = earned.length ? earned.map(x => `<article class="badge-card"><div class="badge-art">${medal(x.highest)}</div><div class="rarity">${E(x.zh)} · L${x.highest}</div><h3>${E(taskName(x.id))}</h3><p>${x.highest === 5 ? '獨立完成陌生變化' : '獨立完成熟悉任務'}</p><small>目前 ${modeLevel(x.current)}${x.t.needs_review ? ' · 需要複習' : ''}</small></article>`).join('') : `<div class="surface collection-empty"><h3>下一個收藏：獨立完成熟悉任務</h3><p class="muted">尚無 L4／L5 證據。每項任務按文字與語音分別收藏，並保留歷史最高等級。</p><button data-page="journey">查看目前能力 →</button></div>`;
}
function renderApp() {
    renderToday();
    renderJournal();
    renderAbility();
    renderMilestones();
    renderGame();
}
document.addEventListener('mvj-data', renderApp);
$('journal-search').oninput = renderJournal;
document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b)
        return;
    if (b.dataset.page)
        go(b.dataset.page);
    else if (b.hasAttribute('data-import-source') && b !== document.querySelector('#welcome [data-import-source]'))
        $('file').click();
    else if (b.dataset.historyDate && state) {
        $('obs-date').value = b.dataset.historyDate;
        if (!$('obs-date').value)
            $('obs-date').value = 'all';
        $('obs-mode').value = 'all';
        $('obs-result').value = 'all';
        $('obs-search').value = '';
        obsPage = 0;
        renderObservations();
        showDetail('history', b);
    }
    else if (b.dataset.taskId && state) {
        $('task-filter').value = 'all';
        renderTasks();
        showDetail('abilities', b);
        const match = [...$('tasks').querySelectorAll('.taskrow')].find(x => x.querySelector('.tasktitle')?.textContent.startsWith(b.dataset.taskId + ' ·'));
        match?.scrollIntoView({ block: 'center' });
    }
    else if (b.dataset.open)
        showDetail(b.dataset.open, b);
});
route();
renderAll();
refresh();
