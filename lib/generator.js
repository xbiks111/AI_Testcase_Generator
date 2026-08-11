'use strict';

const FEATURE_KEYWORDS = [
  { feature: 'Authentication & Authorization', words: ['login', 'log in', 'sign in', 'sign up', 'signup', 'register', 'registration', 'password', 'authentication', 'authenticate', 'authorization', 'session', 'token', 'otp', 'logout', 'log out', '2fa', 'captcha', 'credential'] },
  { feature: 'Payment & Order Management', words: ['payment', 'checkout', 'cart', 'shopping cart', 'order', 'invoice', 'refund', 'transaction', 'payment gateway', 'coupon', 'discount', 'price', 'billing', 'order management', 'credit card', 'debit card', 'cancelled order'] },
  { feature: 'Search & Filter', words: ['search', 'filter', 'browse', 'sort', 'query', 'result', 'keyword', 'advance search', 'price range', 'category'] },
  { feature: 'Notifications & Alerts', words: ['notification', 'alert', 'email', 'sms', 'message', 'push', 'reminder', 'subscribe', 'newsletter'] },
  { feature: 'File & Document Management', words: ['upload', 'download', 'file', 'document', 'attachment', 'import', 'export', 'image', 'csv', 'pdf'] },
  { feature: 'Reporting & Analytics', words: ['report', 'dashboard', 'chart', 'analytics', 'metric', 'statistic', 'trend', 'summary', 'kpi'] },
  { feature: 'Account & Profile Management', words: ['profile', 'account', 'settings', 'preference', 'address', 'contact', 'personal information', 'password change', 'reset password'] },
  { feature: 'Access Control & Roles', words: ['admin', 'role', 'permission', 'access', 'privilege', 'rbac', 'user role', 'restrict'] },
  { feature: 'Catalog & Inventory', words: ['product', 'inventory', 'stock', 'catalog', 'category', 'item', 'sku', 'warehouse', 'supplier'] },
  { feature: 'API & Integration', words: ['api', 'integration', 'third party', 'webhook', 'rest', 'endpoint', 'callback', 'sso'] },
  { feature: 'Security & Data Privacy', words: ['encrypt', 'security', 'privacy', 'data protection', 'gdpr', 'pci', 'sensitive data', 'mask'] },
  { feature: 'Navigation & UX', words: ['navigation', 'menu', 'page', 'screen', 'workflow', 'step', 'wizard', 'redirect', 'landing page'] }
];

const SEVERITY_HINT = {
  login: 'High', payment: 'High', security: 'High', password: 'High', order: 'High',
  report: 'Medium', search: 'Medium', notification: 'Medium', profile: 'Low'
};

function detectFeature(text) {
  const lower = (text || '').toLowerCase();
  let best = null;
  let bestCount = 0;
  for (const f of FEATURE_KEYWORDS) {
    let count = 0;
    for (const w of f.words) {
      if (lower.includes(w)) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      best = f.feature;
    }
  }
  return best || 'General Functionality';
}

function severityFor(text) {
  const lower = (text || '').toLowerCase();
  for (const key of Object.keys(SEVERITY_HINT)) {
    if (lower.includes(key)) return SEVERITY_HINT[key];
  }
  return 'Medium';
}

function estimateComplexity(text) {
  const lower = (text || '').toLowerCase();
  if (/(password|payment|security|encrypt|api|integration|concurren|transaction|role|permission|refund|credit card)/.test(lower)) return 'High';
  if (/(search|report|upload|notification|filter|sort|workflow|multi|cart|order|checkout)/.test(lower)) return 'Medium';
  return 'Low';
}

