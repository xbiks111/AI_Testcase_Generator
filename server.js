'use strict';

const path = require('path');
const express = require('express');
const { load, save, nextId, uuid } = require('./lib/store');
const { generateAll, buildEstimation } = require('./lib/generator');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function ok(res, data) {
  res.json({ ok: true, data });
}

function fail(res, status, message) {
  res.status(status).json({ ok: false, message });
}

/* ------------------------- Stats / Dashboard ------------------------- */
app.get('/api/stats', (req, res) => {
  const db = load();
  const cases = db.testCases;
  const statusCounts = cases.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});
  const pos = cases.filter((c) => c.type === 'Positive').length;
  const neg = cases.filter((c) => c.type === 'Negative').length;
  const executed = cases.filter((c) => c.status !== 'Not Executed').length;
  const passed = cases.filter((c) => c.status === 'Passed').length;

  ok(res, {
    requirements: db.requirements.length,
    testPlans: db.testPlans.length,
    scenarios: db.scenarios.length,
    testCases: cases.length,
    positive: pos,
    negative: neg,
    defects: db.defects.length,
    openDefects: db.defects.filter((d) => !['Closed', 'Rejected', 'Verified'].includes(d.status)).length,
    executed,
    passed,
    passRate: executed ? Math.round((passed / executed) * 100) : 0,
    executionRate: cases.length ? Math.round((executed / cases.length) * 100) : 0,
    statusCounts,
    defectStatusCounts: db.defects.reduce((acc, d) => {
      acc[d.status] = (acc[d.status] || 0) + 1;
      return acc;
    }, {}),
    defectSeverityCounts: db.defects.reduce((acc, d) => {
      acc[d.severity] = (acc[d.severity] || 0) + 1;
      return acc;
    }, {})
  });
});

/* ------------------------- Requirements ------------------------- */
app.post('/api/requirements', (req, res) => {
  const { title, type, content } = req.body || {};
  if (!title || !content) return fail(res, 400, 'Title and content are required');

  const db = load();
  const id = nextId(db, 'requirement');
  const generated = generateAll({ title, type, content });

  const requirement = {
    id,
    title,
    type,
    content,
    createdAt: new Date().toISOString(),
    generated: true
  };
  db.requirements.push(requirement);

  const planId = nextId(db, 'testPlan');
  const testPlan = {
    id: planId,
    requirementId: id,
    title: `Test Plan - ${title}`,
    requirementType: type,
    ...generated.testPlan,
    createdAt: new Date().toISOString()
  };
  db.testPlans.push(testPlan);

  const scenarios = generated.scenarios.map((sc, i) => {
    const sid = nextId(db, 'scenario');
    return {
      id: sid,
      requirementId: id,
      testPlanId: planId,
      order: i + 1,
      title: sc.title,
      description: sc.description,
      priority: sc.priority,
      feature: sc.feature,
      createdAt: new Date().toISOString()
    };
  });
  db.scenarios.push(...scenarios);

  const testCases = generated.testCases.map((tc) => {
    const tcid = nextId(db, 'testCase');
    const sc = scenarios.find((s) => s.title === tc.scenarioTitle);
    return {
      id: tcid,
      tcId: `TC-${String(tcid).padStart(4, '0')}`,
      requirementId: id,
      scenarioId: sc ? sc.id : null,
      scenarioTitle: tc.scenarioTitle,
      requirementText: tc.requirementText,
      title: tc.title,
      type: tc.type,
      preconditions: tc.preconditions,
      testData: tc.testData,
      steps: tc.steps,
      expectedResult: tc.expectedResult,
      actualResult: '',
      status: 'Not Executed',
      priority: tc.priority,
      complexity: tc.complexity,
      linkedDefectIds: [],
      createdAt: new Date().toISOString()
    };
  });
  db.testCases.push(...testCases);

  const estimation = generated.estimation;
  save(db);

  ok(res, {
    requirement,
    testPlan,
    scenarios,
    testCases: testCases.map((t) => ({ id: t.id, tcId: t.tcId, title: t.title, type: t.type, status: t.status })),
    estimation
  });
});

