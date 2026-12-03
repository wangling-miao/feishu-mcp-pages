const API = '__API_ORIGIN__';
const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
let dashboard;
let section = location.hash === '#keys' ? 'keys' : 'connection';
let client = 'cursor';
let editing = false;
let keyOverview;
let flashTimer;
const params = new URLSearchParams(location.search);
const authorize = params.get('authorize');
if (/^\/oauth\/(?:mcp\/[A-Za-z0-9_-]{16}\/)?authorize\?/.test(authorize || '')) sessionStorage.setItem('oauth-next', authorize);
const oauthNext = () => sessionStorage.getItem('oauth-next');

const esc = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const brand = '<span class="brand"><img src="/icon.svg" alt="">飞书 MCP</span>';
const errorSlot = '<p class="error" role="alert" hidden></p>';
const sections = {
  connection: { title: '飞书连接', icon: 'link' },
  keys: { title: 'MCP Keys', icon: 'key' },
};

function notify(message, error = false) {
  clearTimeout(flashTimer);
  notice.textContent = message;
  notice.dataset.error = error;
  notice.hidden = false;
  flashTimer = setTimeout(() => { notice.hidden = true; }, error ? 5400 : 2900);
}

async function api(path, method = 'GET', data) {
  const options = { method, credentials: 'include', cache: 'no-store' };
  if (data !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  let response;
  try { response = await fetch(API + path, options); }
  catch { throw new Error('连接服务失败，请重试'); }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || '请求失败，请重试');
    error.status = response.status;
    throw error;
  }
  return result;
}

function field(label, name, type, attributes = '') {
  return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" ${attributes}></label>`;
}

function copyField(label, value, target) {
  return `<div class="field"><span>${label}</span><div class="inline">
      <input readonly aria-label="${label}" class="mono" value="${esc(value)}">
      <button class="btn" data-copy="${target}" type="button"><i class="icon icon-copy"></i>复制</button>
    </div></div>`;
}

function showFormError(form, error) {
  const slot = form.querySelector('.error');
  slot.textContent = error.message;
  slot.hidden = false;
}

function bindForm(form, handle) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const controls = form.querySelectorAll('button');
    for (const control of controls) control.disabled = true;
    form.querySelector('.error').hidden = true;
    try { await handle(Object.fromEntries(new FormData(form))); }
    catch (error) { showFormError(form, error); }
    finally { for (const control of controls) control.disabled = false; }
  });
}

function renderLogin(networkError) {
  app.innerHTML = `<main class="login-shell"><div class="login-layout">
    <header class="login-brand">${brand}</header>
    <section class="login-panel" aria-labelledby="login-title"><h1 id="login-title">登录</h1>
      <form class="form" id="login">
        ${field('用户名', 'username', 'text', 'autocomplete="username" autocapitalize="none" required autofocus')}
        ${field('密码', 'password', 'password', 'autocomplete="current-password" required')}
        ${errorSlot}<button class="btn primary" type="submit">登录 <i class="icon icon-arrow"></i></button>
      </form>
    </section>
  </div></main>`;
  const form = document.querySelector('#login');
  if (networkError) showFormError(form, networkError);
  bindForm(form, async (data) => {
    await api('/api/session', 'POST', data);
    dashboard = await api('/api/session');
    if (oauthNext() && dashboard.application?.connected) {
      const target = oauthNext();
      sessionStorage.removeItem('oauth-next');
      location.assign(API + target);
      return;
    }
    await render();
  });
}