function splitIntoLines(content) {
  return (content || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

function extractRequirements(content, reqType) {
  const lines = splitIntoLines(content);
  const requirements = [];
  const skipWords = ['requirement', 'user story', 'business requirement', 'prd', 'brd', 'system specification', 'functional specification', 'table of contents', 'document version', 'prepared by', 'reviewed by', 'approved by'];

  let currentHeading = '';
  for (const rawLine of lines) {
    let line = rawLine;
    let isBullet = false;
    let isHeading = false;

    const numberedHeading = line.match(/^(\d+\.\d+(\.\d+)*)\s+(.+)$/);
    if (numberedHeading) {
      isHeading = true;
      line = numberedHeading[3].trim();
    } else {
      const headingMatch = line.match(/^#+\s+(.*)$/);
      if (headingMatch) {
        isHeading = true;
        line = headingMatch[1].trim();
      } else {
        const bulletMatch = line.match(/^(\s*)([-*•▪◦>]|\d+[.):]|[a-z]\))\s*(.*)$/i);
        if (bulletMatch && bulletMatch[3]) {
          isBullet = true;
          line = bulletMatch[3].trim();
        }
      }
    }

    if (!line) continue;

    const isShortTitle = line.length > 2 && line.length < 80 && !line.endsWith('.') && !/[.;,]$/.test(line) && !isBullet;

    if (isHeading || (isShortTitle && !/^(the|a|an|this|it|user|system|shall|should|must|will|can|each|all|any)\s/i.test(line) && !/^[\s]*[a-z]/.test(line))) {
      if (line.toLowerCase().split(/\s+/).length <= 8 && !line.endsWith('.')) {
        currentHeading = line;
        continue;
      }
    }

    const hasReqKeyword = /\b(shall|should|must|will|can|shall be able to|is able to|is expected to|need to|has to|supports|allows|enables|provides|validates|authenticates|calculates|displays|sends|generates|stores|updates|deletes|requires|prevents)\b/i.test(line);
    const endsSentence = /[.!?:]$/.test(line);
    const startsAction = /^(user|system|admin|customer|the user|the system|application|platform)\b/i.test(line);

    if (hasReqKeyword && endsSentence) {
      const isSkip = skipWords.some((w) => line.toLowerCase().includes(w.toLowerCase()) && line.length < 90);
      if (!isSkip) {
        requirements.push({ text: line, feature: detectFeature(line), heading: currentHeading });
      }
    } else if (startsAction && endsSentence && line.length < 160) {
      requirements.push({ text: line, feature: detectFeature(line), heading: currentHeading });
    } else if (isBullet && endsSentence && line.length > 5 && line.length < 200) {
      requirements.push({ text: line, feature: detectFeature(line), heading: currentHeading });
    }
  }

  if (requirements.length === 0) {
    lines.forEach((line) => {
      if (line.length > 5 && line.length < 200) {
        requirements.push({ text: line, feature: detectFeature(line), heading: '' });
      }
    });
  }

  const unique = [];
  const seen = new Set();
  for (const r of requirements) {
    const k = r.text.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(r);
    }
  }
  return unique.slice(0, 60);
}

function buildScenarios(requirements) {
  const groups = {};
  requirements.forEach((r) => {
    if (!groups[r.feature]) groups[r.feature] = [];
    groups[r.feature].push(r);
  });

  return Object.keys(groups).map((feature, idx) => ({
    id: null,
    title: feature,
    description: `Test scenario covering the '${feature}' area. Validates the functional behavior, data handling, and edge cases of this module.`,
    priority: idx === 0 ? 'High' : idx % 2 === 0 ? 'Medium' : 'Low',
    feature,
    requirements: groups[feature]
  }));
}

