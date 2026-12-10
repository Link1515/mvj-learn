'use strict';
// Detail rendering and dialog/filter interactions.
let obsPage = 0;
const PAGE = 15;
function populateSelect(id, values, allLabel, format = x => x) {
    let el = $(id), old = el.value;
    el.innerHTML = `<option value="all">${E(allLabel)}</option>` + values.map(v => `<option value="${E(v)}">${E(format(v))}</option>`).join('');
    if ([...el.options].some(o => o.value === old))
        el.value = old;
}
function level(v) {
    if (v == null)
        return '<small>未測</small>';
    return `<strong>L${E(v)}</strong><div class="level" aria-label="等級 ${E(v)}，最高 5">${range(5).map(i => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</div>`;
}
function renderTasks() {
    const all = allTasks(), filter = $('task-filter').value;
    const groups = {};
    for (const [id, n] of Object.entries(all)) {
        const t = state.task_states[id];
        if (filter === 'started' && !t || filter === 'review' && !t?.needs_review)
            continue;
        (groups[id[0]] ??= []).push([id, n, t]);
    }
    $('tasks').innerHTML = Object.entries(groups).map(([g, rows]) => `<div class="taskgroup"><h3>${E(GROUPS[g] || '其他任務')}</h3>${rows.map(([id, n, t]) => `<div class="taskrow"><div class="tasktitle">${E(id)} · ${E(n)}${t?.needs_review ? '<br>' + tag('需複習', 'warn') : ''}<small>${E(t?.last_assessed_date || '尚無評估紀錄')}</small></div><div><div class="rowlabel">文字</div>${level(t?.text_level)}</div><div><div class="rowlabel">語音</div>${level(t?.oral_level)}</div></div>`).join('')}</div>`).join('') || empty('沒有符合條件的任務');
}
function renderDimensions() {
    const ts = Object.entries(state.task_states), dims = ['reading', 'text_recall', 'text_interaction', 'audio_recognition', 'audio_comprehension', 'oral_recall', 'pronunciation', 'oral_interaction', 'repair', 'transfer'];
    $('dimensions').innerHTML = ts.length ? dims.map(d => `<div class="dimension"><span>${E(label(d))}</span><span class="mini">${ts.map(([id, t]) => {
        const v = t.dimensions?.[d] || 'unknown';
        return `<i class="${['independent', 'retained', 'assisted', 'emerging'].includes(v) ? v : ''}" title="${E(id + '：' + label(v))}" aria-label="${E(id + '：' + label(v))}"></i>`;
    }).join('')}</span></div>`).join('') : empty('尚無能力資料');
    $('weaknesses').innerHTML = ts.filter(([, t]) => arr(t.weaknesses).length).map(([id, t]) => `<details ${t.needs_review ? 'open' : ''}><summary>${E(id)} · ${E(taskName(id))}</summary><ul>${arr(t.weaknesses).slice(-3).map(w => `<li>${E(w)}</li>`).join('')}</ul>${arr(t.weaknesses).length > 3 ? `<details style="margin-top:8px"><summary class="muted">較早紀錄 (${arr(t.weaknesses).length - 3})</summary><ul>${arr(t.weaknesses).slice(0, -3).map(w => `<li>${E(w)}</li>`).join('')}</ul></details>` : ''}</details>`).join('') || empty('尚無弱點紀錄');
}
function renderWords() {
    const all = Object.entries(state.chunks), query = $('word-search').value.trim().toLowerCase(), filter = $('word-filter').value;
    const rows = all.filter(([id, c]) => {
        let q = arr(state.review_queue).filter(r => r.target_id === id);
        return (!query || [id, c.expression, c.reading, c.meaning_zh_hant].join(' ').toLowerCase().includes(query)) && (filter === 'all' || filter === 'due' && q.some(isDue) || (c.status_by_dimension?.text_recall || 'unknown') === filter);
    });
    $('word-count').textContent = `${all.length} 個語塊`;
    $('words-table').innerHTML = rows.length ? `<table><thead><tr><th>日語／假名</th><th>中文</th><th>文字提取</th><th>口語提取</th><th>聽力理解</th><th>複習日期</th></tr></thead><tbody>${rows.map(([id, c]) => {
        let q = arr(state.review_queue).filter(r => r.target_id === id);
        return `<tr><td class="jp" lang="ja">${E(c.expression)}<br><small style="font-size:12px;font-weight:400">${E(c.reading)}</small></td><td>${E(c.meaning_zh_hant)}<br><small>${E(arr(c.task_ids).join(' · '))}</small></td><td>${statusTag(c.status_by_dimension?.text_recall || 'unknown')}</td><td>${statusTag(c.status_by_dimension?.oral_recall || 'unknown')}</td><td>${statusTag(c.status_by_dimension?.audio_comprehension || 'unknown')}</td><td>${q.length ? q.map(r => `<div class="nowrap">${E(r.due_date || (r.due_day != null ? '學習日 ' + r.due_day : '未定'))} ${isDue(r) ? tag(reviewState(r), 'warn') : ''}<br><small>${E(label(r.dimension))} · ${E(label(r.mode))}</small></div>`).join('') : '—'}</td></tr>`;
    }).join('')}</tbody></table>` : empty('沒有符合條件的語句');
}
function renderObservations() {
    let query = $('obs-search').value.trim().toLowerCase(), date = $('obs-date').value, mode = $('obs-mode').value, result = $('obs-result').value;
    const list = observations().slice().reverse().filter(o => {
        const isTask = o.event_type === 'task' || o.task_score_percent != null;
        return (date === 'all' || (o.date || 'unknown') === date) && (mode === 'all' || (o.mode || 'unknown') === mode) && (!query || [o.observation_id, o.task_id, targetName(o.target_id), o.notes, o.item_signature].join(' ').toLowerCase().includes(query)) && (result === 'all' || result === 'task' && isTask || !isTask && (result === 'correct' && o.first_score === 2 || result === 'wrong' && [0, 1].includes(o.first_score) || result === 'incomplete' && o.first_score == null));
    });
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    obsPage = Math.min(obsPage, pages - 1);
    $('obs-table').innerHTML = list.length ? `<table><thead><tr><th>日期／ID</th><th>任務／目標</th><th>媒介／構面</th><th>首次／補強</th><th>結果</th><th>紀錄備註</th></tr></thead><tbody>${list.slice(obsPage * PAGE, (obsPage + 1) * PAGE).map(o => {
        let isTask = o.event_type === 'task' || o.task_score_percent != null;
        return `<tr><td class="nowrap">${E(dateFmt(o.date))}<br><small>${E(o.observation_id)}</small></td><td>${E(o.task_id)} · ${E(targetName(o.target_id))}<br><small>${E(label(o.novelty))}</small></td><td>${E(label(o.mode))}<br><small>${E(label(o.dimension))}</small></td><td class="nowrap">${isTask ? `任務 ${o.task_score_percent == null ? '未測' : E(o.task_score_percent) + '%'}` : `${E(o.first_score == null ? '未作答／未評' : o.first_score + '/2')}<br><small>補強 ${E(o.practice_score == null ? '—' : o.practice_score + '/2')}</small>`}<br><small>提示 ${E(o.hint_level ?? '未知')}</small></td><td>${statusTag(o.outcome)}</td><td style="min-width:230px">${E(o.notes || '—')}</td></tr>`;
    }).join('')}</tbody></table>` : empty('沒有符合條件的觀察');
    $('pager').innerHTML = `<small>共 ${list.length} 筆 · 第 ${obsPage + 1}/${pages} 頁</small><div class="actions"><button id="page-prev" ${obsPage === 0 ? 'disabled' : ''}>上一頁</button><button id="page-next" ${obsPage >= pages - 1 ? 'disabled' : ''}>下一頁</button></div>`;
    $('page-prev').onclick = () => {
        obsPage--;
        renderObservations();
    };
    $('page-next').onclick = () => {
        obsPage++;
        renderObservations();
    };
}
function renderReviews() {
    const q = arr(state.review_queue).slice().sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || (a.due_day ?? 9999) - (b.due_day ?? 9999));
    const overdue = q.filter(r => reviewState(r) === '待補複習').length, du = q.filter(r => isDue(r) && reviewState(r) !== '待補複習').length;
    $('today-label').textContent = `今天 ${today}（${state.profile?.timezone || 'Asia/Taipei'}）`;
    $('review-counts').innerHTML = tag(`待補複習 ${overdue}`, overdue ? 'warn' : '') + tag(`到期 ${du}`, du ? 'warn' : '') + tag(`待安排／未到期 ${q.length - overdue - du}`);
    $('review-list').innerHTML = q.length ? q.map(r => {
        const st = reviewState(r);
        return `<div class="listitem"><div class="grow"><div class="jp" lang="ja">${E(targetName(r.target_id))}</div><small>${E(state.chunks?.[r.target_id]?.meaning_zh_hant || '')} · ${E(label(r.dimension))} · ${E(label(r.mode))}</small></div><div style="text-align:right">${tag(st, isDue(r) ? 'warn' : r.status === 'needs_reteach' ? 'warn' : '')}<div class="hint">${E(r.due_date || (r.due_day != null ? '學習日 ' + r.due_day : '日期未定'))} · ${E(r.interval_days ?? '?')} 天</div>${r.status === 'needs_reteach' ? tag('需重教', 'warn') : ''}</div></div>`;
    }).join('') : empty('目前沒有複習排程');
}
function renderOutcomes() {
    const gs = metricGroups(), h = gs.map(g => !g.items && !g.tasks ? `<section class="surface untested-mode"><div><span class="kicker">${E(g.mode)}</span><h3>${E(label(g.mode))}評估</h3></div><span class="muted">未測 · 尚無觀察證據</span></section>` : `<section class="surface evidence-mode"><div class="section-title"><div><span class="kicker">${E(g.mode)}</span><h3>${E(label(g.mode))}評估</h3></div><small>${g.dates.length ? E(g.dates[0] + ' ～ ' + g.dates.at(-1)) : '無可靠日期'}</small></div><div class="metric-list">${g.rows.filter((r, i) => i !== 1 && i !== 2 || i === 1 && ['VOICE', 'AUDIO'].includes(g.mode) || i === 2 && g.mode === 'VOICE').map(([title, n, d]) => `<div class="metric-line"><div><strong>${E(title)}</strong><small>${d ? `${n} / ${d} 有效樣本${d < 5 ? ' · 樣本少' : ''}` : '無有效樣本'}</small></div><b>${pct(n, d)}</b></div>`).join('')}</div><p class="hint">單題 ${g.items} 筆（有效 ${g.valid}、未完成 ${g.unanswered}、未評估／原因未知 ${g.unassessed}）；任務 ${g.tasks} 筆（未完成／未分類 ${g.incompleteTasks}）。${g.unknownRetention ? `另有 ${g.unknownRetention} 筆延遲紀錄污染狀態未知或有污染，不計保留率。` : ''}</p></section>`).join('');
    $('metric-results').innerHTML = h + `<p class="hint">依原始觀察與家教標記計算，未驗證是否回看、實際音訊或延遲條件；不將不同難度與題型合併解讀為成長趨勢。${arr(state.aggregates).length ? ' 歷史彙整未納入比率，避免重複計數。' : ''}</p>`;
}
function renderNotes() {
    const notes = sessionNotes();
    $('notes').innerHTML = notes.length ? notes.map(n => `<details><summary>${E(dateFmt(n.date))} · ${E(n.session_id || '課程')}</summary>${arr(n.self_reported_practice).length ? `<p class="hint">自述練習</p><ul>${arr(n.self_reported_practice).map(t => `<li>${E(t)}</li>`).join('')}</ul>` : ''}${arr(n.assessment_limitations).length ? `<p class="hint">評估限制（原始文字）</p><ul>${arr(n.assessment_limitations).map(t => `<li>${E(t)}</li>`).join('')}</ul>` : ''}</details>`).join('') : empty('尚無學習摘要');
    $('aggregate-notice').innerHTML = arr(state.aggregates).length ? `<div class="notice">歷史彙整共 ${state.aggregates.length} 筆，原始資料保留；因無固定欄位格式，本版未合併其統計，避免重複計數。</div>` : '';
}
const detailTitles = { review: '複習排程', abilities: '能力地圖與弱點', words: '語塊庫', history: '歷史作答與學習紀錄' };
let activeDetail = null, detailTrigger = null;
function showDetail(id, trigger) {
    if (!state || !detailTitles[id])
        return;
    const dialog = $('detail-dialog');
    if (activeDetail)
        $('detail-storage').append(activeDetail);
    activeDetail = $(id);
    detailTrigger = trigger || document.activeElement;
    $('dialog-title').textContent = detailTitles[id];
    $('dialog-body').append(activeDetail);
    if (!dialog.open)
        dialog.showModal();
    dialog.scrollTop = 0;
    $('close-detail').focus();
}
$('close-detail').onclick = () => $('detail-dialog').close();
$('detail-dialog').addEventListener('close', () => {
    if (activeDetail)
        $('detail-storage').append(activeDetail);
    activeDetail = null;
    detailTrigger?.focus();
    detailTrigger = null;
});
$('detail-dialog').addEventListener('click', e => {
    if (e.target === $('detail-dialog'))
        $('detail-dialog').close();
});
$('task-filter').onchange = renderTasks;
$('word-search').oninput = renderWords;
$('word-filter').onchange = renderWords;
for (const id of ['obs-search', 'obs-date', 'obs-mode', 'obs-result'])
    $(id).addEventListener(id === 'obs-search' ? 'input' : 'change', () => {
        obsPage = 0;
        renderObservations();
    });
