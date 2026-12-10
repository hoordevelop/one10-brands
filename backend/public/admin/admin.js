(() => {
  'use strict';

  const state = {
    accessToken: null,
    user: null,
    activeTab: 'overview',
    filters: {
      inquiryStatus: '',
      inquirySearch: '',
      quoteStatus: '',
      quoteSearch: '',
    },
  };

  const els = {
    loginView: document.getElementById('login-view'),
    appShell: document.getElementById('app-shell'),
    loginForm: document.getElementById('login-form'),
    loginError: document.getElementById('login-error'),
    loginBtn: document.getElementById('login-btn'),
    sidebarNav: document.getElementById('sidebar-nav'),
    adminUserLabel: document.getElementById('admin-user-label'),
    logoutBtn: document.getElementById('logout-btn'),
    refreshBtn: document.getElementById('refresh-btn'),
    pageTitle: document.getElementById('page-title'),
    pageSubtitle: document.getElementById('page-subtitle'),
    tabContent: document.getElementById('tab-content'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalClose: document.getElementById('modal-close'),
    toastRoot: document.getElementById('toast-root'),
  };

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString();
  }

  function toast(message, ok = true) {
    const node = document.createElement('div');
    node.className = `toast ${ok ? 'ok' : ''}`;
    node.textContent = message;
    els.toastRoot.appendChild(node);
    setTimeout(() => node.remove(), 3500);
  }

  function openModal(title, html) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = html;
    els.modalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    els.modalBackdrop.classList.add('hidden');
    els.modalBody.innerHTML = '';
  }

  async function apiFetch(path, options = {}, allowRetry = true) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.accessToken) {
      headers.Authorization = `Bearer ${state.accessToken}`;
    }

    const res = await fetch(path, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && allowRetry && path !== '/api/auth/login' && path !== '/api/auth/refresh') {
      const refreshed = await tryRefreshSession();
      if (refreshed) {
        return apiFetch(path, options, false);
      }
      showLogin();
      throw new Error('Session expired. Please sign in again.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function tryRefreshSession() {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.ok && data.accessToken) {
        state.accessToken = data.accessToken;
        state.user = data.user;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function showLogin() {
    state.accessToken = null;
    state.user = null;
    els.appShell.classList.add('hidden');
    els.loginView.classList.remove('hidden');
  }

  function showApp() {
    els.loginView.classList.add('hidden');
    els.appShell.classList.remove('hidden');
    els.adminUserLabel.textContent = state.user
      ? `${state.user.name} (${state.user.role}) · ${state.user.email}`
      : '';
    renderActiveTab();
  }

  const TAB_META = {
    overview: ['OVERVIEW', 'Real-time activity across tackle.fit inquiries, quote requests, services, and website status.'],
    website: ['WEBSITE CONTROL', 'Control hero copy, maintenance mode, announcement banner, section visibility, contact channels, social links, SEO & tracking pixels.'],
    inquiries: ['CONTACT INQUIRIES', 'Manage incoming customer inquiries from tackle.fit/contact and export to CSV.'],
    quotes: ['QUOTE REQUESTS', 'Review project scopes, issue quoted amounts, track proposal statuses, and export to CSV.'],
    services: ['SERVICES (CMS)', 'Dynamically add, edit, reorder, price, or toggle your live website services.'],
    pages: ['PAGES & LEGAL CMS', 'Edit /about, /privacy, /terms, or publish new pages with custom SEO metadata.'],
    content: ['PORTFOLIO, FAQS & REVIEWS', 'Publish real client case studies, manage FAQs, and curate client testimonials.'],
    security: ['SECURITY, KEYS & AUDIT LOGS', 'Change admin password, manage scoped API keys, inspect audit logs, and check HAIDER status.'],
  };

  function setTab(tab) {
    state.activeTab = tab;
    els.sidebarNav.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    const [title, subtitle] = TAB_META[tab] || ['STUDIO', ''];
    els.pageTitle.textContent = title;
    els.pageSubtitle.textContent = subtitle;
    renderActiveTab();
  }

  async function downloadCsv(url, filename) {
    const res = await fetch(url, {
      headers: state.accessToken ? { Authorization: `Bearer ${state.accessToken}` } : {},
      credentials: 'include',
    });
    if (!res.ok) throw new Error('CSV export failed.');
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  }

  async function renderActiveTab() {
    els.tabContent.innerHTML = '<div class="card empty">Loading live database records...</div>';
    try {
      switch (state.activeTab) {
        case 'overview':
          await renderOverview();
          break;
        case 'website':
          await renderWebsiteControl();
          break;
        case 'inquiries':
          await renderInquiries();
          break;
        case 'quotes':
          await renderQuotes();
          break;
        case 'services':
          await renderServices();
          break;
        case 'pages':
          await renderPages();
          break;
        case 'content':
          await renderContent();
          break;
        case 'security':
          await renderSecurity();
          break;
      }
    } catch (err) {
      els.tabContent.innerHTML = `<div class="card form-error">${esc(err.message)}</div>`;
    }
  }

  /* ==================== OVERVIEW ==================== */
  async function renderOverview() {
    const data = await apiFetch('/api/admin/overview');
    const m = data.metrics;
    const ai = data.ai;

    els.tabContent.innerHTML = `
      <div class="kpi-grid">
        <div class="card">
          <div class="kpi-label">Contact Inquiries</div>
          <div class="kpi-value">${m.inquiries.total}</div>
          <div class="kpi-sub">${m.inquiries.new} new awaiting response</div>
        </div>
        <div class="card">
          <div class="kpi-label">Quote Requests</div>
          <div class="kpi-value">${m.quotes.total}</div>
          <div class="kpi-sub">${m.quotes.new} new proposals</div>
        </div>
        <div class="card">
          <div class="kpi-label">Active Services</div>
          <div class="kpi-value">${m.services.active} / ${m.services.total}</div>
          <div class="kpi-sub">Synced live to tackle.fit &amp; HAIDER</div>
        </div>
        <div class="card">
          <div class="kpi-label">HAIDER AI Status</div>
          <div class="kpi-value">${ai.activeProvider ? esc(ai.activeProvider.toUpperCase()) : 'OFFLINE'}</div>
          <div class="kpi-sub">${ai.activeModel ? esc(ai.activeModel) : 'Add OpenAI, Gemini, or Groq key'} &middot; ${m.haider.sessions} chats</div>
        </div>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Recent Inquiries</h2>
        </div>
        ${
          data.recent.inquiries.length === 0
            ? '<div class="empty">No inquiries submitted yet.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Client</th><th>Business</th><th>Service</th><th>Source</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>${data.recent.inquiries
                  .map(
                    (i) => `<tr>
                    <td>${esc(i.fullName)}</td>
                    <td>${esc(i.businessName)}</td>
                    <td class="mono">${esc(i.serviceSlug)}</td>
                    <td><span class="pill">${esc(i.source)}</span></td>
                    <td><span class="pill ${i.status === 'NEW' ? 'pill-new' : 'pill-ok'}">${esc(i.status)}</span></td>
                    <td>${esc(formatDate(i.createdAt))}</td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Recent Quote Requests</h2>
        </div>
        ${
          data.recent.quotes.length === 0
            ? '<div class="empty">No quote requests submitted yet.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Reference</th><th>Business</th><th>Services</th><th>Quoted</th><th>Status</th><th>Date</th></tr></thead>
                <tbody>${data.recent.quotes
                  .map(
                    (q) => `<tr>
                    <td class="mono">${esc(q.referenceCode)}</td>
                    <td>${esc(q.businessName)}</td>
                    <td class="mono">${esc(q.serviceSlugs.join(', '))}</td>
                    <td>${q.quotedAmount ? `${esc(q.currency)} ${esc(q.quotedAmount)}` : '—'}</td>
                    <td><span class="pill ${q.status === 'NEW' ? 'pill-new' : 'pill-warn'}">${esc(q.status)}</span></td>
                    <td>${esc(formatDate(q.createdAt))}</td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>
    `;
  }

  /* ==================== INQUIRIES ==================== */
  async function renderInquiries() {
    const qs = new URLSearchParams({ limit: '50' });
    if (state.filters.inquiryStatus) qs.set('status', state.filters.inquiryStatus);
    if (state.filters.inquirySearch) qs.set('search', state.filters.inquirySearch);

    const res = await apiFetch(`/api/contact/inquiries?${qs.toString()}`);

    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">All Inquiries (${res.pagination.total})</h2>
          <div class="toolbar">
            <input id="inq-search" type="search" placeholder="Search name, business, email..." value="${esc(state.filters.inquirySearch)}" style="width:240px" />
            <select id="inq-status-filter" style="width:160px">
              <option value="">All Statuses</option>
              ${['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUALIFIED', 'CLOSED', 'SPAM', 'ARCHIVED']
                .map((s) => `<option value="${s}" ${state.filters.inquiryStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
            <button id="inq-filter-btn" class="btn btn-primary btn-sm" type="button">Filter</button>
            <button id="inq-export-btn" class="btn btn-ghost btn-sm" type="button">Export CSV</button>
          </div>
        </div>
        ${
          res.data.length === 0
            ? '<div class="empty">No matching inquiries found.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Client</th><th>Contact</th><th>Service</th><th>Budget</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${res.data
                  .map(
                    (i) => `<tr>
                    <td><strong>${esc(i.fullName)}</strong><br/><span class="brand-sub">${esc(i.businessName)}</span></td>
                    <td>${esc(i.email)}<br/><span class="mono">${esc(i.whatsapp)}</span></td>
                    <td class="mono">${esc(i.serviceSlug)}<br/><span class="pill">${esc(i.source)}</span></td>
                    <td>${esc(i.budget || '—')}</td>
                    <td><span class="pill ${i.status === 'NEW' ? 'pill-new' : 'pill-ok'}">${esc(i.status)}</span></td>
                    <td>
                      <button class="btn btn-ghost btn-sm" data-edit-inq="${esc(i.id)}">Manage</button>
                      <button class="btn btn-danger btn-sm" data-del-inq="${esc(i.id)}">Delete</button>
                    </td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>
    `;

    document.getElementById('inq-filter-btn').addEventListener('click', () => {
      state.filters.inquirySearch = document.getElementById('inq-search').value.trim();
      state.filters.inquiryStatus = document.getElementById('inq-status-filter').value;
      renderInquiries();
    });

    document.getElementById('inq-export-btn').addEventListener('click', async () => {
      try {
        await downloadCsv('/api/contact/inquiries/export.csv', 'one10-inquiries.csv');
        toast('Inquiries CSV exported.');
      } catch (err) {
        toast(err.message, false);
      }
    });

    els.tabContent.querySelectorAll('[data-edit-inq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = res.data.find((x) => x.id === btn.dataset.editInq);
        if (!item) return;
        openModal(
          `Inquiry · ${item.businessName}`,
          `<form id="edit-inq-form" class="stack-md">
            <div class="card">
              <div><strong>${esc(item.fullName)}</strong> (${esc(item.email)} &middot; ${esc(item.whatsapp)})</div>
              <div class="brand-sub" style="margin:6px 0">Service: ${esc(item.serviceSlug)} &middot; Budget: ${esc(item.budget || 'Not specified')}</div>
              <p style="white-space:pre-wrap;margin:10px 0 0">${esc(item.description)}</p>
            </div>
            <div class="form-grid">
              <div class="field"><label>Status</label>
                <select name="status">
                  ${['NEW', 'CONTACTED', 'IN_PROGRESS', 'QUALIFIED', 'CLOSED', 'SPAM', 'ARCHIVED']
                    .map((s) => `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field"><label>Priority</label>
                <select name="priority">
                  ${['LOW', 'MEDIUM', 'HIGH', 'URGENT']
                    .map((p) => `<option value="${p}" ${item.priority === p ? 'selected' : ''}>${p}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="field"><label>Internal Notes</label><textarea name="internalNotes">${esc(item.internalNotes || '')}</textarea></div>
            <button type="submit" class="btn btn-primary">Save Changes</button>
          </form>`
        );
        document.getElementById('edit-inq-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await apiFetch(`/api/contact/inquiries/${item.id}`, {
              method: 'PATCH',
              body: JSON.stringify({
                status: fd.get('status'),
                priority: fd.get('priority'),
                internalNotes: fd.get('internalNotes') || null,
              }),
            });
            closeModal();
            toast('Inquiry updated.');
            renderInquiries();
          } catch (err) {
            toast(err.message, false);
          }
        });
      });
    });

    els.tabContent.querySelectorAll('[data-del-inq]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this inquiry permanently?')) return;
        try {
          await apiFetch(`/api/contact/inquiries/${btn.dataset.delInq}`, { method: 'DELETE' });
          toast('Inquiry deleted.');
          renderInquiries();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });
  }

  /* ==================== QUOTES ==================== */
  async function renderQuotes() {
    const qs = new URLSearchParams({ limit: '50' });
    if (state.filters.quoteStatus) qs.set('status', state.filters.quoteStatus);
    if (state.filters.quoteSearch) qs.set('search', state.filters.quoteSearch);

    const res = await apiFetch(`/api/quotes?${qs.toString()}`);

    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Quote Requests (${res.pagination.total})</h2>
          <div class="toolbar">
            <input id="quote-search" type="search" placeholder="Search ref, business, email..." value="${esc(state.filters.quoteSearch)}" style="width:240px" />
            <select id="quote-status-filter" style="width:160px">
              <option value="">All Statuses</option>
              ${['NEW', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED', 'ARCHIVED']
                .map((s) => `<option value="${s}" ${state.filters.quoteStatus === s ? 'selected' : ''}>${s}</option>`)
                .join('')}
            </select>
            <button id="quote-filter-btn" class="btn btn-primary btn-sm" type="button">Filter</button>
            <button id="quote-export-btn" class="btn btn-ghost btn-sm" type="button">Export CSV</button>
          </div>
        </div>
        ${
          res.data.length === 0
            ? '<div class="empty">No matching quote requests found.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Ref</th><th>Client</th><th>Services</th><th>Budget / Timeline</th><th>Quoted</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${res.data
                  .map(
                    (q) => `<tr>
                    <td class="mono">${esc(q.referenceCode)}</td>
                    <td><strong>${esc(q.fullName)}</strong><br/><span class="brand-sub">${esc(q.businessName)} · ${esc(q.whatsapp)}</span></td>
                    <td class="mono">${esc(q.serviceSlugs.join(', '))}</td>
                    <td>${esc(q.budgetRange || '—')}<br/><span class="brand-sub">${esc(q.timeline || '')}</span></td>
                    <td>${q.quotedAmount ? `${esc(q.currency)} ${esc(q.quotedAmount)}` : '—'}</td>
                    <td><span class="pill ${q.status === 'NEW' ? 'pill-new' : 'pill-warn'}">${esc(q.status)}</span></td>
                    <td>
                      <button class="btn btn-ghost btn-sm" data-edit-quote="${esc(q.id)}">Manage</button>
                      <button class="btn btn-danger btn-sm" data-del-quote="${esc(q.id)}">Delete</button>
                    </td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>
    `;

    document.getElementById('quote-filter-btn').addEventListener('click', () => {
      state.filters.quoteSearch = document.getElementById('quote-search').value.trim();
      state.filters.quoteStatus = document.getElementById('quote-status-filter').value;
      renderQuotes();
    });

    document.getElementById('quote-export-btn').addEventListener('click', async () => {
      try {
        await downloadCsv('/api/quotes/export.csv', 'one10-quotes.csv');
        toast('Quotes CSV exported.');
      } catch (err) {
        toast(err.message, false);
      }
    });

    els.tabContent.querySelectorAll('[data-edit-quote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = res.data.find((x) => x.id === btn.dataset.editQuote);
        if (!q) return;
        openModal(
          `Quote ${q.referenceCode}`,
          `<form id="edit-quote-form" class="stack-md">
            <div class="card">
              <div><strong>${esc(q.fullName)}</strong> · ${esc(q.businessName)}</div>
              <div class="brand-sub">${esc(q.email)} · ${esc(q.whatsapp)} ${q.websiteUrl ? `· ${esc(q.websiteUrl)}` : ''}</div>
              <div class="mono" style="margin-top:8px">Services: ${esc(q.serviceSlugs.join(', '))}</div>
              <p style="white-space:pre-wrap;margin:10px 0 0">${esc(q.projectScope)}</p>
            </div>
            <div class="form-grid">
              <div class="field"><label>Status</label>
                <select name="status">
                  ${['NEW', 'REVIEWING', 'QUOTED', 'ACCEPTED', 'DECLINED', 'ARCHIVED']
                    .map((s) => `<option value="${s}" ${q.status === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field"><label>Quoted Amount</label><input name="quotedAmount" type="number" step="0.01" value="${esc(q.quotedAmount ?? '')}" placeholder="e.g. 1500" /></div>
              <div class="field"><label>Currency</label><input name="currency" value="${esc(q.currency || 'USD')}" maxlength="6" /></div>
            </div>
            <div class="field"><label>Internal Notes</label><textarea name="internalNotes">${esc(q.internalNotes || '')}</textarea></div>
            <button type="submit" class="btn btn-primary">Save Quote</button>
          </form>`
        );
        document.getElementById('edit-quote-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const rawAmt = String(fd.get('quotedAmount') || '').trim();
          try {
            await apiFetch(`/api/quotes/${q.id}`, {
              method: 'PATCH',
              body: JSON.stringify({
                status: fd.get('status'),
                quotedAmount: rawAmt ? Number(rawAmt) : null,
                currency: fd.get('currency') || 'USD',
                internalNotes: fd.get('internalNotes') || null,
              }),
            });
            closeModal();
            toast('Quote updated.');
            renderQuotes();
          } catch (err) {
            toast(err.message, false);
          }
        });
      });
    });

    els.tabContent.querySelectorAll('[data-del-quote]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this quote request?')) return;
        try {
          await apiFetch(`/api/quotes/${btn.dataset.delQuote}`, { method: 'DELETE' });
          toast('Quote deleted.');
          renderQuotes();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });
  }

  /* ==================== SERVICES CMS ==================== */
  async function renderServices() {
    const res = await apiFetch('/api/services?includeInactive=true');

    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Dynamic Services (${res.count})</h2>
          <button id="new-service-btn" class="btn btn-primary btn-sm" type="button">+ Add Service</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>#</th><th>Service</th><th>Slug</th><th>Covers</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${res.data
            .map(
              (s) => `<tr>
              <td class="mono">${String(s.displayOrder).padStart(2, '0')}</td>
              <td><strong>${esc(s.title)}</strong><br/><span class="brand-sub">${esc(s.subtitle)}</span></td>
              <td class="mono">${esc(s.slug)}</td>
              <td>${esc(s.covers.join(', '))}</td>
              <td>
                <span class="pill ${s.isActive ? 'pill-ok' : 'pill-new'}">${s.isActive ? 'ACTIVE' : 'HIDDEN'}</span>
                ${s.isFeatured ? '<span class="pill pill-warn">FEATURED</span>' : ''}
              </td>
              <td>
                <button class="btn btn-ghost btn-sm" data-edit-svc="${esc(s.id)}">Edit</button>
                <button class="btn btn-danger btn-sm" data-del-svc="${esc(s.id)}">Delete</button>
              </td>
            </tr>`
            )
            .join('')}</tbody>
        </table></div>
      </div>
    `;

    function openServiceModal(svc) {
      const isEdit = Boolean(svc);
      const stepsText = (svc?.processSteps || [
        { title: 'Discovery', description: 'Understand goals and baseline metrics.' },
      ])
        .map((st) => `${st.title} | ${st.description}`)
        .join('\n');

      openModal(
        isEdit ? `Edit Service · ${svc.title}` : 'Create New Service',
        `<form id="service-form" class="stack-md">
          <div class="form-grid">
            <div class="field"><label>Title</label><input name="title" required value="${esc(svc?.title || '')}" /></div>
            <div class="field"><label>Slug</label><input name="slug" required value="${esc(svc?.slug || '')}" placeholder="e.g. ai-automation" /></div>
            <div class="field"><label>Display Order</label><input name="displayOrder" type="number" value="${esc(svc?.displayOrder ?? res.count + 1)}" /></div>
            <div class="field"><label>Starting Price (Optional)</label><input name="startingPrice" value="${esc(svc?.startingPrice || '')}" placeholder="Custom scoped" /></div>
          </div>
          <div class="field"><label>Subtitle</label><input name="subtitle" required value="${esc(svc?.subtitle || '')}" /></div>
          <div class="field"><label>Intro</label><textarea name="intro" required>${esc(svc?.intro || '')}</textarea></div>
          <div class="field"><label>What It Covers (one per line)</label><textarea name="covers" required>${esc((svc?.covers || []).join('\n'))}</textarea></div>
          <div class="field"><label>Process Steps (one per line: Title | Description)</label><textarea name="processSteps" required>${esc(stepsText)}</textarea></div>
          <div class="field"><label>Fit Criteria (one per line)</label><textarea name="fitCriteria" required>${esc((svc?.fitCriteria || []).join('\n'))}</textarea></div>
          <div class="form-grid">
            <div class="field"><label>Pricing Note</label><input name="pricingNote" value="${esc(svc?.pricingNote || '')}" /></div>
            <div class="field"><label>Active</label>
              <select name="isActive">
                <option value="true" ${svc?.isActive !== false ? 'selected' : ''}>Active (Visible on site &amp; HAIDER)</option>
                <option value="false" ${svc?.isActive === false ? 'selected' : ''}>Hidden</option>
              </select>
            </div>
            <div class="field"><label>Featured on Home</label>
              <select name="isFeatured">
                <option value="false" ${!svc?.isFeatured ? 'selected' : ''}>No</option>
                <option value="true" ${svc?.isFeatured ? 'selected' : ''}>Yes</option>
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Service' : 'Create Service'}</button>
        </form>`
      );

      document.getElementById('service-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const lines = (v) =>
          String(v || '')
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean);

        const processSteps = lines(fd.get('processSteps')).map((line) => {
          const [title, ...rest] = line.split('|');
          return {
            title: (title || 'Step').trim(),
            description: (rest.join('|') || title || 'Execution step').trim(),
          };
        });

        const payload = {
          title: String(fd.get('title')).trim(),
          slug: String(fd.get('slug')).trim().toLowerCase(),
          displayOrder: Number(fd.get('displayOrder') || 0),
          subtitle: String(fd.get('subtitle')).trim(),
          intro: String(fd.get('intro')).trim(),
          covers: lines(fd.get('covers')),
          processSteps,
          fitCriteria: lines(fd.get('fitCriteria')),
          startingPrice: String(fd.get('startingPrice') || '').trim() || null,
          pricingNote: String(fd.get('pricingNote') || '').trim() || null,
          isActive: fd.get('isActive') === 'true',
          isFeatured: fd.get('isFeatured') === 'true',
        };

        try {
          await apiFetch(isEdit ? `/api/services/${svc.id}` : '/api/services', {
            method: isEdit ? 'PATCH' : 'POST',
            body: JSON.stringify(payload),
          });
          closeModal();
          toast(isEdit ? 'Service updated.' : 'Service created.');
          renderServices();
        } catch (err) {
          toast(err.message, false);
        }
      });
    }

    document.getElementById('new-service-btn').addEventListener('click', () => openServiceModal(null));
    els.tabContent.querySelectorAll('[data-edit-svc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const svc = res.data.find((x) => x.id === btn.dataset.editSvc);
        if (svc) openServiceModal(svc);
      });
    });
    els.tabContent.querySelectorAll('[data-del-svc]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this service?')) return;
        try {
          await apiFetch(`/api/services/${btn.dataset.delSvc}`, { method: 'DELETE' });
          toast('Service deleted.');
          renderServices();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });
  }

  /* ==================== WEBSITE CONTROL (VISUAL FORMS) ==================== */
  async function renderWebsiteControl() {
    const res = await apiFetch('/api/website/controls');
    const c = res.controls || {};
    const hero = c.hero || {};
    const banner = c.announcementBar || {};
    const sec = c.sections || {};
    const seo = c.seo || {};
    const analytics = c.analytics || {};
    const contact = res.contact || {};
    const social = contact.socialLinks || {};

    els.tabContent.innerHTML = `
      <form id="website-controls-form" class="stack-md">
        <div class="card stack-md">
          <div class="section-head">
            <h2 class="section-title">Site Status &amp; Announcement Bar</h2>
            <a href="/api/website/bootstrap" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Preview Live Bootstrap JSON</a>
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Maintenance Mode</label>
              <select name="maintenanceMode">
                <option value="false" ${!c.maintenanceMode ? 'selected' : ''}>Live (Publicly Accessible)</option>
                <option value="true" ${c.maintenanceMode ? 'selected' : ''}>Maintenance Mode ON</option>
              </select>
            </div>
            <div class="field">
              <label>Maintenance Notice</label>
              <input name="maintenanceMessage" value="${esc(c.maintenanceMessage || '')}" />
            </div>
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Announcement Bar</label>
              <select name="bannerEnabled">
                <option value="false" ${!banner.enabled ? 'selected' : ''}>Hidden</option>
                <option value="true" ${banner.enabled ? 'selected' : ''}>Visible on Top of Site</option>
              </select>
            </div>
            <div class="field"><label>Banner Message</label><input name="bannerText" value="${esc(banner.text || '')}" placeholder="e.g. Booking Q2 Meta &amp; Google Ads audits" /></div>
            <div class="field"><label>CTA Label</label><input name="bannerCtaLabel" value="${esc(banner.ctaLabel || '')}" /></div>
            <div class="field"><label>CTA Link</label><input name="bannerCtaHref" value="${esc(banner.ctaHref || '/contact')}" /></div>
          </div>
        </div>

        <div class="card stack-md">
          <h2 class="section-title">Homepage Hero &amp; Section Visibility</h2>
          <div class="form-grid">
            <div class="field"><label>Hero Eyebrow</label><input name="heroEyebrow" value="${esc(hero.eyebrow || '')}" /></div>
            <div class="field"><label>Hero Headline</label><input name="heroHeadline" value="${esc(hero.headline || '')}" /></div>
          </div>
          <div class="field"><label>Hero Subtitle</label><textarea name="heroSubtitle">${esc(hero.subtitle || '')}</textarea></div>
          <div class="form-grid">
            <div class="field"><label>Primary CTA Text</label><input name="primaryCtaLabel" value="${esc(hero.primaryCtaLabel || '')}" /></div>
            <div class="field"><label>Primary CTA Link</label><input name="primaryCtaHref" value="${esc(hero.primaryCtaHref || '/services')}" /></div>
            <div class="field"><label>Secondary CTA Text</label><input name="secondaryCtaLabel" value="${esc(hero.secondaryCtaLabel || '')}" /></div>
            <div class="field"><label>Secondary CTA Link</label><input name="secondaryCtaHref" value="${esc(hero.secondaryCtaHref || '/contact')}" /></div>
          </div>
          <div class="form-grid">
            ${[
              ['showServices', 'Services Section'],
              ['showWhyOne10', 'Why One10 Section'],
              ['showProcess', '5-Stage Process'],
              ['showPortfolio', 'Portfolio / Work'],
              ['showTestimonials', 'Client Testimonials'],
              ['showFaq', 'Homepage FAQ'],
              ['showQuoteCta', 'Quote Request CTA'],
            ]
              .map(
                ([k, label]) => `
              <div class="field">
                <label>${label}</label>
                <select name="${k}">
                  <option value="true" ${sec[k] !== false ? 'selected' : ''}>Visible</option>
                  <option value="false" ${sec[k] === false ? 'selected' : ''}>Hidden</option>
                </select>
              </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card stack-md">
          <h2 class="section-title">Contact Channels &amp; Social Profiles</h2>
          <div class="form-grid">
            <div class="field"><label>Public Email</label><input name="contactEmail" type="email" value="${esc(contact.email || '')}" /></div>
            <div class="field"><label>WhatsApp Number</label><input name="whatsappNumber" value="${esc(contact.whatsappNumber || '')}" /></div>
            <div class="field"><label>WhatsApp Link</label><input name="whatsappUrl" value="${esc(contact.whatsappUrl || '')}" /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label>Instagram URL</label><input name="instagram" value="${esc(social.instagram || '')}" placeholder="https://instagram.com/..." /></div>
            <div class="field"><label>Facebook URL</label><input name="facebook" value="${esc(social.facebook || '')}" placeholder="https://facebook.com/..." /></div>
            <div class="field"><label>LinkedIn URL</label><input name="linkedin" value="${esc(social.linkedin || '')}" placeholder="https://linkedin.com/company/..." /></div>
            <div class="field"><label>YouTube URL</label><input name="youtube" value="${esc(social.youtube || '')}" placeholder="https://youtube.com/..." /></div>
          </div>
        </div>

        <div class="card stack-md">
          <h2 class="section-title">Global SEO &amp; Analytics Tracking</h2>
          <div class="form-grid">
            <div class="field"><label>Default Meta Title</label><input name="seoTitle" value="${esc(seo.defaultTitle || '')}" /></div>
            <div class="field"><label>OG Share Image URL</label><input name="seoOgImage" value="${esc(seo.ogImageUrl || '')}" /></div>
          </div>
          <div class="field"><label>Default Meta Description</label><textarea name="seoDescription">${esc(seo.defaultDescription || '')}</textarea></div>
          <div class="form-grid">
            <div class="field"><label>Google Analytics (GA4 ID)</label><input name="gaId" value="${esc(analytics.googleAnalyticsId || '')}" placeholder="G-XXXXXXXXXX" /></div>
            <div class="field"><label>Google Tag Manager ID</label><input name="gtmId" value="${esc(analytics.googleTagManagerId || '')}" placeholder="GTM-XXXXXXX" /></div>
            <div class="field"><label>Meta Pixel ID</label><input name="metaPixelId" value="${esc(analytics.metaPixelId || '')}" placeholder="123456789012345" /></div>
          </div>
          <div>
            <button type="submit" class="btn btn-primary">Save All Website Controls</button>
          </div>
        </div>
      </form>
    `;

    document.getElementById('website-controls-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        maintenanceMode: fd.get('maintenanceMode') === 'true',
        maintenanceMessage: String(fd.get('maintenanceMessage') || '').trim(),
        announcementBar: {
          enabled: fd.get('bannerEnabled') === 'true',
          text: String(fd.get('bannerText') || '').trim(),
          ctaLabel: String(fd.get('bannerCtaLabel') || '').trim(),
          ctaHref: String(fd.get('bannerCtaHref') || '/contact').trim(),
        },
        hero: {
          eyebrow: String(fd.get('heroEyebrow') || '').trim(),
          headline: String(fd.get('heroHeadline') || '').trim(),
          subtitle: String(fd.get('heroSubtitle') || '').trim(),
          primaryCtaLabel: String(fd.get('primaryCtaLabel') || '').trim(),
          primaryCtaHref: String(fd.get('primaryCtaHref') || '/services').trim(),
          secondaryCtaLabel: String(fd.get('secondaryCtaLabel') || '').trim(),
          secondaryCtaHref: String(fd.get('secondaryCtaHref') || '/contact').trim(),
        },
        sections: {
          showServices: fd.get('showServices') === 'true',
          showWhyOne10: fd.get('showWhyOne10') === 'true',
          showProcess: fd.get('showProcess') === 'true',
          showPortfolio: fd.get('showPortfolio') === 'true',
          showTestimonials: fd.get('showTestimonials') === 'true',
          showFaq: fd.get('showFaq') === 'true',
          showQuoteCta: fd.get('showQuoteCta') === 'true',
        },
        seo: {
          defaultTitle: String(fd.get('seoTitle') || '').trim(),
          defaultDescription: String(fd.get('seoDescription') || '').trim(),
          ogImageUrl: String(fd.get('seoOgImage') || '').trim(),
        },
        analytics: {
          googleAnalyticsId: String(fd.get('gaId') || '').trim(),
          googleTagManagerId: String(fd.get('gtmId') || '').trim(),
          metaPixelId: String(fd.get('metaPixelId') || '').trim(),
        },
        contact: {
          email: String(fd.get('contactEmail') || '').trim(),
          whatsappNumber: String(fd.get('whatsappNumber') || '').trim(),
          whatsappUrl: String(fd.get('whatsappUrl') || '').trim(),
          socialLinks: {
            instagram: String(fd.get('instagram') || '').trim(),
            facebook: String(fd.get('facebook') || '').trim(),
            linkedin: String(fd.get('linkedin') || '').trim(),
            youtube: String(fd.get('youtube') || '').trim(),
          },
        },
      };

      try {
        await apiFetch('/api/website/controls', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('Website controls saved live.');
      } catch (err) {
        toast(err.message, false);
      }
    });
  }

  /* ==================== PAGES & LEGAL CMS ==================== */
  async function renderPages() {
    const res = await apiFetch('/api/pages?includeUnpublished=true');
    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Dynamic Pages &amp; Legal (${res.count})</h2>
          <button id="add-page-btn" class="btn btn-primary btn-sm" type="button">+ Create Page</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Route Slug</th><th>Title</th><th>SEO Meta Title</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>${res.data
            .map(
              (p) => `<tr>
              <td class="mono">/${esc(p.slug)}</td>
              <td><strong>${esc(p.title)}</strong><br/><span class="brand-sub">${esc(p.subtitle || '')}</span></td>
              <td>${esc(p.metaTitle || '—')}</td>
              <td><span class="pill ${p.isPublished ? 'pill-ok' : 'pill-new'}">${p.isPublished ? 'PUBLISHED' : 'DRAFT'}</span></td>
              <td>
                <button class="btn btn-ghost btn-sm" data-edit-page="${esc(p.id)}">Edit</button>
                <button class="btn btn-danger btn-sm" data-del-page="${esc(p.id)}">Delete</button>
              </td>
            </tr>`
            )
            .join('')}</tbody>
        </table></div>
      </div>
    `;

    function openPageModal(page) {
      const isEdit = Boolean(page);
      openModal(
        isEdit ? `Edit /${page.slug}` : 'Create Dynamic Page',
        `<form id="page-form" class="stack-md">
          <div class="form-grid">
            <div class="field"><label>Slug (URL)</label><input name="slug" required value="${esc(page?.slug || '')}" placeholder="e.g. about, privacy, terms" /></div>
            <div class="field"><label>Eyebrow</label><input name="eyebrow" value="${esc(page?.eyebrow || '')}" /></div>
          </div>
          <div class="field"><label>Page Title</label><input name="title" required value="${esc(page?.title || '')}" /></div>
          <div class="field"><label>Subtitle</label><input name="subtitle" value="${esc(page?.subtitle || '')}" /></div>
          <div class="field"><label>Page Body Content</label><textarea name="body" rows="7" required>${esc(page?.body || '')}</textarea></div>
          <div class="form-grid">
            <div class="field"><label>SEO Meta Title</label><input name="metaTitle" value="${esc(page?.metaTitle || '')}" /></div>
            <div class="field"><label>Status</label>
              <select name="isPublished">
                <option value="true" ${page?.isPublished !== false ? 'selected' : ''}>Published</option>
                <option value="false" ${page?.isPublished === false ? 'selected' : ''}>Draft</option>
              </select>
            </div>
          </div>
          <div class="field"><label>SEO Meta Description</label><textarea name="metaDescription" rows="2">${esc(page?.metaDescription || '')}</textarea></div>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Page' : 'Create Page'}</button>
        </form>`
      );

      document.getElementById('page-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await apiFetch(isEdit ? `/api/pages/${page.id}` : '/api/pages', {
            method: isEdit ? 'PATCH' : 'POST',
            body: JSON.stringify({
              slug: String(fd.get('slug')).trim().toLowerCase(),
              eyebrow: String(fd.get('eyebrow') || '').trim() || null,
              title: String(fd.get('title')).trim(),
              subtitle: String(fd.get('subtitle') || '').trim() || null,
              body: String(fd.get('body')).trim(),
              metaTitle: String(fd.get('metaTitle') || '').trim() || null,
              metaDescription: String(fd.get('metaDescription') || '').trim() || null,
              isPublished: fd.get('isPublished') === 'true',
            }),
          });
          closeModal();
          toast(isEdit ? 'Page updated.' : 'Page created.');
          renderPages();
        } catch (err) {
          toast(err.message, false);
        }
      });
    }

    document.getElementById('add-page-btn').addEventListener('click', () => openPageModal(null));
    els.tabContent.querySelectorAll('[data-edit-page]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = res.data.find((x) => x.id === btn.dataset.editPage);
        if (p) openPageModal(p);
      });
    });
    els.tabContent.querySelectorAll('[data-del-page]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this page?')) return;
        await apiFetch(`/api/pages/${btn.dataset.delPage}`, { method: 'DELETE' });
        toast('Page deleted.');
        renderPages();
      });
    });
  }

  /* ==================== PORTFOLIO, FAQS & TESTIMONIALS ==================== */
  async function renderContent() {
    const [faqsRes, portRes, revRes] = await Promise.all([
      apiFetch('/api/faqs?includeUnpublished=true'),
      apiFetch('/api/portfolio?includeUnpublished=true'),
      apiFetch('/api/testimonials?includeUnpublished=true'),
    ]);

    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Portfolio Projects (${portRes.count})</h2>
          <button id="add-port-btn" class="btn btn-primary btn-sm" type="button">+ Add Portfolio Project</button>
        </div>
        ${
          portRes.data.length === 0
            ? '<div class="empty">No real client case studies published yet. Add your first project to replace sample placeholders on tackle.fit/work.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Project</th><th>Industry</th><th>Services</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>${portRes.data
                  .map(
                    (p) => `<tr>
                    <td><strong>${esc(p.title)}</strong><br/><span class="brand-sub">${esc(p.clientName || '')}</span></td>
                    <td>${esc(p.industry || '—')}</td>
                    <td class="mono">${esc(p.serviceSlugs.join(', '))}</td>
                    <td><span class="pill ${p.isPublished ? 'pill-ok' : 'pill-new'}">${p.isPublished ? 'PUBLISHED' : 'DRAFT'}</span></td>
                    <td><button class="btn btn-danger btn-sm" data-del-port="${esc(p.id)}">Delete</button></td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Client Testimonials (${revRes.count})</h2>
          <button id="add-rev-btn" class="btn btn-primary btn-sm" type="button">+ Add Testimonial</button>
        </div>
        ${
          revRes.data.length === 0
            ? '<div class="empty">No client testimonials added yet. Add real client feedback and toggle Testimonials visible in Website Control.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Client</th><th>Quote</th><th>Rating</th><th>Actions</th></tr></thead>
                <tbody>${revRes.data
                  .map(
                    (r) => `<tr>
                    <td><strong>${esc(r.clientName)}</strong><br/><span class="brand-sub">${esc([r.role, r.companyName].filter(Boolean).join(' · '))}</span></td>
                    <td>${esc(r.quote.slice(0, 140))}</td>
                    <td>${esc(r.rating)} / 5</td>
                    <td><button class="btn btn-danger btn-sm" data-del-rev="${esc(r.id)}">Delete</button></td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">FAQs (${faqsRes.count})</h2>
          <button id="add-faq-btn" class="btn btn-primary btn-sm" type="button">+ Add FAQ</button>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Question</th><th>Category</th><th>Home</th><th>Actions</th></tr></thead>
          <tbody>${faqsRes.data
            .map(
              (f) => `<tr>
              <td><strong>${esc(f.question)}</strong><br/><span class="brand-sub">${esc(f.answer.slice(0, 120))}</span></td>
              <td class="mono">${esc(f.category)}</td>
              <td>${f.showOnHome ? '<span class="pill pill-ok">HOME</span>' : '—'}</td>
              <td><button class="btn btn-danger btn-sm" data-del-faq="${esc(f.id)}">Delete</button></td>
            </tr>`
            )
            .join('')}</tbody>
        </table></div>
      </div>
    `;

    document.getElementById('add-port-btn').addEventListener('click', () => {
      openModal(
        'Add Portfolio Project',
        `<form id="port-form" class="stack-md">
          <div class="form-grid">
            <div class="field"><label>Title</label><input name="title" required /></div>
            <div class="field"><label>Slug</label><input name="slug" required placeholder="client-growth-case" /></div>
            <div class="field"><label>Client Name</label><input name="clientName" /></div>
            <div class="field"><label>Industry</label><input name="industry" /></div>
          </div>
          <div class="field"><label>Service Slugs (comma separated)</label><input name="serviceSlugs" placeholder="meta-ads, website-development" /></div>
          <div class="field"><label>Summary</label><textarea name="summary" required></textarea></div>
          <div class="field"><label>Key Results (one per line)</label><textarea name="results" placeholder="3.2x qualified leads in 60 days"></textarea></div>
          <button type="submit" class="btn btn-primary">Publish Project</button>
        </form>`
      );
      document.getElementById('port-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await apiFetch('/api/portfolio', {
            method: 'POST',
            body: JSON.stringify({
              title: fd.get('title'),
              slug: String(fd.get('slug')).trim().toLowerCase(),
              clientName: fd.get('clientName') || null,
              industry: fd.get('industry') || null,
              serviceSlugs: String(fd.get('serviceSlugs') || '')
                .split(',')
                .map((x) => x.trim())
                .filter(Boolean),
              summary: fd.get('summary'),
              results: String(fd.get('results') || '')
                .split('\n')
                .map((x) => x.trim())
                .filter(Boolean),
              isPublished: true,
            }),
          });
          closeModal();
          toast('Portfolio project added.');
          renderContent();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });

    document.getElementById('add-rev-btn').addEventListener('click', () => {
      openModal(
        'Add Client Testimonial',
        `<form id="rev-form" class="stack-md">
          <div class="form-grid">
            <div class="field"><label>Client Name</label><input name="clientName" required /></div>
            <div class="field"><label>Role / Title</label><input name="role" placeholder="Founder / CEO" /></div>
            <div class="field"><label>Company</label><input name="companyName" /></div>
            <div class="field"><label>Rating (1-5)</label><input name="rating" type="number" min="1" max="5" value="5" /></div>
          </div>
          <div class="field"><label>Quote</label><textarea name="quote" required></textarea></div>
          <button type="submit" class="btn btn-primary">Publish Testimonial</button>
        </form>`
      );
      document.getElementById('rev-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await apiFetch('/api/testimonials', {
            method: 'POST',
            body: JSON.stringify({
              clientName: fd.get('clientName'),
              role: fd.get('role') || null,
              companyName: fd.get('companyName') || null,
              rating: Number(fd.get('rating') || 5),
              quote: fd.get('quote'),
              isPublished: true,
            }),
          });
          closeModal();
          toast('Testimonial published.');
          renderContent();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });

    document.getElementById('add-faq-btn').addEventListener('click', () => {
      openModal(
        'Add FAQ',
        `<form id="faq-form" class="stack-md">
          <div class="field"><label>Question</label><input name="question" required /></div>
          <div class="field"><label>Answer</label><textarea name="answer" required></textarea></div>
          <div class="form-grid">
            <div class="field"><label>Category</label><input name="category" value="general" /></div>
            <div class="field"><label>Show on Home</label>
              <select name="showOnHome"><option value="false">No</option><option value="true">Yes</option></select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Create FAQ</button>
        </form>`
      );
      document.getElementById('faq-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await apiFetch('/api/faqs', {
            method: 'POST',
            body: JSON.stringify({
              question: fd.get('question'),
              answer: fd.get('answer'),
              category: fd.get('category') || 'general',
              showOnHome: fd.get('showOnHome') === 'true',
              isPublished: true,
            }),
          });
          closeModal();
          toast('FAQ added.');
          renderContent();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });

    els.tabContent.querySelectorAll('[data-del-port]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete portfolio project?')) return;
        await apiFetch(`/api/portfolio/${btn.dataset.delPort}`, { method: 'DELETE' });
        toast('Portfolio item deleted.');
        renderContent();
      });
    });

    els.tabContent.querySelectorAll('[data-del-rev]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete testimonial?')) return;
        await apiFetch(`/api/testimonials/${btn.dataset.delRev}`, { method: 'DELETE' });
        toast('Testimonial deleted.');
        renderContent();
      });
    });

    els.tabContent.querySelectorAll('[data-del-faq]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete FAQ?')) return;
        await apiFetch(`/api/faqs/${btn.dataset.delFaq}`, { method: 'DELETE' });
        toast('FAQ deleted.');
        renderContent();
      });
    });
  }

  /* ==================== SECURITY, API KEYS & AUDIT LOGS ==================== */
  async function renderSecurity() {
    const [keysRes, auditRes] = await Promise.all([
      apiFetch('/api/admin/api-keys'),
      apiFetch('/api/admin/audit-logs?limit=25'),
    ]);

    els.tabContent.innerHTML = `
      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Change Admin Password</h2>
        </div>
        <form id="pw-form" class="form-grid" style="align-items:end">
          <div class="field"><label>Current Password</label><input name="currentPassword" type="password" required /></div>
          <div class="field"><label>New Password (10+ chars, upper/lower/num)</label><input name="newPassword" type="password" required /></div>
          <div><button type="submit" class="btn btn-primary">Update Password</button></div>
        </form>
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Integration API Keys</h2>
          <button id="new-key-btn" class="btn btn-primary btn-sm" type="button">+ Generate API Key</button>
        </div>
        ${
          keysRes.data.length === 0
            ? '<div class="empty">No API keys created yet. Generate one for server-to-server Next.js or external CRM integration.</div>'
            : `<div class="table-wrap"><table>
                <thead><tr><th>Name</th><th>Prefix</th><th>Scopes</th><th>Status</th><th>Last Used</th><th>Actions</th></tr></thead>
                <tbody>${keysRes.data
                  .map(
                    (k) => `<tr>
                    <td>${esc(k.name)}</td>
                    <td class="mono">${esc(k.keyPrefix)}...</td>
                    <td class="mono">${esc(k.scopes.join(', '))}</td>
                    <td><span class="pill ${k.isActive ? 'pill-ok' : 'pill-new'}">${k.isActive ? 'ACTIVE' : 'REVOKED'}</span></td>
                    <td>${esc(formatDate(k.lastUsedAt))}</td>
                    <td>${k.isActive ? `<button class="btn btn-danger btn-sm" data-revoke-key="${esc(k.id)}">Revoke</button>` : '—'}</td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
        }
      </div>

      <div class="card">
        <div class="section-head">
          <h2 class="section-title">Recent Admin Audit Trail (${auditRes.data.length})</h2>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Resource</th></tr></thead>
          <tbody>${auditRes.data
            .map(
              (l) => `<tr>
              <td>${esc(formatDate(l.createdAt))}</td>
              <td>${esc(l.actorEmail || 'system')}</td>
              <td class="mono">${esc(l.action)}</td>
              <td class="mono">${esc(l.resource)} ${l.resourceId ? `(${esc(l.resourceId.slice(0, 12))})` : ''}</td>
            </tr>`
            )
            .join('')}</tbody>
        </table></div>
      </div>
    `;

    document.getElementById('pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiFetch('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: fd.get('currentPassword'),
            newPassword: fd.get('newPassword'),
          }),
        });
        toast('Password updated. Please sign in with your new password.');
        showLogin();
      } catch (err) {
        toast(err.message, false);
      }
    });

    document.getElementById('new-key-btn').addEventListener('click', () => {
      openModal(
        'Generate API Key',
        `<form id="key-form" class="stack-md">
          <div class="field"><label>Key Name</label><input name="name" required placeholder="tackle.fit Production Server" /></div>
          <button type="submit" class="btn btn-primary">Generate Key</button>
        </form>`
      );
      document.getElementById('key-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          const created = await apiFetch('/api/admin/api-keys', {
            method: 'POST',
            body: JSON.stringify({ name: fd.get('name'), scopes: ['haider:read', 'haider:write', 'public:read'] }),
          });
          openModal(
            'Copy Your New API Key',
            `<div class="stack-md">
              <p class="form-error">${esc(created.warning)}</p>
              <input class="mono" readonly value="${esc(created.rawKey)}" />
            </div>`
          );
          renderSecurity();
        } catch (err) {
          toast(err.message, false);
        }
      });
    });

    els.tabContent.querySelectorAll('[data-revoke-key]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Revoke this API key immediately?')) return;
        await apiFetch(`/api/admin/api-keys/${btn.dataset.revokeKey}`, { method: 'DELETE' });
        toast('API key revoked.');
        renderSecurity();
      });
    });
  }

  /* ==================== EVENTS & BOOT ==================== */
  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginError.classList.add('hidden');
    els.loginBtn.disabled = true;
    els.loginBtn.textContent = 'Signing in...';
    const fd = new FormData(els.loginForm);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: String(fd.get('email') || '').trim(),
          password: String(fd.get('password') || ''),
        }),
      });
      state.accessToken = data.accessToken;
      state.user = data.user;
      els.loginForm.reset();
      showApp();
      toast('Welcome back to One10 Studio.');
    } catch (err) {
      els.loginError.textContent = err.message;
      els.loginError.classList.remove('hidden');
    } finally {
      els.loginBtn.disabled = false;
      els.loginBtn.textContent = 'Sign In to Studio';
    }
  });

  els.sidebarNav.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    setTab(btn.dataset.tab);
  });

  els.refreshBtn.addEventListener('click', () => renderActiveTab());
  els.logoutBtn.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    showLogin();
    toast('Signed out.');
  });

  els.modalClose.addEventListener('click', closeModal);
  els.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  (async function boot() {
    const restored = await tryRefreshSession();
    if (restored) {
      showApp();
    } else {
      showLogin();
    }
  })();
})();
