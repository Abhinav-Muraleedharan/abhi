const DEFAULT_IFRAME_URL = 'https://your-hosted-arena.example.com/';

function assertElement(el) {
  if (!el || !(el instanceof HTMLElement)) {
    throw new Error('Expected a valid mount HTMLElement for Agent Arena embed.');
  }
}

export function mountAgentArena(options = {}) {
  const {
    mount,
    iframeUrl = DEFAULT_IFRAME_URL,
    width = '100%',
    height = '860px',
    title = 'Agent Arena'
  } = options;

  assertElement(mount);

  const iframe = document.createElement('iframe');
  iframe.title = title;
  iframe.src = iframeUrl;
  iframe.style.width = width;
  iframe.style.height = height;
  iframe.style.border = '0';
  iframe.style.borderRadius = '12px';
  iframe.style.background = '#0b1120';

  mount.appendChild(iframe);

  const bridge = new AgentArenaBridge(iframe);
  return {
    iframe,
    bridge,
    destroy() {
      bridge.destroy();
      iframe.remove();
    }
  };
}

export class AgentArenaBridge {
  constructor(iframe) {
    this.iframe = iframe;
    this.queue = [];
    this.ready = false;

    this.handleMessage = this.handleMessage.bind(this);
    window.addEventListener('message', this.handleMessage);
  }

  handleMessage(event) {
    if (event.source !== this.iframe.contentWindow) {
      return;
    }

    if (event.data?.type === 'agent-arena:ready') {
      this.ready = true;
      this.flush();
    }
  }

  post(kind, data = {}) {
    const payload = { type: 'agent-arena:event', kind, data };
    if (!this.ready) {
      this.queue.push(payload);
      return;
    }
    this.iframe.contentWindow?.postMessage(payload, '*');
  }

  flush() {
    while (this.queue.length > 0) {
      const payload = this.queue.shift();
      this.iframe.contentWindow?.postMessage(payload, '*');
    }
  }

  taskCreated({ title, epic = false } = {}) {
    this.post('task_created', { title, epic });
  }

  taskCompleted({ count = 1 } = {}) {
    this.post('task_completed', { count });
  }

  agentDown({ name } = {}) {
    this.post('agent_down', { name });
  }

  throughput({ delta = 1 } = {}) {
    this.post('throughput', { delta });
  }

  boost({ duration = 540 } = {}) {
    this.post('boost', { duration });
  }

  log(message) {
    this.post('log', { message });
  }

  destroy() {
    window.removeEventListener('message', this.handleMessage);
  }
}