function applicationPanel(data) {
  const connection = data.application;
  const profile = connection?.profile;
  const state = connection?.connected ? 'connected' : connection ? 'pending' : 'idle';
  const stateLabel = { connected: '已连接', pending: '待授权', idle: '未连接' }[state];
  return `<section class="panel integration-panel" aria-labelledby="application-title">
    <div class="panel-head">
      <div class="panel-heading"><span class="surface-icon"><i class="icon icon-link"></i></span><h2 id="application-title">飞书应用</h2></div>
      <span class="status ${state}">${stateLabel}</span>
    </div>
    <div class="panel-body">
      ${editing || !connection ? `<form id="feishu-app" class="form">
        <div class="app-fields">
          ${field('App ID', 'appId', 'text', `value="${esc(connection?.appId)}" placeholder="cli_..." autocomplete="off" spellcheck="false" required`)}
          ${field('App Secret', 'secret', 'password', 'autocomplete="new-password" required')}
        </div>
        ${copyField('飞书回调地址', data.callback, 'callback')}
        <details ${connection?.requestedScopes?.length ? 'open' : ''}><summary>用户授权范围</summary>
          <label class="field"><textarea name="scopes" aria-label="用户授权范围" placeholder="自动发现">${esc(connection?.requestedScopes?.join(' '))}</textarea></label>
        </details>
        ${errorSlot}
        <div class="actions">${connection ? '<button class="btn subtle" data-action="cancel-edit" type="button">取消</button>' : ''}
          <button class="btn primary" type="submit">保存并授权 <i class="icon icon-arrow"></i></button>
        </div>
      </form>` : `<div class="form">
        <div class="account-row">
          <span class="app-avatar"><img src="/icon.svg" alt=""></span>
          <div class="account-detail"><strong>${esc(profile?.name || '飞书应用')}</strong><small class="mono">${esc(connection.appId)}</small></div>
          ${profile ? `<span class="pill">${connection.count} 个工具</span>` : ''}
        </div>
        ${copyField('飞书回调地址', data.callback, 'callback')}
        ${profile ? `<details><summary>已授权权限（用户 ${connection.userScopes?.length ?? 0} / 应用 ${connection.tenantScopes?.length ?? 0}）</summary>
          <label class="field">用户身份<textarea readonly aria-label="用户身份已授权权限">${esc(connection.userScopes?.join('\n') || '暂无')}</textarea></label>
          <label class="field">应用身份<textarea readonly aria-label="应用身份已授权权限">${esc(connection.tenantScopes?.join('\n') || '暂无')}</textarea></label>
        </details>` : ''}
        <div class="actions">
          <button class="btn subtle danger split-action" data-action="disconnect" type="button">断开</button>
          <button class="btn" data-action="edit" type="button">编辑</button>
          <button class="btn primary" data-action="authorize" type="button">${profile ? '重新授权' : '授权飞书'}</button>
        </div>
      </div>`}
    </div>
  </section>`;
}

function clientsPanel(data) {
  const config = data.clients;
  return `<section class="panel client-panel" aria-labelledby="default-client-title">
    <div class="panel-head"><div class="panel-heading">
      <span class="surface-icon"><i class="icon icon-terminal"></i></span><h2 id="default-client-title">客户端配置</h2>
    </div></div>
    <div class="panel-body">
      <div class="client-tabs" role="tablist" aria-label="客户端" ${data.application?.connected ? '' : 'hidden'}>
        <button class="tab" role="tab" aria-selected="${client === 'cursor'}" data-client="cursor">Cursor</button>
        <button class="tab" role="tab" aria-selected="${client === 'chatgpt'}" data-client="chatgpt">ChatGPT</button>
      </div>
      ${!data.application?.connected ? `<div role="tabpanel" class="empty-state client-empty">
        <span class="empty-icon"><i class="icon icon-terminal"></i></span><p>连接飞书后显示配置</p>
      </div>` : client === 'cursor' ?
      `<div role="tabpanel" class="code-block">
        <div class="code-head"><span class="mono">mcp.json</span><button class="btn quiet" data-copy="cursor"><i class="icon icon-copy"></i>复制 JSON</button></div>
        <pre class="code">${esc(JSON.stringify(config.cursor, null, 2))}</pre>
      </div>` :
      `<div role="tabpanel" class="connection-grid">
        ${copyField('MCP 服务器 URL', config.chatgpt.url, 'chatgpt')}
        <dl class="properties"><div><dt>名称</dt><dd>飞书 MCP</dd></div><div><dt>身份验证</dt><dd><span class="pill">OAuth</span></dd></div></dl>
      </div>`}
      ${data.application?.connected && oauthNext() ? '<div class="actions client-actions"><button class="btn primary" data-action="resume">继续连接客户端</button></div>' : ''}
    </div>
  </section>`;
}

