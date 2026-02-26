const canvas = document.getElementById('arena');
const ctx = canvas.getContext('2d');

const ui = {
  alive: document.getElementById('alive-count'),
  defeated: document.getElementById('defeated-count'),
  throughput: document.getElementById('throughput'),
  sprint: document.getElementById('sprint-level'),
  pressure: document.getElementById('queue-pressure'),
  taskList: document.getElementById('task-list'),
  eventLog: document.getElementById('event-log')
};

const roles = [
  { name: 'Coder', color: '#38bdf8', range: 155, power: 13, speed: 1.6, cadence: 48, laneBoost: 1.5 },
  { name: 'Reviewer', color: '#c084fc', range: 180, power: 10, speed: 1.25, cadence: 40, laneBoost: 1.2 },
  { name: 'Tester', color: '#34d399', range: 145, power: 9, speed: 1.35, cadence: 34, laneBoost: 1.35 }
];

const taskNames = [
  'Fix flaky CI',
  'Refactor auth middleware',
  'Unblock deployment',
  'Patch performance regression',
  'Ship onboarding flow',
  'Migrate billing worker'
];

const state = {
  tick: 0,
  running: true,
  wave: 1,
  defeated: 0,
  throughput: 0,
  boostTimer: 0,
  agents: [],
  tasks: [],
  bolts: [],
  sparks: [],
  logs: ['System online. Agent squad deployed.']
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function logEvent(message) {
  state.logs.unshift(message);
  state.logs = state.logs.slice(0, 8);
}

function roleByIndex(index) {
  return roles[index % roles.length];
}

function createAgent(index) {
  const role = roleByIndex(index);
  return {
    type: 'agent',
    role,
    x: 120 + (index % 5) * 120,
    y: 100 + Math.floor(index / 5) * 100,
    hp: 105,
    maxHp: 105,
    radius: 12,
    cooldown: rand(5, role.cadence),
    codingFocus: rand(0.8, 1.4),
    intent: 'coding',
    laneX: 90 + (index % 7) * 150,
    laneY: 520 + Math.floor(index / 7) * 70
  };
}

function spawnAgents() {
  state.agents = Array.from({ length: 12 }, (_, index) => createAgent(index));
}

function spawnWave(multiplier = 1) {
  const amount = Math.floor(6 + state.wave * 1.6 * multiplier);
  for (let i = 0; i < amount; i += 1) {
    const epic = i === amount - 1 && state.wave % 3 === 0;
    const title = epic ? `Epic: ${taskNames[i % taskNames.length]}` : taskNames[(i + state.wave) % taskNames.length];
    state.tasks.push({
      type: epic ? 'epic' : 'task',
      title,
      x: rand(canvas.width * 0.62, canvas.width - 70),
      y: rand(65, canvas.height * 0.6),
      hp: epic ? 220 + state.wave * 16 : 60 + state.wave * 8,
      maxHp: epic ? 220 + state.wave * 16 : 60 + state.wave * 8,
      damage: epic ? 14 : 8,
      speed: epic ? 0.7 : rand(0.9, 1.3),
      radius: epic ? 22 : 14,
      cooldown: rand(5, 65)
    });
  }
  logEvent(`Sprint ${state.wave}: ${amount} new task enemies entered.`);
}

function nearest(target, list) {
  let best = null;
  let bestDist = Infinity;

  list.forEach((item) => {
    const distance = Math.hypot(item.x - target.x, item.y - target.y);
    if (distance < bestDist) {
      bestDist = distance;
      best = item;
    }
  });

  return { best, bestDist };
}

function shoot(from, to, color, power) {
  state.bolts.push({
    x: from.x,
    y: from.y,
    tx: to.x,
    ty: to.y,
    life: 14,
    color,
    power,
    targetType: to.type
  });
}

function updateAgents() {
  state.agents.forEach((agent) => {
    agent.cooldown -= 1;
    const { best: task, bestDist } = nearest(agent, state.tasks);

    if (!task) {
      agent.intent = 'coding';
      const boostMultiplier = state.boostTimer > 0 ? 1.6 : 1;
      if (state.tick % 14 === 0) {
        state.throughput += Math.round(agent.role.laneBoost * agent.codingFocus * boostMultiplier);
      }
      agent.x += Math.sin((state.tick + agent.y) * 0.014) * 0.25;
      return;
    }

    agent.intent = 'engaging';
    if (bestDist > agent.role.range * 0.66) {
      agent.x += ((task.x - agent.x) / bestDist) * agent.role.speed;
      agent.y += ((task.y - agent.y) / bestDist) * agent.role.speed;
    }

    if (agent.cooldown <= 0 && bestDist <= agent.role.range) {
      const focusBuff = state.boostTimer > 0 ? 1.25 : 1;
      const power = Math.round((agent.role.power + state.wave * 0.45) * focusBuff);
      shoot(agent, task, agent.role.color, power);
      state.throughput += 2;
      agent.cooldown = agent.role.cadence;
    }
  });
}

function updateTasks() {
  state.tasks.forEach((task) => {
    task.cooldown -= 1;
    const { best: agent, bestDist } = nearest(task, state.agents);
    if (!agent) {
      return;
    }

    if (bestDist > 24) {
      task.x += ((agent.x - task.x) / bestDist) * task.speed;
      task.y += ((agent.y - task.y) / bestDist) * task.speed;
    }

    if (task.cooldown <= 0 && bestDist < 96) {
      shoot(task, agent, task.type === 'epic' ? '#ef4444' : '#fb923c', task.damage);
      task.cooldown = task.type === 'epic' ? 44 : 56;
    }
  });
}

function hitRadius(unit) {
  return unit.radius ?? 16;
}

function updateBolts() {
  state.bolts.forEach((bolt) => {
    bolt.life -= 1;
    bolt.x += (bolt.tx - bolt.x) * 0.3;
    bolt.y += (bolt.ty - bolt.y) * 0.3;

    if (bolt.life !== 7) {
      return;
    }

    const targetList = bolt.targetType === 'task' || bolt.targetType === 'epic' ? state.tasks : state.agents;
    const target = targetList.find((unit) => Math.hypot(unit.x - bolt.tx, unit.y - bolt.ty) < hitRadius(unit));

    if (!target) {
      return;
    }

    target.hp -= bolt.power;
    for (let i = 0; i < 6; i += 1) {
      state.sparks.push({
        x: target.x,
        y: target.y,
        vx: rand(-1.8, 1.8),
        vy: rand(-1.8, 1.8),
        life: 22,
        color: bolt.color
      });
    }
  });

  state.bolts = state.bolts.filter((bolt) => bolt.life > 0);
}

function updateSparks() {
  state.sparks.forEach((spark) => {
    spark.life -= 1;
    spark.x += spark.vx;
    spark.y += spark.vy;
  });
  state.sparks = state.sparks.filter((spark) => spark.life > 0);
}

function cleanup() {
  const beforeTasks = state.tasks.length;
  const beforeAgents = state.agents.length;

  state.tasks = state.tasks.filter((task) => task.hp > 0);
  state.agents = state.agents.filter((agent) => agent.hp > 0);

  const removedTasks = beforeTasks - state.tasks.length;
  if (removedTasks > 0) {
    state.defeated += removedTasks;
    logEvent(`${removedTasks} task${removedTasks > 1 ? 's' : ''} completed.`);
  }

  if (beforeAgents > state.agents.length) {
    logEvent('An agent was overwhelmed. Auto-respawning squad.');
  }

  if (state.tasks.length === 0) {
    state.wave += 1;
    spawnWave();
  }

  if (state.agents.length === 0) {
    spawnAgents();
  }

  state.boostTimer = Math.max(0, state.boostTimer - 1);
}

function drawHpBar(x, y, width, hp, maxHp) {
  const ratio = clamp(hp / maxHp, 0, 1);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fillRect(x - width / 2, y, width, 5);
  ctx.fillStyle = ratio > 0.45 ? '#22c55e' : '#ef4444';
  ctx.fillRect(x - width / 2, y, width * ratio, 5);
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#0b1328');
  grad.addColorStop(1, '#172554');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(20, 184, 166, 0.16)';
  ctx.fillRect(0, canvas.height * 0.66, canvas.width, canvas.height * 0.34);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
  for (let y = 50; y < canvas.height; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fillRect(14, 12, 430, 68);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '13px sans-serif';
  ctx.fillText('Top lane: visual world (user sees characters fighting tasks)', 24, 36);
  ctx.fillText('Bottom lane: hidden coding operation (agents shipping work)', 24, 57);
}

function drawAgents() {
  state.agents.forEach((agent) => {
    ctx.fillStyle = agent.role.color;
    ctx.beginPath();
    ctx.arc(agent.x, agent.y, agent.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(agent.x - 4, agent.y + 10, 8, 3);
    drawHpBar(agent.x, agent.y - 20, 32, agent.hp, agent.maxHp);

    const codingX = agent.laneX + Math.sin((state.tick + agent.laneY) * 0.02) * 10;
    const codingY = agent.laneY;

    ctx.fillStyle = agent.role.color;
    ctx.fillRect(codingX - 8, codingY - 8, 16, 16);

    if (state.tick % 24 < 12) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px monospace';
      ctx.fillText('</>', codingX - 8, codingY + 18);
    }
  });
}

function drawTasks() {
  state.tasks.forEach((task) => {
    ctx.fillStyle = task.type === 'epic' ? '#ef4444' : '#f97316';
    ctx.beginPath();
    ctx.arc(task.x, task.y, task.radius, 0, Math.PI * 2);
    ctx.fill();
    drawHpBar(task.x, task.y - task.radius - 12, 38, task.hp, task.maxHp);
  });
}

function drawProjectiles() {
  state.bolts.forEach((bolt) => {
    ctx.strokeStyle = bolt.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bolt.x, bolt.y);
    ctx.lineTo(bolt.x + rand(-3.5, 3.5), bolt.y + rand(-3.5, 3.5));
    ctx.stroke();
  });

  state.sparks.forEach((spark) => {
    ctx.fillStyle = spark.color;
    ctx.globalAlpha = spark.life / 22;
    ctx.fillRect(spark.x, spark.y, 3, 3);
    ctx.globalAlpha = 1;
  });
}

function drawArena() {
  drawBackground();
  drawAgents();
  drawTasks();
  drawProjectiles();

  if (state.boostTimer > 0) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

function renderLists() {
  const queue = state.tasks
    .slice(0, 8)
    .sort((a, b) => a.hp - b.hp)
    .map((task) => `<li>${task.title} - <strong>${Math.max(0, Math.round(task.hp))}hp</strong></li>`)
    .join('');

  ui.taskList.innerHTML = queue || '<li>No pending tasks. Agents are coding freely.</li>';

  ui.eventLog.innerHTML = state.logs
    .map((entry) => `<li>${entry}</li>`)
    .join('');
}

function updateHud() {
  ui.alive.textContent = state.agents.length;
  ui.defeated.textContent = state.defeated;
  ui.throughput.textContent = `${state.throughput} ops`;
  ui.sprint.textContent = state.wave;
  ui.pressure.textContent = state.tasks.length;
  renderLists();
}


function applyExternalEvent(kind, data = {}) {
  if (kind === 'task_created') {
    const title = data.title || taskNames[Math.floor(rand(0, taskNames.length))];
    state.tasks.push({
      type: data.epic ? 'epic' : 'task',
      title: data.epic ? `Epic: ${title}` : title,
      x: rand(canvas.width * 0.62, canvas.width - 70),
      y: rand(65, canvas.height * 0.6),
      hp: data.epic ? 260 : 95,
      maxHp: data.epic ? 260 : 95,
      damage: data.epic ? 15 : 8,
      speed: data.epic ? 0.75 : rand(0.9, 1.2),
      radius: data.epic ? 22 : 14,
      cooldown: rand(8, 70)
    });
    logEvent(`External event: added task '${title}'.`);
    return;
  }

  if (kind === 'task_completed') {
    const count = Math.max(1, data.count || 1);
    state.defeated += count;
    state.tasks.splice(0, count);
    logEvent(`External event: completed ${count} task${count > 1 ? 's' : ''}.`);
    return;
  }

  if (kind === 'agent_down') {
    if (state.agents.length > 0) {
      state.agents.pop();
      logEvent(`External event: agent down${data.name ? ` (${data.name})` : ''}.`);
    }
    return;
  }

  if (kind === 'throughput') {
    state.throughput += Math.max(1, data.delta || 1);
    return;
  }

  if (kind === 'boost') {
    state.boostTimer = Math.max(state.boostTimer, data.duration || 540);
    logEvent('External event: focus boost activated.');
    return;
  }

  if (kind === 'log' && data.message) {
    logEvent(data.message);
  }
}

function setupExternalBridge() {
  window.addEventListener('message', (event) => {
    if (event.data?.type !== 'agent-arena:event') {
      return;
    }
    applyExternalEvent(event.data.kind, event.data.data || {});
  });

  if (window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'agent-arena:ready' }, '*');
  }
}

function loop() {
  if (state.running) {
    state.tick += 1;
    updateAgents();
    updateTasks();
    updateBolts();
    updateSparks();
    cleanup();
    updateHud();
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawArena();
  requestAnimationFrame(loop);
}

document.getElementById('spawn-wave').addEventListener('click', () => {
  spawnWave(1.35);
});

document.getElementById('boost-agents').addEventListener('click', () => {
  state.boostTimer = 540;
  logEvent('Focus boost activated for current sprint.');
});

document.getElementById('toggle-sim').addEventListener('click', (event) => {
  state.running = !state.running;
  event.currentTarget.textContent = state.running ? 'Pause' : 'Resume';
});

setupExternalBridge();
spawnAgents();
spawnWave();
updateHud();
loop();
