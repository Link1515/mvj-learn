'use strict';
// MVJ_STATE validation, curriculum, read-only evidence and shared helpers.
let state = null, today = '';
const CURRICULUM = { "R01": "打擾、求助、要求重述", "R02": "指定物品、接受或拒絕", "R03": "要求放慢、確認理解", "R04": "聽不懂時改用其他方式", "N01": "辨識數量、人數", "N02": "辨識價格、金額", "N03": "辨識時間、日期", "F01": "餐廳入座、內用外帶", "F02": "點餐、飲品及數量", "F03": "餐點售完或等待時改選", "F04": "飲食偏好與過敏資訊", "C01": "超商購物袋、加熱與餐具", "C02": "結帳與付款", "C03": "商品價格、庫存、尺寸", "T01": "確認車站與方向", "T02": "確認列車目的地", "T03": "辨識月台、出發時間", "T04": "問路及確認路線", "H01": "飯店入住及預約姓名", "H02": "退房、行李、設備", "B01": "預約餐廳或服務", "A01": "機場基本資訊", "E01": "求助與遺失物品", "E02": "身體不適及緊急求助", "S01": "簡單自我介紹及閒聊", "S02": "維持短篇閒聊", "X01": "跨情境購物與餐飲", "X02": "跨情境交通與住宿", "X03": "模擬一日旅行" };
const GROUPS = { R: '基礎溝通與修復', N: '數字與資訊', F: '餐飲', C: '購物與超商', T: '交通與問路', H: '住宿', B: '預約', A: '機場', E: '安全與求助', S: '社交', X: '整合任務' };
const LABELS = { unknown: '未測／未知', emerging: '初步形成', assisted: '需協助', independent: '獨立完成', retained: '跨日保留', success: '成功', partial: '部分完成', failed: '錯誤／失敗', incomplete: '未完成', scheduled: '已排程', due: '到期', needs_reteach: '需重新教學', text_recall: '文字提取', text_interaction: '文字互動', reading: '閱讀', audio_recognition: '聲音辨識', audio_comprehension: '聽力理解', oral_recall: '口語提取', pronunciation: '發音', oral_interaction: '口語互動', repair: '溝通修復', transfer: '陌生情境轉移', situational_judgment: '情境判斷', TEXT: '文字', SILENT: '無聲文字', VOICE: '語音', AUDIO: '只聽', trained: '已練', variant: '變體', transfer: '轉移' };
const $ = id => document.getElementById(id);
const E = v => String(v ?? '').replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const arr = v => Array.isArray(v) ? v : [];
const label = v => LABELS[v] ?? v ?? '未知';
const pct = (n, d) => d ? `${(100 * n / d).toFixed(1).replace(/\.0$/, '')}%` : '未測';
const dateFmt = d => d || '日期未知';
const tag = (v, cls = '') => `<span class="tag ${cls}">${E(v)}</span>`;
const statusTag = v => tag(label(v), ['success', 'retained', 'independent'].includes(v) ? 'good' : ['assisted', 'partial', 'emerging', 'needs_reteach'].includes(v) ? 'warn' : v === 'failed' ? 'bad' : '');
const empty = t => `<p class="emptymsg">${E(t)}</p>`;
const range = n => Array.from({ length: n }, (_, i) => i);
function getToday() {
    try {
        return new Intl.DateTimeFormat('sv-SE', { timeZone: state?.profile?.timezone || 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    }
    catch {
        return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    }
}
function allTasks() {
    return { ...CURRICULUM, ...Object.fromEntries(Object.keys(state.task_states).filter(k => !CURRICULUM[k]).map(k => [k, k])) };
}
function taskName(id) {
    return CURRICULUM[id] || id || '未知任務';
}
function targetName(id) {
    return state?.chunks?.[id]?.expression || taskName(id);
}
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const record = v => v && typeof v === 'object' && !Array.isArray(v);
function parse(raw) {
    const t = raw.replace(/^\uFEFF/, '').trim(), m = t.match(/```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```/i);
    let s;
    try {
        s = JSON.parse(t.startsWith('{') ? t : m ? m[1] : t);
    }
    catch {
        throw Error('無法解析 JSON，請確認 MVJ_STATE 完整。');
    }
    if (!record(s) || s.schema_version !== '1.0' || !Number.isInteger(s.revision) || s.revision < 0 || !record(s.task_states) || !record(s.chunks) || !Array.isArray(s.review_queue) || !Array.isArray(s.observations))
        throw Error('不支援的格式或缺少必要欄位；目前支援 MVJ_STATE 1.0。');
    if ([...Object.values(s.task_states), ...Object.values(s.chunks), ...s.review_queue, ...s.observations].some(x => !record(x)))
        throw Error('任務、語塊、複習或觀察紀錄格式錯誤。');
    for (const o of s.observations)
        if (!o.observation_id || ![0, 1, 2, null, undefined].includes(o.first_score) || ![0, 1, 2, null, undefined].includes(o.practice_score) || ![0, 1, 2, 3, null, undefined].includes(o.hint_level))
            throw Error('觀察 ID、分數或提示等級不合法。');
    if (new Set(s.observations.map(o => o.observation_id)).size !== s.observations.length)
        throw Error('觀察 ID 重複，請由家教修正進度檔。');
    for (const t of Object.values(s.task_states))
        for (const k of ['text_level', 'oral_level', 'highest_text_level', 'highest_oral_level'])
            if (t[k] != null && (!Number.isInteger(t[k]) || t[k] < 0 || t[k] > 5))
                throw Error('Can-do 等級不合法。');
    return s;
}
function observations() {
    return arr(state?.observations);
}
const isTask = o => o.event_type === 'task' || (!o.event_type && o.task_score_percent != null);
const isItem = o => o.event_type === 'item' || (!o.event_type && !isTask(o) && !!o.target_id);
const scored = o => [0, 1, 2].includes(o.first_score);
const complete = o => ['success', 'assisted', 'partial', 'failed'].includes(o.outcome);
const independent = o => o.outcome === 'success' && o.hint_level === 0;
function reviewState(r) {
    if (r.status === 'needs_reteach')
        return '需重新教學';
    if (state?.calendar?.date_confidence === 'known' && validDate(r.due_date)) {
        if (r.due_date < today)
            return '待補複習';
        if (r.due_date === today)
            return '今日到期';
        return '待複習';
    }
    if (Number.isFinite(r.due_day) && Number.isFinite(state?.calendar?.learning_day_index))
        return r.due_day <= state.calendar.learning_day_index ? '學習日到期' : '待複習';
    return r.status === 'due' ? '到期（日期未知）' : '日期未定';
}
function isDue(r) {
    return ['待補複習', '今日到期', '學習日到期', '到期（日期未知）', '需重新教學'].includes(reviewState(r));
}
function dueReviews() {
    return arr(state?.review_queue).filter(isDue).sort((a, b) => (a.status === 'needs_reteach' ? 0 : 1) - (b.status === 'needs_reteach' ? 0 : 1) || (a.due_date || '9999').localeCompare(b.due_date || '9999'));
}
// Strict eligibility: do not infer audio/speech from mode or text. Never mix task totals and item scores.
function metricGroups() {
    const obs = observations(), modes = [...new Set(['TEXT', 'VOICE', 'AUDIO', ...obs.map(o => o.mode || 'unknown')])];
    return modes.map(mode => {
        const os = obs.filter(o => (o.mode || 'unknown') === mode), ts = os.filter(isTask), it = os.filter(isItem), ct = ts.filter(complete), valid = it.filter(scored), audio = valid.filter(o => ['VOICE', 'AUDIO'].includes(mode) && o.dimension === 'audio_comprehension' && o.audio_presented === true && o.transcript_visible === false && o.hint_level === 0), oral = valid.filter(o => mode === 'VOICE' && o.dimension === 'oral_recall' && o.speech_observed === true && o.hint_level === 0), transfer = ct.filter(o => o.novelty === 'transfer'), repair = os.filter(o => o.repair_opportunity === true && typeof o.repair_success === 'boolean'), ret = valid.filter(o => Number.isFinite(o.retention_delay_days) && o.retention_delay_days > 0 && o.retention_contaminated === false && o.hint_level === 0), trans = ct.filter(o => typeof o.translation_used === 'boolean');
        const rows = [['獨立任務完成率', ct.filter(independent).length, ct.length], ['聽力理解正確率', audio.filter(o => o.first_score === 2).length, audio.length], ['無提示口語提取率', oral.filter(o => o.first_score === 2).length, oral.length], ['陌生情境完成率', transfer.filter(independent).length, transfer.length], ['溝通修復成功率', repair.filter(o => o.repair_success).length, repair.length], ['延遲保留率', ret.filter(o => o.first_score === 2).length, ret.length], ['翻譯工具依賴（紀錄）', trans.filter(o => o.translation_used).length, trans.length]];
        return { mode, rows, items: it.length, valid: valid.length, unanswered: it.filter(o => !scored(o) && o.outcome === 'incomplete').length, unassessed: it.filter(o => !scored(o) && o.outcome !== 'incomplete').length, tasks: ts.length, incompleteTasks: ts.length - ct.length, dates: os.map(o => o.date).filter(validDate).sort(), unknownRetention: valid.filter(o => o.retention_delay_days > 0 && o.retention_contaminated !== false).length };
    });
}
function sessionNotes() {
    const m = new Map();
    [...arr(state?.session_notes_history), ...(record(state?.session_notes) ? [state.session_notes] : [])].filter(record).forEach((n, i) => m.set(n.session_id || 'unknown-' + i, n));
    return [...m.values()].reverse();
}