async function render() {
  const data = dashboard;
  const keys = section === 'keys';
  app.innerHTML = `<div class="workspace">
    <aside class="rail">
      <div class="rail-brand">${brand}</div>
      <nav class="rail-nav" aria-label="主要导航">
        ${Object.entries(sections).map(([id, item]) => `<button class="rail-item" data-section="${id}" ${section === id ? 'aria-current="page"' : ''}>
          <i class="icon icon-${item.icon}"></i><span>${item.title}</span>
        </button>`).join('')}
      </nav>
      <div class="rail-account">
        <span class="avatar" aria-hidden="true">${esc(data.username[0].toUpperCase())}</span>
        <span class="rail-username">${esc(data.username)}</span>
        <button class="rail-signout" type="button" data-action="logout" aria-label="退出登录" title="退出登录"><i class="icon icon-exit"></i></button>
      </div>
    </aside>
    <main class="frame" id="main-content">
      <div class="frame-inner">
        <header class="titlebar"><h1>${sections[section].title}</h1>
          ${keys ? '<button type="button" class="btn primary" data-key-new hidden><i class="icon icon-plus"></i>创建 Key</button>' : ''}
        </header>
        ${keys ? '<section id="keys-panel" class="panel keys-panel" aria-label="MCP Keys"><p class="loading" role="status">正在加载</p></section>' :
          `<div class="grid">${applicationPanel(data)}${clientsPanel(data)}</div>`}
      </div>
    </main>
  </div>`;
  const form = document.querySelector('#feishu-app');
  if (form) bindForm(form, async (values) => {
    const save = async () => {
      await api('/api/application', 'PUT', values);
      editing = false;
      try { await goToFeishu(); }
      catch (error) {
        dashboard = await api('/api/session');
        await render();
        notify(error.message, true);
      }
    };
    if (data.application?.profile && data.application.appId !== values.appId.trim()) {
      dialog('更换飞书应用', '<p class="caption">更换应用会撤销现有 MCP Key 和客户端授权。</p>', save, '更换');
    } else {
      await save();
    }
  });
  if (section === 'keys') await renderKeys();
}

async function goToFeishu() {
  const result = await api('/api/application/authorize', 'POST');
  location.assign(result.url);
}

function dialog(title, contents, onAction, label) {
  const modal = document.createElement('dialog');
  modal.innerHTML = `<h2>${esc(title)}</h2><form class="form">${contents}${errorSlot}
    <div class="actions"><button type="button" class="btn" data-close>取消</button>
    <button class="btn primary" type="submit">${esc(label)}</button></div></form>`;
  document.body.append(modal);
  modal.querySelector('[data-close]').onclick = () => modal.close();
  modal.addEventListener('close', () => modal.remove(), { once: true });
  bindForm(modal.querySelector('form'), async (values) => { await onAction(values); modal.close(); });
  modal.showModal();
}

const keyModeNames = { read: '只读', custom: '指定工具', all: '全部' };
const identityNames = { user: '用户身份', tenant: '应用身份' };