function buildTestPlan({ requirement, requirements, scenarios, content }) {
  const features = [...new Set(requirements.map((r) => r.feature))];
  const totalCasesEst = requirements.length * 3 + scenarios.length * 2;

  return {
    overview: `Test plan for '${requirement.title}'. This plan is derived automatically from the uploaded ${requirement.type} document. It defines the scope, strategy, resources, and schedule for validating the application against the stated business requirements.`,
    objectives: [
      'Verify that all stated functional requirements are implemented correctly',
      'Ensure both positive (happy path) and negative (exception/edge) behavior is validated',
      'Identify defects early and track them to closure',
      'Validate data integrity, boundary conditions, and error handling',
      'Provide accurate and traceable test coverage for release decision'
    ],
    scope: features.map((f) => `Functional testing of ${f} module`),
    outOfScope: [
      'Non-functional testing (performance, load, security penetration) unless separately requested',
      'Infrastructure / environment hardening',
      'Third-party vendor code changes'
    ],
    strategy: [
      'Requirement-based black box functional testing',
      'Positive testing of all happy paths derived from each requirement',
      'Negative testing covering invalid inputs, boundary values, unauthorized access, and exception paths',
      'Regression testing of core workflows before release',
      'Exploratory testing sessions to discover untested scenarios'
    ],
    entryCriteria: [
      'Requirement document is baselined and available',
      'Test environment is provisioned with stable test data',
      'Test cases are designed and reviewed'
    ],
    exitCriteria: [
      '100% of planned test cases executed',
      'All Critical and High severity defects closed or risk-accepted',
      'No open blocker defects',
      'Test summary report approved by stakeholders'
    ],
    environment: [
      'Staging/test environment matching production configuration',
      'Supported browsers: Chrome, Edge, Firefox',
      'Test data repository with valid and invalid datasets'
    ],
    roles: [
      { role: 'Test Lead', responsibility: 'Plan ownership, scheduling, reporting, risk management' },
      { role: 'Test Engineer', responsibility: 'Design and execute test cases, log and verify defects' },
      { role: 'Business Analyst', responsibility: 'Clarify requirements, review test coverage' },
      { role: 'Developer', responsibility: 'Fix defects, support defect triage' }
    ],
    risks: [
      { risk: 'Ambiguity in requirements', mitigation: 'Clarify with BA, maintain assumptions log' },
      { risk: 'Environment instability', mitigation: 'Baseline environment early, freeze configuration' },
      { risk: 'Late defect discovery', mitigation: 'Early test design and continuous regression' }
    ],
    deliverables: [
      'Test Plan document',
      'Test Scenarios & Test Cases',
      'Defect report',
      'Test execution summary & test closure report'
    ],
    estimatedCases: totalCasesEst
  };
}

