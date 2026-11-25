/* LinkSave — links com categorias, busca, destaques e pré-visualização */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};
const norm = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const EMOJIS = ['📁', '💻', '🎨', '📚', '🎬', '🛒', '🧰', '📰', '🎵', '✈️', '🍳', '💡'];
const GRADIENTES = [['#3d5afe', '#00b0ff'], ['#ff4081', '#ff9100'], ['#00c853', '#00b8d4'], ['#7c4dff', '#e040fb'], ['#ff6d00', '#ffd600'], ['#263238', '#546e7a'], ['#d50000', '#ff6e40'], ['#2962ff', '#7c4dff']];

let categorias = banco.ler('ls_categorias', null) ?? [
  { id: 'dev', nome: 'Desenvolvimento', emoji: '💻' }, { id: 'design', nome: 'Design', emoji: '🎨' },
  { id: 'estudos', nome: 'Estudos', emoji: '📚' }, { id: 'ferramentas', nome: 'Ferramentas', emoji: '🧰' }
];
let links = banco.ler('ls_links', null) ?? [
  { id: 1, url: 'https://developer.mozilla.org/pt-BR/', titulo: 'MDN Web Docs', desc: 'Documentação de referência de HTML, CSS e JavaScript.', cat: 'dev', imp: true, visitas: 12, criado: Date.now() - 9e8 },
  { id: 2, url: 'https://github.com/IamViniciusLima05', titulo: 'Meu GitHub', desc: 'Todos os meus projetos e repositórios.', cat: 'dev', imp: true, visitas: 30, criado: Date.now() - 8e8 },
  { id: 3, url: 'https://fonts.google.com', titulo: 'Google Fonts', desc: 'Fontes gratuitas para usar nos sites.', cat: 'design', imp: false, visitas: 7, criado: Date.now() - 7e8 },
  { id: 4, url: 'https://coolors.co', titulo: 'Coolors', desc: 'Gerador de paletas de cores.', cat: 'design', imp: false, visitas: 4, criado: Date.now() - 6e8 },
  { id: 5, url: 'https://web.dev/learn/css', titulo: 'Aprenda CSS (web.dev)', desc: 'Curso completo e gratuito de CSS do Google.', cat: 'estudos', imp: false, visitas: 3, criado: Date.now() - 5e8 },
  { id: 6, url: 'https://caniuse.com', titulo: 'Can I use', desc: 'Veja quais navegadores suportam cada recurso.', cat: 'ferramentas', imp: false, visitas: 9, criado: Date.now() - 4e8 },
  { id: 7, url: 'https://squoosh.app', titulo: 'Squoosh', desc: 'Comprime imagens direto no navegador.', cat: 'ferramentas', imp: true, visitas: 5, criado: Date.now() - 3e8 },
  { id: 8, url: 'https://viniciuslimadev.netlify.app', titulo: 'Meu portfólio', desc: 'Site com meus trabalhos e contato.', cat: 'dev', imp: false, visitas: 2, criado: Date.now() - 2e8 }
];
const salvar = () => { banco.salvar('ls_links', links); banco.salvar('ls_categorias', categorias); };
const estado = { cat: 'todos', busca: '', ordem: 'recentes', vista: banco.ler('ls_vista', 'grade') };