app.get('/api/requirements', (req, res) => {
  const db = load();
  ok(res, db.requirements.map((r) => {
    const plan = db.testPlans.find((p) => p.requirementId === r.id);
    const scenarios = db.scenarios.filter((s) => s.requirementId === r.id);
    const cases = db.testCases.filter((c) => c.requirementId === r.id);
    return {
      ...r,
      planCount: plan ? 1 : 0,
      scenarioCount: scenarios.length,
      testCaseCount: cases.length,
      executed: cases.filter((c) => c.status !== 'Not Executed').length,
      passed: cases.filter((c) => c.status === 'Passed').length,
      defects: db.defects.filter((d) => d.requirementId === r.id).length
    };
  }));
});

app.get('/api/requirements/:id', (req, res) => {
  const db = load();
  const id = parseInt(req.params.id, 10);
  const requirement = db.requirements.find((r) => r.id === id);
  if (!requirement) return fail(res, 404, 'Requirement not found');
  const testPlan = db.testPlans.find((p) => p.requirementId === id) || null;
  const scenarios = db.scenarios.filter((s) => s.requirementId === id);
  const testCases = db.testCases.filter((c) => c.requirementId === id);
  const defects = db.defects.filter((d) => d.requirementId === id);
  const estimation = buildEstimation({ requirements: [{ id }], scenarios, testCases });
  ok(res, { requirement, testPlan, scenarios, testCases, defects, estimation });
});

app.delete('/api/requirements/:id', (req, res) => {
  const db = load();
  const id = parseInt(req.params.id, 10);
  const idx = db.requirements.findIndex((r) => r.id === id);
  if (idx === -1) return fail(res, 404, 'Requirement not found');

  db.requirements.splice(idx, 1);
  db.testPlans = db.testPlans.filter((p) => p.requirementId !== id);
  db.scenarios = db.scenarios.filter((s) => s.requirementId !== id);
  const removedIds = new Set(db.testCases.filter((c) => c.requirementId === id).map((c) => c.id));
  db.testCases = db.testCases.filter((c) => c.requirementId !== id);
  db.defects = db.defects.filter((d) => {
    if (d.requirementId === id) return false;
    d.linkedTestCaseIds = (d.linkedTestCaseIds || []).filter((tid) => !removedIds.has(tid));
    return true;
  });
  save(db);
  ok(res, { deleted: id });
});

/* ------------------------- Test Cases ------------------------- */
app.get('/api/testcases', (req, res) => {
  const db = load();
  let cases = db.testCases;
  if (req.query.requirementId) {
    cases = cases.filter((c) => c.requirementId === parseInt(req.query.requirementId, 10));
  }
  ok(res, cases);
});

app.patch('/api/testcases/:id', (req, res) => {
  const db = load();
  const id = parseInt(req.params.id, 10);
  const tc = db.testCases.find((c) => c.id === id);
  if (!tc) return fail(res, 404, 'Test case not found');

  const { status, actualResult, linkedDefectIds } = req.body || {};
  if (status !== undefined) tc.status = status;
  if (actualResult !== undefined) tc.actualResult = actualResult;
  if (linkedDefectIds !== undefined) tc.linkedDefectIds = linkedDefectIds;
  tc.updatedAt = new Date().toISOString();
  save(db);
  ok(res, tc);
});

