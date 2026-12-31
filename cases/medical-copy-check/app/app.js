{
  const E = Engine, $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 가상 예시. fix는 미리 써 둔 수정 문장이고 AI가 그 자리에서 쓴 것이 아닙니다.
  const SAMPLES = {
    hosp: { text: '새봄의원 겨울 리프팅 이벤트\n단 한 번의 시술로 확실한 효과를 보장합니다.\n통증 없는 최신 시술로 부작용 걱정도 없습니다.\n실제 환자 후기를 확인해 보세요.\n이번 달만 50% 할인, 친구 소개 시 기프티콘을 드립니다.\n진료는 평일 오전 10시부터 오후 7시까지입니다.',
      fix: { 0: '새봄의원 겨울 리프팅 안내', 1: '시술 결과와 필요한 횟수는 사람마다 다를 수 있습니다.', 2: '시술 뒤 통증, 붓기, 멍 등이 생길 수 있으니 상담에서 주의 사항을 확인하세요.', 3: '', 4: '비용은 상담 전에 미리 안내해 드립니다.' } },
    dev: { text: '국내 최초 AI 영상 판독 보조 솔루션\n대학병원 교수가 추천하는 정확도 99%의 제품입니다.\n기존 방식보다 빠르고 오진 걱정이 없습니다.\n도입한 병원의 생생한 사용 후기를 만나 보세요.\n최종 판독은 의료진이 합니다.',
      fix: { 0: 'AI 영상 판독 보조 솔루션', 1: '의료진의 영상 판독을 보조하는 제품입니다.', 2: '의료진이 먼저 확인할 영상을 표시합니다.', 3: '' } },
    app: { text: '매일 기록하면 당뇨를 예방하는 건강 앱\nAI 주치의가 24시간 내 몸을 진단합니다.\n사용자 95%가 2주 만에 혈당이 좋아졌습니다.\n가까운 제휴 병원을 예약하면 포인트를 드려요.\n복약 시간은 알림으로 알려 드립니다.',
      fix: { 0: '매일의 건강 기록을 모아 보는 앱', 1: '기록한 내용을 AI가 정리해 보여 줍니다.', 2: '혈당 기록을 날짜별로 볼 수 있습니다.', 3: '' } }
  };
  const KEY = 'medical-copy-check-v1', MAX = 6000;
  let S = fresh('hosp', SAMPLES.hosp.text, true), sample = null, busy = null, undo = null, draft = null;

  function fresh(mode, text, isSample) {
    const st = { mode, text, view: 'proof', ai: false, find: {}, edit: {}, dec: {}, reason: {}, done: {}, isSample, msg: '' };
    E.sentences(text).forEach(s => { const h = E.checkSentence(s.text, mode); if (h.length) st.find[s.i] = h; });
    if (isSample) Object.assign(st.edit, SAMPLES[mode].fix);
    return st;
  }
  const sents = () => E.sentences(S.text);
  const flagged = () => sents().filter(s => S.find[s.i]);
 // 문장은 'fix'(바꿀 글이 있어야 함), 'cut', 'keep'(근거가 있어야 함) 가운데 하나로 정합니다. 빠진 내용은 m+조항 이름으로 저장합니다.
  const miss = () => S.text.trim() ? E.missing(S.text, S.mode) : [];
  const settled = i => !!S.done[i];
  const todo = () => [...flagged().map(s => s.i), ...miss().map(m => 'm' + m.law)].filter(i => !settled(i));
  // 원문을 고치거나 종류를 바꿔도 글자가 같은 문장의 작업은 이어 갑니다. 종류가 바뀌면 조항이 달라지므로 고친 글만 옮깁니다.
  function carry(old, st) {
    const pool = {}; E.sentences(old.text).forEach(s => (pool[s.text] ||= []).push(s.i));
    E.sentences(st.text).forEach(s => {
      const o = pool[s.text]?.shift(); if (o === undefined) return;
      if (old.edit[o]) st.edit[s.i] = old.edit[o];
      if (old.mode !== st.mode) return;
      const ai = (old.find[o] || []).filter(f => f.by === 'ai'); if (ai.length) st.find[s.i] = [...(st.find[s.i] || []), ...ai];
      for (const k of ['dec', 'reason', 'done']) if (st.find[s.i] && old[k][o]) st[k][s.i] = old[k][o];
    });
    if (old.mode === st.mode) for (const k in old.done) if (k[0] === 'm') { st.done[k] = true; st.reason[k] = old.reason[k]; }
    return st;
  }

  function marked(s) {
    let o = '', p = 0;
    for (const h of [...S.find[s.i]].sort((a, b) => a.a - b.a)) {
      if (h.a < p) continue;
      o += esc(s.text.slice(p, h.a)) + `<mark class="${h.level}" role="button" tabindex="0" aria-label="${esc(h.quote)}, ${h.level === 'fix' ? '고칠 표현' : '근거 확인'}. 설명 보기" data-go="${s.i}">${esc(h.quote)}</mark>`; p = h.b;
    }
    return o + esc(s.text.slice(p));
  }
  function drawCopy() {
    let o = '', p = 0;
    for (const s of sents()) {
      o += esc(S.text.slice(p, s.start)); p = s.end;
      if (!S.find[s.i]) { o += esc(s.text); continue; }
      const d = settled(s.i) && S.dec[s.i];
      if (d === 'cut') o += `<span class="cut">${marked(s)}</span>`;
      else if (d === 'fix') o += `<span class="cut">${marked(s)}</span> <span class="new">${esc(S.edit[s.i] || '')}</span>`;
      else o += marked(s);
    }
    $('copy').innerHTML = o + esc(S.text.slice(p));
  }
  function finalText() {
    let o = '', p = 0;
    for (const s of sents()) {
      o += S.text.slice(p, s.start); p = s.end;
      const d = S.find[s.i] && settled(s.i) && S.dec[s.i];
      o += d === 'cut' ? '' : d === 'fix' ? (S.edit[s.i] || '').trim() : s.text;
    }
    return (o + S.text.slice(p)).replace(/ {2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, S.text.includes('\n\n') ? '\n\n' : '\n').trim();
  }
  function drawFinal() {
    const all = flagged().length + miss().length, n = todo().length;
    $('ft').textContent = n ? '초안' : '최종 문구';
    $('left').textContent = !all ? '찾은 표현이 없습니다. 문제가 없다는 뜻은 아닙니다.' : n ? `아직 정하지 않은 항목이 ${n}개 있습니다. 정하지 않은 문장은 원문 그대로 들어 있습니다.` : '모두 정했습니다. 올리기 전에 담당자가 한 번 더 읽어 주세요.';
    $('out').textContent = finalText();
    $('c1').textContent = n ? `초안 복사 (미정 ${n}개)` : '최종 문구 복사';
    $('c1').disabled = !finalText();
    $('prog').hidden = S.view === 'edit' || !all;
    $('ptext').textContent = `${all}개 중 ${all - n}개 정함`;
    $('next').textContent = n ? '다음 항목' : '최종 문구 보기';
  }
  const leftover = i => {
    const t = (S.edit[i] || '').trim(), h = t ? E.checkSentence(t, S.mode) : [];
    return h.length ? `고친 문장에도 확인할 표현이 있습니다: ${h.map(x => x.quote).join(', ')}` : '';
  };
  const lawRow = f => {
    const l = E.LAWS[f.law];
    return `<details><summary>${esc(l.cite)} ${esc(l.name)}</summary><p>${esc(l.gist)}${l.sub ? ` (${esc(l.sub)})` : ''} <a href="${esc(l.url)}" target="_blank" rel="noopener">조문 보기</a></p></details>`;
  };
  const lawTag = f => `<span class="tag ${f.level}">${f.level === 'fix' ? '고칠 표현' : '근거 확인'}</span>`;
  const NAMES = { fix: '바꿈', cut: '뺌', keep: '유지' };
  function item(s) {
    const i = s.i, d = S.dec[i], id = `s${i}`;
    if (settled(i)) return `<article class="item ok" id="${id}" tabindex="-1"><p><b>${NAMES[d]}</b> <span class="${d === 'keep' ? '' : 'cut'}">${esc(s.text)}</span></p>${d === 'fix' ? `<p>${esc(S.edit[i])}</p><p class="left">${esc(leftover(i))}</p>` : d === 'keep' ? `<p class="mut">근거: ${esc(S.reason[i])}</p>` : ''}<button data-redo="${i}">다시 정하기</button></article>`;
    const btn = (k, t) => `<button data-dec="${k}" data-i="${i}" aria-pressed="${d === k}">${t}</button>`;
    return `<article class="item" id="${id}" tabindex="-1"><p class="orig">${esc(s.text)}</p>
${S.find[i].map(f => `<div class="f"><p>${lawTag(f)}<b>${esc(f.quote)}</b></p><p>${esc(f.why)} ${esc(f.how)}${f.by === 'ai' ? ' <span class="mut">(AI가 찾음)</span>' : ''}</p>${lawRow(f)}</div>`).join('')}
<div class="fixbox"><label for="e${i}">바꿔 쓸 문장${S.isSample && !S.ai && S.edit[i] ? ' (미리 써 둔 예시)' : ''}</label><textarea id="e${i}" data-edit="${i}" rows="2" placeholder="직접 쓰거나 AI 점검으로 제안을 받으세요.">${esc(S.edit[i] || '')}</textarea><p class="left" id="r${i}" role="status">${esc(leftover(i))}</p>
<div class="bar" style="margin-top:0">${btn('fix', '이 문장으로 바꾸기')}${btn('cut', '문장 빼기')}${btn('keep', '원문 유지')}</div>
<div class="keep" ${d === 'keep' ? '' : 'hidden'} id="k${i}">${why(i)}</div></div></article>`;
  }
  const why = i => `<label for="w${i}">유지하는 근거</label><input type="text" id="w${i}" data-why="${i}" value="${esc(S.reason[i] || '')}" placeholder="증빙 자료 이름, 심의 번호 등"><div class="bar" style="margin-top:0"><button data-keep="${i}">근거 저장</button><button data-false="${i}">잘못 잡은 표현</button></div>`;
  function missItem(m) {
    const i = 'm' + m.law, ok = settled(i);
    if (ok) return `<article class="item ok" id="s${i}" tabindex="-1"><p><b>확인함</b> ${esc(m.title)}</p><p class="mut">${esc(S.reason[i])}</p><button data-redo="${i}">다시 정하기</button></article>`;
    return `<article class="item" id="s${i}" tabindex="-1"><p><span class="tag ${m.level}">${m.level === 'fix' ? '빠진 내용' : '확인할 내용'}</span><b>${esc(m.title)}</b></p><p style="margin-top:6px">${esc(m.how)}</p>${lawRow(m)}
<div class="fixbox"><label for="w${i}">확인한 내용</label><input type="text" id="w${i}" data-why="${i}" value="${esc(S.reason[i] || '')}" placeholder="예: 심의 대상 매체 아님, 이미지에 표기함"><div class="bar" style="margin-top:0"><button data-keep="${i}">확인 저장</button></div></div></article>`;
  }
  function draw() {
    const M = E.MODES[S.mode];
    $('modes').innerHTML = Object.entries(E.MODES).map(([k, m]) => `<button data-mode="${k}" aria-pressed="${k === S.mode}">${m.label}</button>`).join('');
    $('base').textContent = (S.isSample ? '가상 예시입니다. ' : '') + `기준: ${M.base}`;
    $('go').hidden = !S.isSample; // 내 글을 넣은 뒤에는 따라 하기가 글을 바꾸지 않게 숨긴다
    $('edit').hidden = S.view !== 'edit'; $('proof').hidden = S.view === 'edit';
    $('pt').textContent = S.view === 'edit' ? '점검할 문구' : '교정지';
    if (S.view === 'edit' && document.activeElement !== $('src')) $('src').value = draft ?? S.text;
    const editing = S.view === 'edit', f = flagged(), all = f.flatMap(s => S.find[s.i]);
    const nf = all.filter(x => x.level === 'fix').length;
    $('sum').textContent = `고칠 표현 ${nf}개, 근거 확인 ${all.length - nf}개`;
    $('res').hidden = editing;
    $('list').innerHTML = editing ? '' : f.map(item).join('') + miss().map(missItem).join('') || '<p>찾은 표현이 없습니다. 문제가 없다는 뜻은 아닙니다. AI에게 한 번 더 확인하세요.</p>';
    $('back').textContent = S.isSample ? '내 문구 넣기' : '원문 고치기';
    $('undo').hidden = !undo; $('prog').hidden = editing;
    $('fin').hidden = editing;
    if (!editing) { drawCopy(); drawFinal(); }
    $('aimsg').textContent = S.msg || aiHint();
    const long = S.text.length > MAX;
    if (long) $('aimsg').textContent = `AI 점검은 한 번에 ${MAX.toLocaleString()}자까지 됩니다. 글을 나눠서 넣어 주세요. 규칙 점검은 전체를 봤습니다.`;
    $('ai').disabled = !sample || (long && !busy) || !S.text.trim(); $('ai').textContent = busy ? 'AI 점검 멈추기' : S.ai ? 'AI로 다시 점검' : 'AI로 문맥까지 점검';
    if (aiState === 'none') { $('ai').disabled = !S.text.trim(); $('ai').textContent = 'AI에게 물어볼 글 복사'; if (long) $('aimsg').textContent = S.msg || aiHint(); }
    $('lawnote').textContent = `${E.CHECKED}에 국가법령정보센터 원문과 대조해 줄인 요지입니다. 법령은 바뀔 수 있으니 게시 전에 현재 원문을 확인하세요.`;
    $('lt').textContent = `이 문구에 적용하는 조항 ${M.ids.length}개`;
    $('laws').innerHTML = M.ids.map(k => E.LAWS[k]).map(l => `<li><h3>${esc(l.name)}</h3><p>${esc(l.gist)}</p><a href="${esc(l.url)}" target="_blank" rel="noopener" style="color:inherit">${esc(l.cite)}</a>${l.sub ? `<br><span class="mut">${esc(l.sub)}</span>` : ''}</li>`).join('');
  }
  let aiState = 'wait';
  const aiHint = () => aiState === 'wait' ? 'AI 연결을 확인하고 있습니다. 지금 보이는 표시는 규칙으로 찾은 결과입니다.' : aiState === 'none' ? '지금은 규칙으로만 찾은 결과입니다. 돌려 말한 표현까지 보려면 요청 글을 복사해 평소 쓰는 AI 대화창에 붙여 넣으세요.' : '지금은 규칙으로만 찾은 결과입니다. 돌려 말한 표현은 AI 점검을 눌러야 찾을 수 있습니다.';

  async function askAI(st, only, signal) {
    const ss = E.sentences(st.text);
    return E.validateAI(await sample.json(E.buildPrompt(ss, st.mode, only), { signal, cache: false }), ss, st.mode);
  }
  async function copyAsk() {
    try { await navigator.clipboard.writeText(E.buildAsk(sents(), S.mode)); S.msg = '복사했습니다. AI 대화창에 붙여 넣고, 답을 보고 문장을 직접 고치세요. AI도 놓치거나 잘못 볼 수 있습니다.'; }
    catch { S.msg = '복사하지 못했습니다. 브라우저에서 클립보드 사용을 허용해 주세요.'; }
    draw();
  }
  async function runAI() {
    if (busy) { busy.abort(); busy = null; S.msg = 'AI 점검을 멈췄습니다.'; return draw(); }
    if (aiState === 'none') return copyAsk();
    if (!sample) return;
    const st = S, ctl = new AbortController(); busy = ctl; st.msg = 'AI가 문장을 읽고 있습니다. 보통 1분 안에 끝납니다.'; draw();
    try {
      const r = await askAI(st, null, ctl.signal);
      if (S !== st || ctl.signal.aborted) return;
      // 다시 점검할 때는 지난 AI 결과를 지우고, 사람이 정한 문장은 그대로 둡니다.
      for (const i in st.find) { if (st.done[i]) continue; st.find[i] = st.find[i].filter(f => f.by === 'rule'); if (!st.find[i].length) delete st.find[i]; }
      let added = 0;
      for (const f of r.findings) {
        if (st.done[f.i]) continue;
        const cur = st.find[f.i] || [];
        if (cur.some(c => c.law === f.law || (f.a < c.b && f.b > c.a))) continue;
        (st.find[f.i] = [...cur, f]); added++;
      }
      const put = rw => { for (const i in rw) if (st.find[i] && !st.done[i] && rw[i]) st.edit[i] = rw[i]; };
      put(r.rewrites);
      // 제안한 문장을 규칙으로 다시 보고, 걸리면 그 문장만 한 번 더 고쳐 달라고 합니다.
      const again = Object.keys(r.rewrites).map(Number).filter(i => st.find[i] && !st.done[i] && r.rewrites[i] && E.checkSentence(r.rewrites[i], st.mode).length);
      if (again.length) { const r2 = await askAI(st, again, ctl.signal); if (S !== st || ctl.signal.aborted) return; put(Object.fromEntries(Object.entries(r2.rewrites).filter(([i, t]) => again.includes(+i) && !E.checkSentence(t, st.mode).length))); }
      st.ai = true;
      st.msg = `AI가 표현 ${added}개를 더 찾았습니다.${r.dropped ? ` 원문이나 조항이 맞지 않는 답 ${r.dropped}개는 버렸습니다.` : ''} AI도 놓치거나 잘못 볼 수 있습니다.`;
    } catch (e) {
      if (S === st && !ctl.signal.aborted) st.msg = e?.code === 'not_granted' ? 'AI 사용을 허용하지 않아 규칙 점검 결과만 보입니다.' : e?.code === 'rate_limited' ? 'AI 사용 한도에 닿았습니다. 잠시 뒤 다시 눌러 주세요.' : 'AI 답을 받지 못했습니다. 다시 눌러 주세요. 규칙 점검 결과는 그대로입니다.';
    } finally { if (busy === ctl) { busy = null; draw(); save(); } }
  }
  // 쓰던 글은 이 브라우저에만 저장합니다.
  const save = () => { try { S.isSample && !Object.keys(S.done).length ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify(S)); } catch {} window.claude?.hot?.snapshot(() => S); };
  const go = st => { busy?.abort(); busy = null; S = st; draw(); save(); };
  const jump = id => { const e = $(id); if (!e) return; e.scrollIntoView({ block: 'start' }); e.focus({ preventScroll: true }); };
  const keepUndo = () => { undo = S.isSample || !S.text.trim() ? undo : S; };
  function finish(i, dec, reason) {
    if (dec) S.dec[i] = dec;
    if (reason !== undefined) S.reason[i] = reason;
    S.done[i] = true; draw(); save();
    const e = $('s' + i); e?.focus({ preventScroll: true });
    if (e && e.getBoundingClientRect().top < 0) e.scrollIntoView({ block: 'start' });
  }

  // 빈 칸으로 누르면 무엇을 적어야 하는지 그 칸에서 알린다
  const need = (e, text) => { e.setCustomValidity(text); e.reportValidity(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('button,mark'); if (!b) return;
    const d = b.dataset;
    if (d.mode) {
      if (d.mode === S.mode) return;
      return S.isSample || !S.text.trim() ? go({ ...fresh(d.mode, SAMPLES[d.mode].text, true) }) : go(carry(S, { ...fresh(d.mode, S.text, false), view: S.view }));
    }
    if (d.go) return jump('s' + d.go);
    if (d.redo) { delete S.done[d.redo]; draw(); save(); return jump('s' + d.redo); }
    if (d.false) return finish(d.false, 'keep', '잘못 잡은 표현');
    if (d.keep) { const v = $('w' + d.keep).value.trim(); return v ? finish(d.keep, 'keep', v) : need($('w' + d.keep), d.keep[0] === 'm' ? '확인한 내용을 적어 주세요.' : '유지하는 근거를 적어 주세요.'); }
    if (d.dec) {
      const i = d.i;
      if (d.dec === 'cut') return finish(i, 'cut');
      if (d.dec === 'fix') return (S.edit[i] || '').trim() ? finish(i, 'fix') : need($('e' + i), '바꿔 쓸 문장을 적어 주세요.');
      const open = S.dec[i] !== 'keep'; if (open) S.dec[i] = 'keep'; else delete S.dec[i];
      b.setAttribute('aria-pressed', open); $('k' + i).hidden = !open; if (open) $('w' + i).focus();
      save();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.target.dataset?.go && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
    if (e.target.dataset?.why && e.key === 'Enter' && !e.isComposing) document.querySelector(`[data-keep="${e.target.dataset.why}"]`).click();
  });
  document.addEventListener('input', e => {
    const t = e.target; t.setCustomValidity?.('');
    if (t.dataset.edit) { S.edit[t.dataset.edit] = t.value; $('r' + t.dataset.edit).textContent = leftover(t.dataset.edit); }
    if (t.dataset.why) S.reason[t.dataset.why] = t.value;
    if (t.id !== 'src') save();
    else { draft = t.value; try { localStorage.setItem(KEY + '-draft', t.value); } catch {} window.claude?.hot?.snapshot(() => ({ ...S, draft })); }
  });
  const dropDraft = () => { draft = null; try { localStorage.removeItem(KEY + '-draft'); } catch {} };
  $('run').onclick = () => {
    const t = $('src').value; if (!t.trim()) return need($('src'), '점검할 문구를 적어 주세요.');
    const same = S.isSample && t === S.text; dropDraft();
    go(same ? { ...S, view: 'proof' } : carry(S, fresh(S.mode, t, false))); scrollTo(0, 0);
  };
  $('sample').onclick = () => { keepUndo(); dropDraft(); go(fresh(S.mode, SAMPLES[S.mode].text, true)); };
  $('clear').onclick = () => { if ($('src').value !== S.text) S = { ...S, text: $('src').value, isSample: false, find: {}, done: {}, dec: {} }; keepUndo(); dropDraft(); go({ ...fresh(S.mode, '', false), view: 'edit' }); $('src').focus(); };
  $('undo').onclick = () => { const u = undo; undo = null; dropDraft(); go({ ...u, view: 'edit' }); };
  $('back').onclick = () => { go({ ...S, view: 'edit', msg: '' }); $('src').focus(); if (S.isSample) $('src').select(); };
  $('next').onclick = () => { const n = todo()[0]; jump(n === undefined ? 'fin' : 's' + n); };
  $('ai').onclick = runAI;
  const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); $('cmsg').textContent = ok; } catch { $('cmsg').textContent = '복사하지 못했습니다. 글을 직접 선택해 주세요.'; } };
  const D = { fix: '수정', cut: '삭제', keep: '유지' };
  const cell = v => { v = String(v ?? '').replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(v) ? "'" + v : v; };
  const log = () => {
    const now = new Date(), day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const f = flagged().map(s => { const i = s.i, k = settled(i) ? S.dec[i] : ''; return [day, E.MODES[S.mode].label, s.text, S.find[i].map(f => f.quote).join(', '), S.find[i].map(f => E.LAWS[f.law].cite).join(', '), D[k] || '미정', k === 'fix' ? S.edit[i] : '', k === 'keep' ? S.reason[i] : k === 'fix' ? leftover(i) : '']; });
    const m = miss().map(x => { const i = 'm' + x.law; return [day, E.MODES[S.mode].label, '(전체)', x.title, E.LAWS[x.law].cite, settled(i) ? '확인' : '미정', '', settled(i) ? S.reason[i] : '']; });
    return [['점검일', '종류', '원문', '표현', '관련 조항', '결정', '수정 문장', '근거와 메모'], ...f, ...m].map(r => r.map(cell).join('\t')).join('\n');
  };
  $('c1').onclick = () => copy($('out').textContent, todo().length ? '초안을 복사했습니다. 아직 정하지 않은 항목이 있습니다.' : '최종 문구를 복사했습니다.');
  $('c2').onclick = () => copy(log(), '점검 기록을 복사했습니다. 구글 시트나 엑셀에 붙여 넣으세요.');

  const valid = d => d && Object.hasOwn(E.MODES, d.mode) && typeof d.text === 'string' && d.find && d.done;
  const start = d => {
    try { d ??= JSON.parse(localStorage.getItem(KEY)); draft = d?.draft ?? localStorage.getItem(KEY + '-draft'); } catch {}
    if (valid(d)) S = d;
    if (S.msg.startsWith('AI가 문장을')) S.msg = '';
    if (draft) S.view = 'edit';
    draw(); if (draft) $('src').value = draft;
  };
  // 따라 하기(tour.js)가 쓴다. 직접 넣은 글이 있으면 '지운 글 되돌리기'로 되찾을 수 있게 남긴다.
  window.medicalDemo = { untouched: () => S.isSample && S.view === 'proof' && !Object.keys(S.done).length, reset() { keepUndo(); dropDraft(); go(fresh('hosp', SAMPLES.hosp.text, true)); } };
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
  (async () => { try { sample = await window.claude?.use?.('sample') || null; } catch { sample = null; } aiState = sample ? 'ok' : 'none'; $('where').textContent = sample ? 'AI 점검을 누를 때만 글이 Claude로 전송됩니다.' : '글은 이 브라우저 밖으로 전송되지 않습니다.'; draw(); })();
}
