import type { TopicPack } from '../../types';

export const devopsPack: TopicPack = {
  id: 'devops',
  title: 'DevOps & Cloud',
  subtitle: 'Ship software safely, repeatedly and calmly.',
  description:
    'Build the Linux, container, pipeline and observability skills that turn deployments from events into routine.',
  keywords: [
    'devops',
    'docker',
    'kubernetes',
    'k8s',
    'container',
    'containers',
    'cloud',
    'aws',
    'azure',
    'gcp',
    'ci/cd',
    'cicd',
    'terraform',
    'linux',
    'sre',
    '运维',
    '云原生',
    '容器',
    '部署',
  ],
  category: 'Infrastructure',
  level: 'Intermediate',
  tags: ['Linux', 'Docker', 'CI/CD', 'Kubernetes', 'SRE'],
  stages: [
    {
      title: 'Linux & networking foundations',
      summary:
        'Get comfortable in the environment where almost every service eventually runs.',
      concepts: [
        {
          title: 'Shell & Linux mental model',
          summary:
            'Work with processes, permissions, files, pipes and environment variables without treating the terminal as magic.',
          practice:
            'Write a backup script with set -euo pipefail, a timestamped archive, logging and a clear exit code.',
        },
        {
          title: 'Networking for operators',
          summary:
            'Debug the path from DNS to TLS to your process, and understand where proxies and load balancers sit.',
          practice:
            'Trace one HTTPS request with curl -v and openssl s_client, and label every handshake step.',
        },
        {
          title: 'Git & collaboration workflows',
          summary:
            'Keep changes small and reviewable, use trunk-based development and resolve history cleanly.',
          practice:
            'Create a feature branch, split one large commit into two focused commits and open a concise pull request.',
        },
      ],
    },
    {
      title: 'Containers & build',
      summary:
        'Package an application with its runtime so the same artifact behaves the same everywhere.',
      concepts: [
        {
          title: 'Images & containers',
          summary:
            'Understand layers, namespaces and the difference between building an image and running a container.',
          practice:
            'Containerize a small app with a multi-stage Dockerfile that runs as a non-root user.',
        },
        {
          title: 'Runtime configuration & secrets',
          summary:
            'Inject environment-specific configuration at runtime and keep credentials out of images and source control.',
          practice:
            'Write a Compose file for an app and database with health checks, volumes and env-file configuration.',
        },
        {
          title: 'Registries & supply chain',
          summary:
            'Pin base images, scan dependencies and restrict what a container can do after it starts.',
          practice:
            'Build and scan a small image, run it read-only with dropped capabilities and record the changes.',
        },
      ],
    },
    {
      title: 'CI/CD & infrastructure',
      summary:
        'Automate the path from commit to production and describe infrastructure in versioned code.',
      concepts: [
        {
          title: 'Pipeline design',
          summary:
            'Get fast feedback first, cache dependencies, run meaningful tests and promote one immutable artifact.',
          practice:
            'Create a pipeline with lint, test, build and a manually approved deploy stage using cached dependencies.',
        },
        {
          title: 'Infrastructure as code',
          summary:
            'Use declarative tools, remote state and plan reviews so infrastructure changes are reviewed like code.',
          practice:
            'Provision a small storage bucket with Terraform, inspect the plan and destroy it afterward.',
        },
        {
          title: 'Deployment strategies',
          summary:
            'Choose rolling, blue-green or canary releases based on risk, and design the rollback before you need it.',
          practice:
            'Write a canary rollout plan with success metrics, traffic steps and an automatic rollback trigger.',
        },
      ],
    },
    {
      title: 'Operating in production',
      summary:
        'Know what is happening, respond to incidents without drama and keep reliability and cost under control.',
      concepts: [
        {
          title: 'Observability',
          summary:
            'Connect metrics, logs and traces to user-facing SLIs, and alert on symptoms instead of every fluctuating resource.',
          practice:
            'Define three SLOs for a checkout service, then write alerts that fire only when user impact is likely.',
        },
        {
          title: 'Incident response',
          summary:
            'Mitigate first, communicate clearly, assign roles and write a blameless postmortem that changes the system.',
          practice:
            'Write a runbook for elevated 5xx errors, from dashboard to rollback, and run a tabletop exercise.',
        },
        {
          title: 'Reliability & cost',
          summary:
            'Use autoscaling, quotas, backups and restore drills to keep service healthy without paying for idle capacity.',
          practice:
            'Restore a database backup into a fresh environment and record the actual recovery time.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'What is the main benefit of a multi-stage Dockerfile?',
      options: [
        'It makes the container start without a runtime',
        'It keeps build tools and intermediate files out of the final image',
        'It removes the need for a base image',
        'It automatically encrypts all application secrets',
      ],
      answer: 1,
      explanation:
        'Build stages can compile or bundle with full tooling, while the final stage copies only the runtime artifacts. The resulting image is smaller and has a smaller attack surface.',
    },
    {
      question: 'Which alert is the best example of alerting on a user-facing symptom?',
      options: [
        'CPU usage has been above 60% for five minutes',
        'One pod restarted once during a deployment',
        'Checkout success rate is below 98% for five minutes',
        'A developer pushed more than ten commits today',
      ],
      answer: 2,
      explanation:
        'High CPU or a single restart may be harmless. A drop in checkout success directly describes user pain and is worth paging someone; resource alerts are better kept as diagnostics or slower tickets.',
    },
    {
      question: 'What does terraform plan do?',
      options: [
        'Applies the configuration immediately',
        'Previews the changes Terraform would make to reach the desired state',
        'Destroys all managed infrastructure',
        'Formats the Terraform source files',
      ],
      answer: 1,
      explanation:
        'plan compares the configuration and recorded state with the real infrastructure and shows a proposed set of changes. Inspecting that plan before apply is a core review step.',
    },
    {
      question: 'During an incident, what is the best first priority?',
      options: [
        'Find the person who introduced the bug',
        'Mitigate customer impact, for example by rolling back or failing over',
        'Rewrite the affected service from scratch',
        'Add more dashboards before doing anything else',
      ],
      answer: 1,
      explanation:
        'Stop the bleeding first: roll back, disable a feature or shift traffic to restore service. Root-cause analysis and system improvements come after users are no longer affected.',
    },
    {
      question: 'Why should infrastructure changes be reviewed through version control and a plan step?',
      options: [
        'It makes deployments slower, which is safer',
        'It gives the team a reviewable, reproducible record of what will change before it happens',
        'It removes the need for backups',
        'It automatically fixes misconfigured cloud resources',
      ],
      answer: 1,
      explanation:
        'A pull request plus a plan shows the concrete diff to reviewers and creates an audit trail. It does not replace backups or guarantee correctness, but it makes risky changes visible before apply.',
    },
  ],
  resources: [
    { label: 'Docker — Get started', url: 'https://docs.docker.com/get-started/' },
    { label: 'Kubernetes — Concepts', url: 'https://kubernetes.io/docs/concepts/' },
    { label: 'Terraform — Tutorials', url: 'https://developer.hashicorp.com/terraform/tutorials' },
    { label: 'Google SRE — Workbook', url: 'https://sre.google/workbook/table-of-contents/' },
  ],
  snippets: {
    1: {
      language: 'dockerfile',
      label: 'A small multi-stage image',
      code: `FROM node:22-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM node:22-alpine AS runtime\nENV NODE_ENV=production\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev && npm cache clean --force\nCOPY --from=build /app/dist ./dist\nUSER node\nEXPOSE 3000\nCMD ["node", "dist/server.js"]`,
    },
    2: {
      language: 'yaml',
      label: 'A fast-feedback CI skeleton',
      code: `name: ci\non: [pull_request]\njobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n          cache: npm\n      - run: npm ci\n      - run: npm run lint\n      - run: npm test\n      - run: npm run build`,
    },
  },
};