function buildEstimation({ requirements, scenarios, testCases }) {
  const caseCount = testCases.length;
  const complexCount = testCases.filter((c) => c.complexity === 'High').length;
  const mediumCount = testCases.filter((c) => c.complexity === 'Medium').length;
  const simpleCount = testCases.filter((c) => c.complexity === 'Low').length;

  const designTimeHr = complexCount * 0.5 + mediumCount * 0.3 + simpleCount * 0.15;
  const executionTimeHr = complexCount * 0.25 + mediumCount * 0.15 + simpleCount * 0.08;
  const scenarioDesignHr = scenarios.length * 0.5;
  const planHr = 3 + Math.min(requirements.length, 20) * 0.2;
  const defectMgmtHr = Math.max(1, caseCount * 0.04);
  const reportingHr = 4;

  const totalEffortHr = designTimeHr + executionTimeHr + scenarioDesignHr + planHr + defectMgmtHr + reportingHr;
  const teamSize = totalEffortHr <= 16 ? 1 : totalEffortHr <= 40 ? 2 : 3;
  const durationDays = Math.ceil((totalEffortHr / teamSize / 6) * 10) / 10;

  return {
    inputs: { requirements: requirements.length, scenarios: scenarios.length, testCases: caseCount, high: complexCount, medium: mediumCount, low: simpleCount },
    breakdown: {
      'Test Planning': { hours: round1(planHr), percent: pct(planHr, totalEffortHr) },
      'Scenario Design': { hours: round1(scenarioDesignHr), percent: pct(scenarioDesignHr, totalEffortHr) },
      'Test Case Design': { hours: round1(designTimeHr), percent: pct(designTimeHr, totalEffortHr) },
      'Test Execution': { hours: round1(executionTimeHr), percent: pct(executionTimeHr, totalEffortHr) },
      'Defect Management': { hours: round1(defectMgmtHr), percent: pct(defectMgmtHr, totalEffortHr) },
      'Reporting & Closure': { hours: round1(reportingHr), percent: pct(reportingHr, totalEffortHr) }
    },
    totalEffortHr: round1(totalEffortHr),
    teamSize,
    durationDays,
    avgPerCaseMin: caseCount ? Math.round(((designTimeHr + executionTimeHr) * 60) / caseCount) : 0
  };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function pct(part, total) {
  return Math.round((part / total) * 100);
}

function buildNegativeCases(text, feature, priority) {
  const lower = (text || '').toLowerCase();
  const cases = [];

  const add = (title, steps, expected, extra) => {
    cases.push({
      type: 'Negative',
      title,
      preconditions: extra.pre || 'Application is available and user has access to the relevant screen',
      testData: extra.data || '',
      steps,
      expectedResult: expected,
      priority,
      complexity: estimateComplexity(text + ' ' + (extra.data || ''))
    });
  };

  const base = (action) => [
    `Navigate to the relevant screen/module`,
    `Attempt to ${action} with the invalid input provided`,
    `Observe the system response`
  ];

  add(
    `Verify system rejects invalid input format for '${shorten(text)}'`,
    base('perform the operation'),
    'System displays a clear validation error message and does not proceed',
    { data: 'Invalid format (e.g., malformed email, non-numeric value where number is expected)' }
  );

  if (/(email|user name|username)/.test(lower)) {
    add(
      'Verify system rejects malformed email address',
      base('submit'),
      'System displays "Invalid email address" and blocks submission',
      { data: 'invalid-email@' }
    );
  }

  if (/(password|login|sign in|authenticate)/.test(lower)) {
    add(
      'Verify system rejects incorrect password',
      ['Enter a valid username', 'Enter an incorrect password', 'Click Sign In'],
      'System shows "Invalid username or password" and denies access',
      { data: 'Valid username + wrong password' }
    );
    add(
      'Verify system handles empty required credential fields',
      ['Leave the username field blank', 'Leave the password field blank', 'Click Sign In'],
      'System prevents submission and highlights mandatory fields',
      { data: 'Empty username and password' }
    );
  }

  if (/(amount|price|cost|balance|quantity|number|limit|count|budget)/.test(lower)) {
    add(
      `Verify system rejects negative/zero numeric input for '${shorten(text)}'`,
      base('enter the numeric value'),
      'System rejects negative or zero values and displays an appropriate validation message',
      { data: 'Value = -1 and Value = 0' }
    );
    add(
      `Verify system handles boundary/maximum value for '${shorten(text)}'`,
      base('enter the value'),
      'System enforces the defined upper boundary and handles overflow gracefully',
      { data: 'Value = maximum allowable limit and maximum + 1' }
    );
  }

  if (/(date|time|deadline|schedule|from date|to date)/.test(lower)) {
    add(
      'Verify system rejects invalid or out-of-range date values',
      base('enter the date'),
      'System rejects invalid dates (e.g., 31-Feb) and validates date range',
      { data: 'Invalid date 31/02/2025, or from-date greater than to-date' }
    );
  }

  if (/(upload|import|file|attachment|image|csv|pdf)/.test(lower)) {
    add(
      'Verify system rejects unsupported file types',
      base('upload the file'),
      'System rejects the file with "Unsupported file type" message',
      { data: 'File with extension .exe/.bat when images are expected' }
    );
    add(
      'Verify system enforces maximum file size limit',
      base('upload the file'),
      'System blocks upload above the size limit and shows a clear message',
      { data: 'File larger than the allowed maximum size' }
    );
  }

  if (/(search|filter)/.test(lower)) {
    add(
      'Verify search returns no results for non-matching keyword',
      base('search'),
      'System displays "No results found" message gracefully',
      { data: 'Keyword with no matching records' }
    );
    add(
      'Verify search handles special characters and empty query',
      base('search'),
      'System handles special characters safely (no errors/crashes) and prompts for empty queries',
      { data: 'Query = "%#@$^" and Query = (empty)' }
    );
  }

  if (/(admin|role|permission|access|authorization)/.test(lower)) {
    add(
      'Verify unauthorized user is denied access',
      ['Log in with a user lacking the required permission', 'Attempt to access the restricted function'],
      'System denies access and shows a permission denied message',
      { data: 'User with no required role/permission' }
    );
  }

  if (/(api|integration|webhook|endpoint)/.test(lower)) {
    add(
      'Verify API returns proper error on invalid or missing parameters',
      ['Invoke the API without required parameters', 'Invoke the API with malformed payload'],
      'API returns a 4xx error with a meaningful error code/message',
      { data: 'Missing required field / malformed JSON payload' }
    );
  }

  if (/(email|notification|sms|alert)/.test(lower)) {
    add(
      'Verify notification is not sent to invalid recipients',
      base('send the notification'),
      'System blocks delivery to invalid recipients and records the failure',
      { data: 'Invalid recipient email/phone number' }
    );
  }

  if (/(session|login|token|timeout)/.test(lower)) {
    add(
      'Verify session expiry is handled gracefully',
      ['Keep the session idle until it expires', 'Attempt to perform an action'],
      'System redirects to login with a session-expired message and preserves no partial state',
      { data: 'Expired user session' }
    );
  }

  if (cases.length < 2) {
    add(
      `Verify operation handles empty / blank mandatory fields for '${shorten(text)}'`,
      ['Leave all mandatory fields blank', 'Attempt to submit'],
      'System prevents submission and shows validation messages for mandatory fields',
      { data: 'All mandatory fields empty' }
    );
    add(
      'Verify system handles duplicate submission attempts',
      ['Perform the operation successfully once', 'Attempt to perform the exact same operation again'],
      'System prevents duplicate records or clearly handles the repeated operation',
      { data: 'Duplicate action executed twice in a row' }
    );
  }

  return cases.slice(0, 5);
}

function buildPositiveCases(text, feature, priority) {
  const cases = [{
    type: 'Positive',
    title: `Verify successful execution of: '${shorten(text)}'`,
    preconditions: 'Application is available and user has the required access and valid test data',
    testData: 'Valid input data as per requirement',
    steps: [
      'Navigate to the relevant screen/module',
      'Perform the action with valid input data',
      'Submit the action',
      'Verify the system response'
    ],
    expectedResult: `System executes the operation successfully and produces the expected outcome consistent with: "${text}"`,
    priority,
    complexity: estimateComplexity(text)
  }];

  const lower = (text || '').toLowerCase();
  if (/(login|authenticate|sign in)/.test(lower)) {
    cases.push({
      type: 'Positive',
      title: 'Verify successful login with valid credentials',
      preconditions: 'Valid user account exists',
      testData: 'Valid username and password',
      steps: ['Navigate to login screen', 'Enter valid credentials', 'Click Sign In', 'Verify landing page'],
      expectedResult: 'User is authenticated and redirected to the home/dashboard page',
      priority,
      complexity: estimateComplexity(text)
    });
  }
  if (/(search|filter)/.test(lower)) {
    cases.push({
      type: 'Positive',
      title: 'Verify search returns relevant results for valid keyword',
      preconditions: 'Record set contains matching data',
      testData: 'Valid search keyword',
      steps: ['Enter a valid keyword', 'Execute search', 'Verify results'],
      expectedResult: 'Search returns all relevant matching records sorted appropriately',
      priority,
      complexity: estimateComplexity(text)
    });
  }
  return cases;
}

function shorten(text, n = 90) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > n ? clean.slice(0, n - 1) + '...' : clean;
}