/* Normaliza o endereço e extrai o domínio */
function normalizarUrl(t) {
  let s = String(t || '').trim();
  if (!s) return null;
  if (!/^[a-z][\w+.-]*:\/\//i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.')) return null; return u; } catch { return null; }
}
const dominio = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
function tituloDaUrl(u) {
  const partes = u.pathname.split('/').filter(Boolean);
  const base = u.hostname.replace(/^www\./, '').split('.')[0];
  const ult = partes.length ? decodeURIComponent(partes[partes.length - 1]).replace(/[-_]+/g, ' ').replace(/\.\w+$/, '') : '';
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  return ult && ult.length > 2 ? `${cap(ult)} · ${cap(base)}` : cap(base);
}
function gradiente(d) { let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0; return GRADIENTES[h % GRADIENTES.length]; }
function destacar(texto, termo) {
  if (!termo) return escapar(texto);
  const i = norm(texto).indexOf(norm(termo));
  if (i < 0) return escapar(texto);
  return escapar(texto.slice(0, i)) + '<mark>' + escapar(texto.slice(i, i + termo.length)) + '</mark>' + escapar(texto.slice(i + termo.length));
}
const ICO = {
  estrela: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
  editar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>'
};

function cardHTML(l, previa = false) {
  const d = dominio(l.url), [a, b] = gradiente(d), cat = categorias.find((c) => c.id === l.cat);
  const t = previa ? '' : estado.busca;
  return `<li class="card ${l.imp ? 'imp' : ''}" style="--a:${a};--b:${b}">
    <div class="capa" data-dominio="${escapar(d.split('.')[0])}"><span>${escapar(d)}</span></div>
    <div class="corpo">
      <div class="site"><span class="fav"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(d)}&sz=64" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${escapar(d.charAt(0).toUpperCase())}'))"></span><span>${destacar(d, t)}</span></div>
      <h2><a href="${escapar(l.url)}" target="_blank" rel="noopener noreferrer" data-visitar="${l.id}">${destacar(l.titulo, t)}</a></h2>
      <p>${destacar(l.desc || 'Sem descrição', t)}</p>
      <div class="meta"><span class="chip">${cat ? `${cat.emoji} ${escapar(cat.nome)}` : 'Sem categoria'}</span><span>${l.visitas ? `${l.visitas} ${l.visitas === 1 ? 'visita' : 'visitas'}` : 'nunca aberto'}</span></div>
    </div>
    ${previa ? '' : `<div class="acoes-card">
      <button class="estrela" data-imp="${l.id}" aria-pressed="${!!l.imp}" aria-label="${l.imp ? 'Tirar dos importantes' : 'Marcar como importante'}" title="Importante">${ICO.estrela}</button>
      <button data-copiar="${l.id}" aria-label="Copiar link" title="Copiar link">${ICO.copiar}</button>
      <button data-editar="${l.id}" aria-label="Editar link" title="Editar">${ICO.editar}</button>
    </div>`}
  </li>`;
}

function filtrados() {
  const t = norm(estado.busca);
  let l = links.filter((x) => (estado.cat === 'todos' || (estado.cat === 'importantes' ? x.imp : x.cat === estado.cat)) &&
    (!t || norm(x.titulo).includes(t) || norm(x.url).includes(t) || norm(x.desc).includes(t) || norm(categorias.find((c) => c.id === x.cat)?.nome).includes(t)));
  const ord = { recentes: (a, b) => b.criado - a.criado, visitados: (a, b) => b.visitas - a.visitas, az: (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR') };
  return l.sort((a, b) => (estado.ordem === 'recentes' ? (b.imp - a.imp) || ord.recentes(a, b) : ord[estado.ordem](a, b)));
}

function desenhar() {
  const n = (f) => links.filter(f).length;
  $('#menu').innerHTML = `<li><button data-cat="todos" aria-current="${estado.cat === 'todos'}">🗂️ Todos<span class="n">${links.length}</span></button></li>
    <li><button data-cat="importantes" aria-current="${estado.cat === 'importantes'}">⭐ Importantes<span class="n">${n((x) => x.imp)}</span></button></li>
    <li class="sep" role="separator"></li>` +
    categorias.map((c) => `<li><button data-cat="${c.id}" aria-current="${estado.cat === c.id}">${c.emoji} ${escapar(c.nome)}<span class="n">${n((x) => x.cat === c.id)}</span><span class="cat-x" data-del-cat="${c.id}" role="button" aria-label="Excluir categoria ${escapar(c.nome)}" title="Excluir categoria">✕</span></button></li>`).join('');
  const cat = categorias.find((c) => c.id === estado.cat);
  const l = filtrados();
  $('#titulo').innerHTML = `${estado.cat === 'todos' ? 'Todos os links' : estado.cat === 'importantes' ? '⭐ Importantes' : `${cat.emoji} ${escapar(cat.nome)}`}<small>${l.length}</small>`;
  const ul = $('#links');
  ul.className = `links ${estado.vista}`;
  ul.innerHTML = l.length ? l.map((x) => cardHTML(x)).join('') : `<li class="vazio">${links.length ? 'Nenhum link encontrado.' : 'Nenhum link salvo ainda.'}</li>`;
  $$('[data-vista]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vista === estado.vista));
}

/* Eventos da lista */
$('#links').addEventListener('click', async (e) => {
  const v = e.target.closest('[data-visitar]');
  if (v) { const l = links.find((x) => x.id === +v.dataset.visitar); l.visitas++; salvar(); setTimeout(desenhar, 300); return; }
  const imp = e.target.closest('[data-imp]');
  if (imp) { const l = links.find((x) => x.id === +imp.dataset.imp); l.imp = !l.imp; salvar(); desenhar(); toast(l.imp ? '⭐ Marcado como importante' : 'Removido dos importantes'); return; }
  const cp = e.target.closest('[data-copiar]');
  if (cp) { const l = links.find((x) => x.id === +cp.dataset.copiar); try { await navigator.clipboard.writeText(l.url); toast('Link copiado!'); } catch { toast('Não foi possível copiar'); } return; }
  const ed = e.target.closest('[data-editar]');
  if (ed) abrir(links.find((x) => x.id === +ed.dataset.editar));
});
$('#links').addEventListener('auxclick', (e) => { const v = e.target.closest('[data-visitar]'); if (v && e.button === 1) { links.find((x) => x.id === +v.dataset.visitar).visitas++; salvar(); } });
$('#menu').addEventListener('click', (e) => {
  const del = e.target.closest('[data-del-cat]');
  if (del) {
    e.stopPropagation();
    const c = categorias.find((x) => x.id === del.dataset.delCat);
    if (!del.classList.contains('confirmar')) { del.classList.add('confirmar'); del.textContent = 'excluir?'; setTimeout(() => { if (del.isConnected) { del.classList.remove('confirmar'); del.textContent = '✕'; } }, 3000); return; }
    categorias = categorias.filter((x) => x !== c);
    links.forEach((l) => { if (l.cat === c.id) l.cat = ''; });
    if (estado.cat === c.id) estado.cat = 'todos';
    salvar(); desenhar(); toast(`Categoria “${c.nome}” excluída. Os links continuam salvos.`);
    return;
  }
  const b = e.target.closest('[data-cat]');
  if (b) { estado.cat = b.dataset.cat; desenhar(); $('#lateral').classList.remove('aberta'); }
});
$('#busca').addEventListener('input', (e) => { estado.busca = e.target.value.trim(); desenhar(); });
$('#ordem').addEventListener('change', (e) => { estado.ordem = e.target.value; desenhar(); });
$$('[data-vista]').forEach((b) => b.addEventListener('click', () => { estado.vista = b.dataset.vista; banco.salvar('ls_vista', estado.vista); desenhar(); }));
$('#abrir-menu').addEventListener('click', () => $('#lateral').classList.toggle('aberta'));
document.addEventListener('click', (e) => { if (!e.target.closest('#lateral, #abrir-menu')) $('#lateral').classList.remove('aberta'); });
document.addEventListener('keydown', (e) => { if (e.key === '/' && !e.target.matches('input, textarea, select') && !$('dialog[open]')) { e.preventDefault(); $('#busca').focus(); } });

/* Formulário com pré-visualização */
const dlg = $('#dlg');
let editando = null;
function opcoesCategoria(sel) {
  $('#f-cat').innerHTML = '<option value="">Sem categoria</option>' + categorias.map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.emoji} ${escapar(c.nome)}</option>`).join('');
}
function previa() {
  const u = normalizarUrl($('#f-url').value);
  const l = { id: 0, url: u ? u.href : 'https://exemplo.com', titulo: $('#f-titulo').value.trim() || (u ? tituloDaUrl(u) : 'Título do link'), desc: $('#f-desc').value.trim(), cat: $('#f-cat').value, imp: $('#f-imp').checked, visitas: editando?.visitas || 0 };
  $('#previa').innerHTML = `<ul class="links grade">${cardHTML(l, true)}</ul>`;
}
function abrir(l = null) {
  editando = l;
  $('#dlg-titulo').textContent = l ? 'Editar link' : 'Salvar link';
  $('#f-url').value = l?.url || ''; $('#f-titulo').value = l?.titulo || ''; $('#f-desc').value = l?.desc || ''; $('#f-imp').checked = !!l?.imp;
  opcoesCategoria(l ? l.cat : (categorias.some((c) => c.id === estado.cat) ? estado.cat : ''));
  $('#f-erro').textContent = ''; $('#f-url').removeAttribute('aria-invalid');
  $('#f-excluir').hidden = !l; $('#f-excluir').textContent = 'Excluir';
  previa();
  dlg.showModal();
  if (!l) $('#f-url').focus();
}
$('#novo').addEventListener('click', () => abrir());
$('#form').addEventListener('input', previa);
$('#form').addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'salvar') return;
  const u = normalizarUrl($('#f-url').value);
  if (!u) { e.preventDefault(); $('#f-erro').textContent = 'Digite um endereço válido, ex.: exemplo.com.br'; $('#f-url').setAttribute('aria-invalid', 'true'); $('#f-url').focus(); return; }
  const dup = links.find((l) => l !== editando && l.url.replace(/\/$/, '') === u.href.replace(/\/$/, ''));
  if (dup) { e.preventDefault(); $('#f-erro').textContent = `Esse link já está salvo como “${dup.titulo}”.`; }
});
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'salvar') return;
  const u = normalizarUrl($('#f-url').value);
  if (!u) return;
  const dados = { url: u.href, titulo: $('#f-titulo').value.trim() || tituloDaUrl(u), desc: $('#f-desc').value.trim(), cat: $('#f-cat').value, imp: $('#f-imp').checked };
  if (editando) Object.assign(editando, dados);
  else links.push({ id: Date.now(), visitas: 0, criado: Date.now(), ...dados });
  salvar(); desenhar(); toast(editando ? 'Link atualizado' : 'Link salvo!');
});
$('#f-excluir').addEventListener('click', (e) => {
  if (e.target.textContent !== 'Confirmar exclusão') { e.target.textContent = 'Confirmar exclusão'; return; }
  links = links.filter((l) => l !== editando); salvar(); dlg.close(); desenhar(); toast('Link excluído');
});

/* Nova categoria */
$('#dc-emojis').innerHTML = EMOJIS.map((em, i) => `<label><input type="radio" name="emoji" value="${em}" ${i === 0 ? 'checked' : ''}><span>${em}</span></label>`).join('');
$('#nova-cat').addEventListener('click', () => { $('#dc-nome').value = ''; $('#dlg-cat').showModal(); });
$('#dlg-cat').addEventListener('close', () => {
  if ($('#dlg-cat').returnValue !== 'salvar') return;
  const nome = $('#dc-nome').value.trim();
  if (!nome) return;
  if (categorias.some((c) => norm(c.nome) === norm(nome))) { toast('Essa categoria já existe'); return; }
  const c = { id: Date.now().toString(36), nome, emoji: document.querySelector('[name=emoji]:checked').value };
  categorias.push(c); estado.cat = c.id; salvar(); desenhar(); $('#lateral').classList.remove('aberta');
});
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

let timerToast;
function toast(msg) { const t = $('#toast'); (document.querySelector('dialog[open]') || document.body).append(t); t.textContent = msg; t.hidden = false; clearTimeout(timerToast); timerToast = setTimeout(() => { t.hidden = true; }, 2600); }

desenhar();
