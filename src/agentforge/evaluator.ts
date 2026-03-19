// AgentForge — Evaluator
// Runs N heartbeats and collects outcomes for scoring

import { ForgeConfig, PaperclipAgent } from './types';

export async function runHeartbeats(
  config: ForgeConfig,
  count: number,
): Promise<{ agentsTriggered: string[]; startTime: string }> {
  const startTime = new Date().toISOString();
  const agents = await fetchActiveAgents(config);
  const agentsTriggered: string[] = [];

  // Find agents with assigned todo/in_progress tasks
  const agentsWithWork = await findAgentsWithWork(config, agents);

  if (agentsWithWork.length === 0) {
    console.log('[agentforge] No agents have assigned work. Skipping heartbeats.');
    return { agentsTriggered, startTime };
  }

  // Trigger heartbeats round-robin across agents with work
  let triggered = 0;
  let agentIndex = 0;

  while (triggered < count) {
    const agent = agentsWithWork[agentIndex % agentsWithWork.length];

    console.log(`[agentforge] Triggering heartbeat ${triggered + 1}/${count} for ${agent.name} (${agent.id.substring(0, 8)})`);

    try {
      await triggerHeartbeat(config, agent.id);
      agentsTriggered.push(agent.id);
      triggered++;
    } catch (err) {
      console.error(`[agentforge] Failed to trigger heartbeat for ${agent.name}: ${err}`);
    }

    agentIndex++;

    // Wait for heartbeat to complete before triggering next
    if (triggered < count) {
      console.log('[agentforge] Waiting for heartbeat to complete...');
      await waitForAgentIdle(config, agent.id, 600_000); // 10min timeout
    }
  }

  // Wait for all agents to return to idle
  console.log('[agentforge] Waiting for all agents to finish...');
  for (const agent of agentsWithWork) {
    await waitForAgentIdle(config, agent.id, 300_000);
  }

  return { agentsTriggered, startTime };
}

async function fetchActiveAgents(config: ForgeConfig): Promise<PaperclipAgent[]> {
  const res = await fetch(
    `${config.paperclipApiUrl}/api/companies/${config.companyId}/agents`,
  );
  if (!res.ok) throw new Error(`Failed to fetch agents: ${res.status}`);
  const agents = await res.json() as PaperclipAgent[];
  return agents.filter(a => a.status !== 'disabled' && a.status !== 'pending_approval');
}

async function findAgentsWithWork(
  config: ForgeConfig,
  agents: PaperclipAgent[],
): Promise<PaperclipAgent[]> {
  const withWork: PaperclipAgent[] = [];

  for (const agent of agents) {
    const res = await fetch(
      `${config.paperclipApiUrl}/api/companies/${config.companyId}/issues?assigneeAgentId=${agent.id}&status=todo,in_progress`,
    );
    if (!res.ok) continue;
    const issues = await res.json() as Record<string, unknown>;
    const list = Array.isArray(issues) ? issues : (issues.issues as unknown[]) || [];
    if (list.length > 0) {
      withWork.push(agent);
    }
  }

  return withWork;
}

async function triggerHeartbeat(config: ForgeConfig, agentId: string): Promise<void> {
  const res = await fetch(
    `${config.paperclipApiUrl}/api/agents/${agentId}/heartbeat/invoke`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Heartbeat invoke failed: ${res.status} ${text}`);
  }
}

async function waitForAgentIdle(
  config: ForgeConfig,
  agentId: string,
  timeoutMs: number,
): Promise<void> {
  const start = Date.now();
  const pollInterval = 10_000; // Check every 10 seconds

  while (Date.now() - start < timeoutMs) {
    const res = await fetch(`${config.paperclipApiUrl}/api/agents/${agentId}`);
    if (!res.ok) break;
    const agent = await res.json() as PaperclipAgent;

    if (agent.status === 'idle' || agent.status === 'error') {
      return;
    }

    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  console.warn(`[agentforge] Agent ${agentId.substring(0, 8)} did not return to idle within timeout`);
}