/* ------------------------- Defects ------------------------- */
app.post('/api/defects', (req, res) => {
  const db = load();
  const body = req.body || {};
  const { title, description, severity, priority, status, assignedTo, stepsToReproduce, expectedResult, actualResult, requirementId, linkedTestCaseIds } = body;
  if (!title || !description) return fail(res, 400, 'Title and description are required');

  const id = nextId(db, 'defect');
  const defect = {
    id,
    defectId: `DEF-${String(id).padStart(4, '0')}`,
    title,
    description,
    severity: severity || 'Medium',
    priority: priority || 'Medium',
    status: status || 'New',
    assignedTo: assignedTo || '',
    stepsToReproduce: stepsToReproduce || [],
    expectedResult: expectedResult || '',
    actualResult: actualResult || '',
    requirementId: requirementId || null,
    linkedTestCaseIds: linkedTestCaseIds || [],
    createdBy: 'System',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.defects.push(defect);

  if (defect.linkedTestCaseIds.length) {
    db.testCases.forEach((tc) => {
      if (defect.linkedTestCaseIds.includes(tc.id)) {
        if (!tc.linkedDefectIds.includes(id)) tc.linkedDefectIds.push(id);
      }
    });
  }
  save(db);
  ok(res, defect);
});

app.get('/api/defects', (req, res) => {
  const db = load();
  ok(res, db.defects);
});

app.patch('/api/defects/:id', (req, res) => {
  const db = load();
  const id = parseInt(req.params.id, 10);
  const defect = db.defects.find((d) => d.id === id);
  if (!defect) return fail(res, 404, 'Defect not found');

  const allowed = ['title', 'description', 'severity', 'priority', 'status', 'assignedTo', 'stepsToReproduce', 'expectedResult', 'actualResult'];
  const body = req.body || {};
  allowed.forEach((k) => {
    if (body[k] !== undefined) defect[k] = body[k];
  });
  defect.updatedAt = new Date().toISOString();
  save(db);
  ok(res, defect);
});

app.delete('/api/defects/:id', (req, res) => {
  const db = load();
  const id = parseInt(req.params.id, 10);
  const idx = db.defects.findIndex((d) => d.id === id);
  if (idx === -1) return fail(res, 404, 'Defect not found');
  db.defects.splice(idx, 1);
  db.testCases.forEach((tc) => {
    tc.linkedDefectIds = tc.linkedDefectIds.filter((did) => did !== id);
  });
  save(db);
  ok(res, { deleted: id });
});

/* ------------------------- Reports ------------------------- */
app.get('/api/reports', (req, res) => {
  const db = load();
  const cases = db.testCases;
  const defects = db.defects;

  const byStatus = cases.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, {});
  const byType = cases.reduce((acc, c) => {
    acc[c.type] = (acc[c.type] || 0) + 1;
    return acc;
  }, {});
  const byScenario = {};
  cases.forEach((c) => {
    byScenario[c.scenarioTitle] = byScenario[c.scenarioTitle] || { total: 0, passed: 0, failed: 0, blocked: 0, notExecuted: 0 };
    byScenario[c.scenarioTitle].total++;
    if (c.status === 'Passed') byScenario[c.scenarioTitle].passed++;
    if (c.status === 'Failed') byScenario[c.scenarioTitle].failed++;
    if (c.status === 'Blocked') byScenario[c.scenarioTitle].blocked++;
    if (c.status === 'Not Executed') byScenario[c.scenarioTitle].notExecuted++;
  });

  const defectByStatus = defects.reduce((acc, d) => {
    acc[d.status] = (acc[d.status] || 0) + 1;
    return acc;
  }, {});
  const defectBySeverity = defects.reduce((acc, d) => {
    acc[d.severity] = (acc[d.severity] || 0) + 1;
    return acc;
  }, {});
  const defectByPriority = defects.reduce((acc, d) => {
    acc[d.priority] = (acc[d.priority] || 0) + 1;
    return acc;
  }, {});

  const reqCoverage = db.requirements.map((r) => {
    const rc = db.testCases.filter((c) => c.requirementId === r.id);
    const executed = rc.filter((c) => c.status !== 'Not Executed').length;
    return {
      id: r.id,
      title: r.title,
      total: rc.length,
      executed,
      executionRate: rc.length ? Math.round((executed / rc.length) * 100) : 0,
      defects: db.defects.filter((d) => d.requirementId === r.id).length
    };
  });

  const recentDefects = [...defects].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

  ok(res, { byStatus, byType, byScenario, defectByStatus, defectBySeverity, defectByPriority, reqCoverage, recentDefects });
});

/* ------------------------- Health ------------------------- */
app.get('/api/health', (req, res) => ok(res, { status: 'ok', time: new Date().toISOString() }));

app.use((req, res) => {
  if (req.path.startsWith('/api')) return fail(res, 404, 'Not found');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`STLC Management System running at http://localhost:${PORT}`);
});
