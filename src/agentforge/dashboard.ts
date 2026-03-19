// AgentForge — Live Dashboard Generator

import fs from 'fs';
import path from 'path';
import { ExperimentStore } from './types';

const DASHBOARD_DIR = path.join(process.cwd(), 'data', 'agentforge');
const DASHBOARD_FILE = path.join(DASHBOARD_DIR, 'dashboard.html');
const RESULTS_FILE = path.join(DASHBOARD_DIR, 'results.json');

export function generateDashboard(store: ExperimentStore): void {
  if (!fs.existsSync(DASHBOARD_DIR)) {
    fs.mkdirSync(DASHBOARD_DIR, { recursive: true });
  }

  // Write results.json for the dashboard to read
  const resultsJson = {
    projectName: store.projectName,
    startedAt: store.startedAt,
    baselineScore: store.baselineScore,
    bestScore: store.bestScore,
    bestExperimentId: store.bestExperimentId,
    totalExperiments: store.experiments.length,
    kept: store.experiments.filter(e => e.status === 'kept').length,
    discarded: store.experiments.filter(e => e.status === 'discarded').length,
    experiments: store.experiments.map(e => ({
      id: e.id,
      status: e.status,
      compositeScore: e.compositeScore,
      scores: e.scores,
      mutation: e.mutation ? { type: e.mutation.type, description: e.mutation.description, target: path.basename(path.dirname(e.mutation.target)) } : null,
      tasksCompleted: e.tasksCompleted,
      tasksBlocked: e.tasksBlocked,
      tokensUsed: e.tokensUsed,
      finishedAt: e.finishedAt,
    })),
  };

  fs.writeFileSync(RESULTS_FILE, JSON.stringify(resultsJson, null, 2), 'utf-8');

  // Generate HTML dashboard
  fs.writeFileSync(DASHBOARD_FILE, buildDashboardHtml(), 'utf-8');
}

function buildDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AgentForge — Optimization Dashboard</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{--bg:#0c0e14;--surface:rgba(18,20,30,.85);--surface2:rgba(25,28,42,.9);--border:rgba(212,175,55,.12);--border2:rgba(212,175,55,.06);--gold:#d4af37;--gold2:#f0d060;--goldGlow:rgba(212,175,55,.08);--warmWhite:#f5f0e8;--warmWhite2:#c8c0b0;--warmWhite3:#7a7468;--green:#6fcf7c;--greenGlow:rgba(111,207,124,.12);--blue:#7cacf0;--blueGlow:rgba(124,172,240,.1);--red:#e06060;--redGlow:rgba(224,96,96,.1)}
body{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display',sans-serif;background:var(--bg);color:var(--warmWhite);font-size:13px;padding:24px;line-height:1.5}
::-webkit-scrollbar{width:8px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(212,175,55,.15);border-radius:3px}
h1{font-size:20px;font-weight:600;margin-bottom:4px}
.sub{font-size:11px;color:var(--warmWhite3);margin-bottom:24px}
.metrics{display:flex;gap:12px;margin-bottom:24px}
.m{flex:1;background:var(--surface);border:1px solid var(--border2);border-radius:12px;padding:14px 18px;position:relative;overflow:hidden}
.m::before{content:'';position:absolute;top:0;left:0;right:0;height:2px}
.m.gold::before{background:linear-gradient(90deg,transparent,var(--gold),transparent)}
.m.green::before{background:linear-gradient(90deg,transparent,var(--green),transparent)}
.m.blue::before{background:linear-gradient(90deg,transparent,var(--blue),transparent)}
.m-val{font-size:22px;font-weight:700;letter-spacing:-.5px}
.m-label{font-size:10px;color:var(--warmWhite3);text-transform:uppercase;letter-spacing:.8px;margin-top:2px}
.panel{background:var(--surface);border:1px solid var(--border2);border-radius:14px;margin-bottom:20px;overflow:hidden}
.panel-head{padding:14px 18px;font-size:13px;font-weight:600;border-bottom:1px solid var(--border2)}
.panel-body{padding:16px 18px}
.chart-wrap{height:240px;position:relative}
.grid-2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.radar-wrap{display:flex;justify-content:center;padding:20px 0}
.exp-row{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--border2);font-size:11px}
.exp-row:last-child{border-bottom:none}
.exp-id{font-weight:700;width:28px;text-align:center;flex-shrink:0}
.exp-id.baseline{color:var(--blue)}
.exp-id.kept{color:var(--green)}
.exp-id.discarded{color:var(--red)}
.exp-info{flex:1;min-width:0}
.exp-desc{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.exp-score{font-weight:600;font-size:13px;width:50px;text-align:right;flex-shrink:0}
.exp-badge{font-size:9px;padding:2px 6px;border-radius:4px;font-weight:700;flex-shrink:0}
.exp-badge.kept{background:var(--greenGlow);color:var(--green)}
.exp-badge.discarded{background:var(--redGlow);color:var(--red)}
.exp-badge.baseline{background:var(--blueGlow);color:var(--blue)}
.dim-row{display:flex;align-items:center;gap:8px;padding:4px 0}
.dim-name{font-size:11px;width:160px;flex-shrink:0;color:var(--warmWhite2)}
.dim-bar{flex:1;height:6px;background:var(--surface2);border-radius:3px;overflow:hidden}
.dim-fill{height:100%;border-radius:3px;transition:width .4s}
.dim-val{font-size:11px;font-weight:600;width:40px;text-align:right;flex-shrink:0}
.status{font-size:11px;color:var(--warmWhite3);text-align:center;padding:20px}
</style>
</head>
<body>
<h1>AgentForge</h1>
<div class="sub" id="status">Loading...</div>

<div class="metrics" id="metrics"></div>

<div class="grid-2">
  <div class="panel"><div class="panel-head">Score Progression</div><div class="panel-body"><div class="chart-wrap"><canvas id="chart"></canvas></div></div></div>
  <div class="panel"><div class="panel-head">Current Dimension Scores</div><div class="panel-body" id="dimensions"></div></div>
</div>

<div class="panel"><div class="panel-head">Experiment Log</div><div class="panel-body" id="expLog"></div></div>

<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js"></script>
<script>
var chartInstance = null;

function render(data) {
  // Status
  document.getElementById('status').textContent =
    data.totalExperiments + ' experiments · baseline ' + data.baselineScore + ' · best ' + data.bestScore +
    ' · kept ' + data.kept + ' · discarded ' + data.discarded;

  // Metrics
  var improvement = (data.bestScore - data.baselineScore).toFixed(1);
  document.getElementById('metrics').innerHTML =
    '<div class="m gold"><div class="m-val" style="color:var(--gold2)">' + data.bestScore + '</div><div class="m-label">Best Score</div></div>' +
    '<div class="m green"><div class="m-val" style="color:var(--green)">+' + improvement + '</div><div class="m-label">Improvement</div></div>' +
    '<div class="m blue"><div class="m-val" style="color:var(--blue)">' + data.totalExperiments + '</div><div class="m-label">Experiments</div></div>';

  // Chart
  if (chartInstance) chartInstance.destroy();
  var labels = data.experiments.map(function(e) { return '#' + e.id; });
  var scores = data.experiments.map(function(e) { return e.compositeScore; });
  var colors = data.experiments.map(function(e) { return e.status === 'kept' ? '#6fcf7c' : e.status === 'discarded' ? '#e06060' : '#7cacf0'; });

  chartInstance = new Chart(document.getElementById('chart'), {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        data: scores, borderColor: '#d4af37', backgroundColor: 'rgba(212,175,55,.08)',
        fill: true, borderWidth: 2, tension: 0.3, pointRadius: 5,
        pointBackgroundColor: colors, pointBorderColor: colors
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(212,175,55,.04)' }, ticks: { color: '#7a7468', font: { size: 10 } } },
        y: { min: 0, max: 100, grid: { color: 'rgba(212,175,55,.04)' }, ticks: { color: '#7a7468', font: { size: 10 } } }
      }
    }
  });

  // Dimensions
  var last = data.experiments[data.experiments.length - 1];
  if (last) {
    var dims = ['contextEfficiency','toolCallEfficiency','routingAccuracy','escalationOverhead','decompositionQuality','coordinationCost'];
    var names = ['Context efficiency','Tool call efficiency','Routing accuracy','Escalation overhead','Decomposition quality','Coordination cost'];
    var html = '';
    for (var i = 0; i < dims.length; i++) {
      var val = last.scores[dims[i]];
      var color = val >= 70 ? 'var(--green)' : val >= 40 ? 'var(--gold)' : 'var(--red)';
      html += '<div class="dim-row"><span class="dim-name">' + names[i] + '</span><div class="dim-bar"><div class="dim-fill" style="width:' + val + '%;background:' + color + '"></div></div><span class="dim-val" style="color:' + color + '">' + val + '</span></div>';
    }
    document.getElementById('dimensions').innerHTML = html;
  }

  // Experiment log
  var logHtml = '';
  for (var j = data.experiments.length - 1; j >= 0; j--) {
    var e = data.experiments[j];
    var desc = e.mutation ? e.mutation.description : 'Original — no changes';
    logHtml += '<div class="exp-row"><span class="exp-id ' + e.status + '">#' + e.id + '</span><div class="exp-info"><div class="exp-desc">' + desc + '</div></div><span class="exp-score">' + e.compositeScore + '</span><span class="exp-badge ' + e.status + '">' + e.status + '</span></div>';
  }
  document.getElementById('expLog').innerHTML = logHtml || '<div class="status">No experiments yet</div>';
}

function load() {
  fetch('results.json').then(function(r) { return r.json(); }).then(render).catch(function() {
    document.getElementById('status').textContent = 'No results yet. Run: npx ts-node src/agentforge/cli.ts baseline';
  });
}

load();
setInterval(load, 10000);
</script>
</body>
</html>`;
}
