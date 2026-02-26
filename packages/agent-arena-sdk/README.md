# `@agent-arena/sdk`

Installable bridge for embedding **Agent Arena** on top of coding-agent systems.

## Install

```bash
npm install @agent-arena/sdk
```

## Usage

```js
import { mountAgentArena } from '@agent-arena/sdk';

const mount = document.getElementById('arena-host');
const { bridge } = mountAgentArena({
  mount,
  iframeUrl: 'https://your-domain.github.io/'
});

bridge.log('Connected to coding-agent runtime');
bridge.taskCreated({ title: 'Implement API retry logic' });
bridge.throughput({ delta: 3 });
bridge.boost({ duration: 480 });
```

## Event API

- `taskCreated({ title, epic })`
- `taskCompleted({ count })`
- `agentDown({ name })`
- `throughput({ delta })`
- `boost({ duration })`
- `log(message)`

This SDK communicates with the Agent Arena page using `postMessage`.