function generateAll({ title, type, content }) {
  const requirements = extractRequirements(content, type);

  if (requirements.length === 0) {
    requirements.push({ text: shorten(content, 160), feature: detectFeature(content), heading: '' });
  }

  const scenarios = buildScenarios(requirements);
  const testCases = [];

  scenarios.forEach((sc, si) => {
    sc.requirements.forEach((r) => {
      const prio = si === 0 ? 'High' : si % 2 === 0 ? 'Medium' : 'Low';
      const pos = buildPositiveCases(r.text, sc.feature, prio);
      const neg = buildNegativeCases(r.text, sc.feature, prio);
      pos.concat(neg).forEach((c, i) => {
        testCases.push({
          ...c,
          requirementText: r.text,
          scenarioTitle: sc.title,
          tcId: null,
          status: 'Not Executed',
          actualResult: '',
          linkedDefectIds: []
        });
      });
    });
  });

  const testPlan = buildTestPlan({ requirement: { title, type }, requirements, scenarios, content });
  const estimation = buildEstimation({ requirements, scenarios, testCases });

  return { requirements, scenarios, testCases, testPlan, estimation };
}

module.exports = {
  generateAll,
  extractRequirements,
  buildScenarios,
  buildEstimation,
  detectFeature,
  shorten
};