async function renderKeys() {
  const host = document.querySelector('#keys-panel');
  if (!host) return;
  let overview;
  try { overview = await api('/api/mcp-keys'); }
  catch (error) {
    if (host.isConnected) host.textContent = error.message;
    return;
  }
  if (!host.isConnected) return;
  keyOverview = overview;
  const create = document.querySelector('.titlebar [data-key-new]');
  create.hidden = !overview.connected;
  if (!overview.connected) {
    host.innerHTML = `<div class="empty-state key-empty">
      <span class="empty-icon"><i class="icon icon-key"></i></span>
      <h2>先连接飞书</h2>
      <button class="btn" data-section="connection">前往连接 <i class="icon icon-arrow"></i></button>
    </div>`;
    return;
  }
  if (!overview.keys.length) {
    host.innerHTML = `<div class="empty-state key-empty">
      <span class="empty-icon"><i class="icon icon-key"></i></span><h2>还没有 MCP Key</h2>
    </div>`;
    return;
  }
  host.innerHTML = `<table class="key-table">
    <thead><tr><th scope="col">名称</th><th scope="col">权限</th><th scope="col">工具</th><th scope="col">操作</th></tr></thead>
    <tbody>${overview.keys.map((key) => `<tr>
      <td class="key-name"><span class="surface-icon"><i class="icon icon-key"></i></span><strong>${esc(key.name)}</strong></td>
      <td class="key-policy"><span class="pill mode-${key.rules.mode}">${keyModeNames[key.rules.mode]}</span>
        <small>${key.rules.identities.map((identity) => identityNames[identity]).join(' · ')}</small></td>
      <td class="key-count">${key.count} 个</td>
      <td class="key-actions"><button class="btn quiet" data-key-edit="${key.id}">编辑权限</button>
        <button class="btn" data-key-config="${key.id}">客户端配置</button></td>
    </tr>`).join('')}</tbody>
  </table>`;
}

function keyDialog(title, contents) {
  const modal = document.createElement('dialog');
  modal.className = 'key-dialog';
  modal.setAttribute('aria-labelledby', 'key-dialog-title');
  modal.innerHTML = `<div class="panel-head key-dialog-head"><h2 id="key-dialog-title">${esc(title)}</h2>
    <button type="button" class="btn icon-button" data-close aria-label="关闭">×</button></div>${contents}`;
  modal.querySelector('[data-close]').onclick = () => modal.close();
  modal.addEventListener('close', () => modal.remove(), { once: true });
  document.body.append(modal);
  modal.showModal();
  return modal;
}

function keyEditor(key) {
  const rules = key?.rules ?? { mode: 'read', identities: ['user', 'tenant'], tools: [] };
  const selections = new Set(rules.tools);
  const tools = [...keyOverview.tools];
  const available = new Set(tools.map((tool) => tool.name));
  for (const name of selections) {
    if (!available.has(name)) tools.push({ name, description: '当前未授权', identities: [] });
  }
  const modal = keyDialog(key ? '编辑 MCP Key' : '创建 MCP Key', `<form class="form">
    ${field('名称', 'name', 'text', `value="${esc(key?.name)}" placeholder="例如 Cursor 只读" maxlength="64" autocomplete="off" required autofocus`)}
    <fieldset class="key-fieldset"><legend>工具权限</legend><div class="key-options">
      ${Object.entries(keyModeNames).map(([value, name]) => `<label><input type="radio" name="mode" value="${value}" ${rules.mode === value ? 'checked' : ''}>${name}</label>`).join('')}
    </div></fieldset>
    <fieldset class="key-fieldset"><legend>调用身份</legend><div class="key-options">
      ${Object.entries(identityNames).map(([value, name]) => `<label><input type="checkbox" name="identities" value="${value}" ${rules.identities.includes(value) ? 'checked' : ''}>${name}</label>`).join('')}
    </div></fieldset>
    <fieldset class="key-fieldset" data-tool-picker><legend>选择工具 <span data-selected-count></span></legend>
      <input type="search" placeholder="搜索工具" aria-label="搜索工具">
      <div class="tool-picker">
        ${tools.map((tool) => `<label class="tool-option" data-tool-option>
          <input type="checkbox" name="tools" value="${esc(tool.name)}" ${selections.has(tool.name) ? 'checked' : ''}>
          <span><strong>${esc(tool.description || tool.name)}</strong><small class="mono">${esc(tool.name)}</small></span>
          <span class="pill" ${tool.identities.length ? '' : 'hidden'}>${tool.readOnly ? '读取' : '写入'}</span>
        </label>`).join('')}
        <p class="empty" data-empty-tools hidden>没有匹配的工具</p>
      </div>
    </fieldset>
    ${errorSlot}<div class="actions"><button class="btn primary" type="submit">${key ? '保存' : '创建'}</button></div>
  </form>`);
  const form = modal.querySelector('form');
  const picker = form.querySelector('[data-tool-picker]');
  const search = picker.querySelector('input[type=search]');
  const toolRows = [...picker.querySelectorAll('[data-tool-option]')];
  const toolInputs = [...form.querySelectorAll('[name=tools]')];
  function updateToolPicker() {
    const data = new FormData(form);
    picker.hidden = data.get('mode') !== 'custom';
    const term = search.value.trim().toLocaleLowerCase();
    const identities = data.getAll('identities');
    for (let i = 0; i < toolRows.length; i++) {
      const tool = tools[i];
      const matches = (tool.description + ' ' + tool.name).toLocaleLowerCase().includes(term);
      toolRows[i].hidden = !matches || (!toolInputs[i].checked && !tool.identities.some((identity) => identities.includes(identity)));
    }
    picker.querySelector('[data-empty-tools]').hidden = toolRows.some((row) => !row.hidden);
    picker.querySelector('[data-selected-count]').textContent = '· 已选 ' + data.getAll('tools').length;
  }
  form.addEventListener('change', updateToolPicker);
  search.addEventListener('input', updateToolPicker);
  updateToolPicker();
  bindForm(form, async ({ name, mode }) => {
    const data = new FormData(form);
    const body = { name, rules: { mode, identities: data.getAll('identities'), tools: mode === 'custom' ? data.getAll('tools') : [] } };
    const result = await api('/api/mcp-keys' + (key ? '/' + key.id : ''), key ? 'PATCH' : 'POST', body);
    modal.close();
    if (!key) keyConfig(result.key);
    else notify('权限已保存');
    await renderKeys();
  });
}

