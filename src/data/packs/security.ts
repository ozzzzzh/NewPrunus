import type { TopicPack } from '../../types';

export const securityPack: TopicPack = {
  id: 'security',
  title: 'Cybersecurity',
  subtitle: 'Think like an attacker, defend like an engineer.',
  description:
    'Build a practical security foundation across identity, web applications, networks and incident response, with hands-on labs at every stage.',
  keywords: [
    'cybersecurity',
    'cyber security',
    'information security',
    'infosec',
    'security',
    'pentest',
    'penetration testing',
    'ethical hacking',
    'owasp',
    'appsec',
    '网络安全',
    '信息安全',
    '渗透测试',
    'web安全',
  ],
  category: 'Security',
  level: 'Beginner',
  tags: ['Security', 'OWASP', 'Networking', 'Blue Team'],
  stages: [
    {
      title: 'Security foundations',
      summary:
        'Learn to think in assets, adversaries and trust boundaries before reaching for tools.',
      concepts: [
        {
          title: 'Threat modeling & the CIA triad',
          summary:
            'Protect confidentiality, integrity and availability by mapping assets, entry points and trust boundaries.',
          practice:
            'Draw a simple web app, mark its trust boundaries and list one credible threat and control per boundary.',
        },
        {
          title: 'Identity, authentication & authorization',
          summary:
            'Tell authentication from authorization, and apply MFA, session hygiene and least privilege deliberately.',
          practice:
            'Map a sign-in flow for a SaaS app and mark where authentication, authorization and session checks happen.',
        },
        {
          title: 'Cryptography in practice',
          summary:
            'Choose hashing, symmetric encryption and TLS for the right job, and understand where keys live.',
          practice:
            'For password storage, data at rest and data in transit, pick a primitive and write one sentence on why.',
        },
      ],
    },
    {
      title: 'Web application security',
      summary:
        'Understand the recurring bug classes that account for most real-world web incidents.',
      concepts: [
        {
          title: 'The OWASP Top 10 mental model',
          summary:
            'Group web risks into access control, injection, misconfiguration, supply chain and design failures.',
          practice:
            'Take one app you know and map five OWASP categories to a concrete control or test for each.',
        },
        {
          title: 'Input handling & injection',
          summary:
            'Use parameterized queries, contextual output encoding, allow-list validation and a strict CSP.',
          practice:
            'Fix a deliberately unsafe query and an unescaped template in a local lab using parameters and encoding.',
        },
        {
          title: 'Sessions & access control',
          summary:
            'Find broken object-level authorization, protect cookies and make every request prove what it may do.',
          practice:
            'Build an authorization test matrix for five endpoints covering anonymous, user and admin roles.',
        },
      ],
    },
    {
      title: 'Networks & systems',
      summary:
        'See the infrastructure behind the app: what is exposed, what is logged and how attacks are detected.',
      concepts: [
        {
          title: 'Network visibility & hardening',
          summary:
            'Read ports, protocols and TLS configuration, then reduce exposure with segmentation and allow-lists.',
          practice:
            'In an authorized lab, scan one host, list exposed services and write a three-item hardening checklist.',
        },
        {
          title: 'Endpoint & cloud hardening',
          summary:
            'Apply patching, least-privilege IAM, secret management and secure baseline configuration across systems.',
          practice:
            'In a sandbox cloud account, find one over-privileged role, restrict it and document the change.',
        },
        {
          title: 'Detection & logging',
          summary:
            'Turn attacker behavior into detection hypotheses using asset logs, network telemetry and alert tuning.',
          practice:
            'Choose one ATT&CK technique and write what evidence it would leave in your logs.',
        },
      ],
    },
    {
      title: 'Responding & communicating',
      summary:
        'Handle incidents in order, prioritize remediation by real risk and write findings people act on.',
      concepts: [
        {
          title: 'Incident response lifecycle',
          summary:
            'Prepare, identify, contain, eradicate, recover and learn, with clear roles before an incident starts.',
          practice:
            'Run a tabletop exercise for a phishing-to-ransomware scenario and record decisions at each phase.',
        },
        {
          title: 'Vulnerability management',
          summary:
            'Combine severity scores with exploitability, exposure and business context to prioritize fixes.',
          practice:
            'Rank ten sample findings with different CVSS scores, exposures and compensating controls.',
        },
        {
          title: 'Evidence & responsible reporting',
          summary:
            'Stay within scope, collect only what proves impact and write findings with clear reproduction and fixes.',
          practice:
            'Write a one-page finding with summary, impact, evidence, affected asset, severity and remediation.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Which approach is appropriate for storing user passwords?',
      options: [
        'A fast unsalted SHA-256 hash',
        'A salted, slow password hash such as Argon2id or bcrypt',
        'Reversible AES encryption with the key in the database',
        'Base64 encoding of the password',
      ],
      answer: 1,
      explanation:
        'Passwords need a slow, salted, memory-hard or adaptive hash so guessing and rainbow-table attacks stay expensive. Hashing is one-way; encryption and encoding are reversible.',
    },
    {
      question:
        'A user changes the order id in a URL from 1042 to 1043 and sees another customer’s order. What class of flaw is this?',
      options: [
        'Cross-site scripting',
        'Broken object-level authorization (IDOR)',
        'Insecure deserialization',
        'DNS cache poisoning',
      ],
      answer: 1,
      explanation:
        'The application authenticated the user but failed to check whether that user was allowed to access the specific object. Every object access needs a server-side authorization check.',
    },
    {
      question: 'What do parameterized queries primarily prevent?',
      options: [
        'Cross-site request forgery',
        'SQL injection',
        'Clickjacking',
        'Weak TLS ciphers',
      ],
      answer: 1,
      explanation:
        'Parameterized queries send SQL structure and values separately, so user input cannot change the query’s meaning. They do not address browser-side issues such as CSRF or clickjacking.',
    },
    {
      question: 'What does the principle of least privilege mean in practice?',
      options: [
        'Every user shares one admin account for simplicity',
        'People and services get only the permissions they need, for only as long as they need them',
        'Permissions are reviewed once every five years',
        'All permissions are hidden from users',
      ],
      answer: 1,
      explanation:
        'Least privilege limits both accidental damage and attacker reach. It means scoped roles, short-lived credentials and removing access when it is no longer required.',
    },
    {
      question: 'What is the primary goal of the containment phase of incident response?',
      options: [
        'Identify the root cause completely',
        'Limit the spread and impact of the incident while preserving evidence',
        'Publish a public statement',
        'Rebuild every system from scratch',
      ],
      answer: 1,
      explanation:
        'Containment stops an incident from getting worse, for example by isolating a host or revoking a token. It should preserve evidence so eradication and root-cause analysis remain possible.',
    },
  ],
  resources: [
    { label: 'OWASP — Top 10', url: 'https://owasp.org/www-project-top-ten/' },
    { label: 'OWASP — ASVS', url: 'https://owasp.org/www-project-application-security-verification-standard/' },
    { label: 'MITRE ATT&CK', url: 'https://attack.mitre.org/' },
    { label: 'PortSwigger — Web Security Academy', url: 'https://portswigger.net/web-security' },
  ],
  snippets: {
    1: {
      language: 'javascript',
      label: 'Parameterized queries keep data out of SQL structure',
      code: `// Never concatenate user input into SQL.\nconst { rows } = await db.query(\n  'SELECT id, email FROM users WHERE email = $1',\n  [email],\n);\n\n// Contextual output encoding is a separate control.\nconst escapeHtml = (value) =>\n  value.replace(/[&<>"']/g, (char) => ({\n    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',\n  })[char]);`,
    },
  },
};