function keyConfig(key) {
  const config = key.clients;
  const modal = keyDialog(key.name, `<div class="client-tabs" role="tablist" aria-label="客户端">
    <button class="tab" type="button" role="tab" aria-selected="true" data-key-client="cursor">Cursor</button>
    <button class="tab" type="button" role="tab" aria-selected="false" data-key-client="chatgpt">ChatGPT</button>
  </div>
  <div role="tabpanel" data-key-pane="cursor">
    ${key.secret ? `<div class="field key-secret"><span>Key · 仅显示一次</span><div class="inline">
      <input class="mono" aria-label="MCP Key" readonly value="${esc(key.secret)}"><button class="btn" data-key-copy="secret">复制 Key</button>
    </div></div>` : ''}
    <div class="code-label">mcp.json</div><pre class="code">${esc(JSON.stringify(config.cursor, null, 2))}</pre>
    <div class="actions"><button type="button" class="btn" data-key-copy="cursor">复制 JSON</button></div>
  </div>
  <div class="connection-grid" role="tabpanel" data-key-pane="chatgpt" hidden>
    ${field('名称', 'key-name', 'text', `value="${esc(config.chatgpt.name)}" readonly`)}
    <div class="field"><span>MCP 服务器 URL</span><div class="inline">
      <input class="mono" aria-label="MCP 服务器 URL" readonly value="${esc(config.chatgpt.url)}">
      <button class="btn" type="button" data-key-copy="chatgpt">复制</button>
    </div></div>
    ${field('身份验证', 'key-auth', 'text', 'value="OAuth" readonly')}
  </div>
  <div class="actions key-footer">
    <button class="btn subtle" type="button" data-key-rotate>轮换 Key</button>
    <button class="btn subtle danger" type="button" data-key-revoke>撤销</button>
  </div>`);
  modal.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const selected = button.dataset.keyClient;
    if (selected) {
      for (const tab of modal.querySelectorAll('[data-key-client]')) {
        tab.setAttribute('aria-selected', String(tab.dataset.keyClient === selected));
      }
      for (const pane of modal.querySelectorAll('[data-key-pane]')) pane.hidden = pane.dataset.keyPane !== selected;
    } else if (button.dataset.keyCopy) {
      const value = { secret: key.secret, cursor: JSON.stringify(config.cursor, null, 2), chatgpt: config.chatgpt.url };
      try {
        await navigator.clipboard.writeText(value[button.dataset.keyCopy]);
        const original = button.textContent;
        button.textContent = '已复制';
        setTimeout(() => { button.textContent = original; }, 1000);
      } catch { notify('复制失败，请手动复制', true); }
    } else if (button.hasAttribute('data-key-rotate')) {
      modal.close();
      dialog('轮换 ' + key.name, '<p class="caption">旧 Key 和这个连接的 OAuth 授权将失效。</p>', async () => {
        const result = await api('/api/mcp-keys/' + key.id + '/rotate', 'POST');
        keyConfig(result.key);
        await renderKeys();
      }, '轮换');
    } else if (button.hasAttribute('data-key-revoke')) {
      modal.close();
      dialog('撤销 ' + key.name, '<p class="caption">使用此 Key 的客户端将断开。</p>', async () => {
        await api('/api/mcp-keys/' + key.id, 'DELETE');
        notify('Key 已撤销');
        await renderKeys();
      }, '撤销');
    }
  });
}

app.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  try {
    if (button.dataset.client) {
      client = button.dataset.client;
      const applicationForm = document.querySelector('#feishu-app');
      const values = applicationForm && Object.fromEntries(new FormData(applicationForm));
      await render();
      if (values) for (const [name, value] of Object.entries(values)) document.querySelector('#feishu-app').elements[name].value = value;
      document.querySelector(`[data-client="${client}"]`)?.focus();
    } else if (button.dataset.section) {
      section = button.dataset.section;
      history.replaceState(null, '', location.pathname + (section === 'keys' ? '#keys' : ''));
      await render();
    } else if (button.hasAttribute('data-key-new')) {
      keyEditor();
    } else if (button.dataset.keyEdit || button.dataset.keyConfig) {
      const key = keyOverview.keys.find((item) => item.id === (button.dataset.keyEdit || button.dataset.keyConfig));
      if (!key) return;
      if (button.dataset.keyEdit) keyEditor(key);
      else keyConfig(key);
    } else if (button.dataset.copy) {
      const value = { callback: dashboard.callback, cursor: JSON.stringify(dashboard.clients.cursor, null, 2), chatgpt: dashboard.clients.chatgpt.url };
      await navigator.clipboard.writeText(value[button.dataset.copy]);
      notify('已复制');
    } else if (button.dataset.action === 'logout') {
      await api('/api/session', 'DELETE');
      section = 'connection';
      editing = false;
      keyOverview = undefined;
      sessionStorage.removeItem('oauth-next');
      history.replaceState(null, '', location.pathname);
      renderLogin();
    } else if (button.dataset.action === 'edit' || button.dataset.action === 'cancel-edit') {
      editing = button.dataset.action === 'edit';
      await render();
    } else if (button.dataset.action === 'authorize') {
      button.disabled = true;
      try { await goToFeishu(); } finally { button.disabled = false; }
    } else if (button.dataset.action === 'resume') {
      const target = oauthNext();
      if (target) { sessionStorage.removeItem('oauth-next'); location.assign(API + target); }
    } else if (button.dataset.action === 'disconnect') {
      dialog('断开飞书应用', '<p class="caption">客户端将断开，关联的 MCP Key 将失效。</p>', async () => {
        await api('/api/application', 'DELETE');
        dashboard = await api('/api/session');
        editing = false;
        await render();
      }, '断开');
    }
  } catch (error) {
    notify(error.message, true);
  }
});

try {
  dashboard = await api('/api/session');
  await render();
  const status = params.get('feishu');
  const messages = { connected: '飞书已连接', denied: '飞书授权已取消', state: '授权已过期，请重试', different: '请使用原飞书账户授权',
    failed: '飞书授权失败，请检查应用配置后重试' };
  if (messages[status]) notify(messages[status], status !== 'connected');
} catch (error) {
  renderLogin(error.status === 401 ? undefined : error);
}
if (location.search) history.replaceState(null, '', location.pathname + location.hash);
