# 🚀 Node.js CI/CD Pipeline — Production Grade

A production-ready Node.js REST API with a full DevOps pipeline: automated testing, security scanning, multi-stage Docker builds, Kubernetes deployment, and a Prometheus/Grafana monitoring stack.

---

## 📐 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        GitHub Repository                        │
│                                                                 │
│  push/PR  ──►  GitHub Actions Pipeline                          │
│                    │                                            │
│                    ├── 1. Code Quality (ESLint + Prettier)      │
│                    ├── 2. Tests (Node 18/20/21 matrix)          │
│                    ├── 3. Security Scan (npm audit + Trivy)     │
│                    ├── 4. Docker Build + Push (GHCR)            │
│                    ├── 5. Deploy → Staging  (develop branch)    │
│                    └── 6. Deploy → Production  (git tag)        │
└─────────────────────────────────────────────────────────────────┘

Kubernetes Cluster (EKS)
┌─────────────────┐   ┌─────────────────┐
│   Namespace:    │   │   Namespace:     │
│   staging       │   │   production     │
│   1 replica     │   │   3 replicas     │
│   HPA: 1–5      │   │   HPA: 3–10     │
└─────────────────┘   └─────────────────┘
         │                      │
         └──────────┬───────────┘
                    │
        NetworkPolicy + PodDisruptionBudget
        ReadinessProbe + LivenessProbe + StartupProbe

Monitoring
┌─────────────────┐   ┌─────────────────┐
│   Prometheus    │──►│    Grafana       │
│   Scrapes /metrics  │   Dashboards     │
│   Alert rules   │   │   Alerting       │
└─────────────────┘   └─────────────────┘
```

---

## 🗂️ Project Structure

```
.
├── .github/
│   └── workflows/
│       ├── ci-cd.yml              # Main CI/CD pipeline
│       ├── pr-checks.yml          # PR validation (title, branch naming)
│       └── dependency-update.yml  # Weekly automated security updates
│
├── app/
│   ├── src/
│   │   ├── index.js               # Express app entrypoint
│   │   ├── logger.js              # Structured Winston logger
│   │   ├── routes/
│   │   │   ├── api.js             # CRUD REST API
│   │   │   └── health.js          # /health, /health/live, /health/ready
│   │   └── middleware/
│   │       └── errorHandler.js    # Centralized error handling
│   ├── tests/
│   │   └── api.test.js            # Full test suite (Jest + Supertest)
│   ├── Dockerfile                 # Multi-stage production image
│   ├── .eslintrc.json
│   ├── .prettierrc
│   └── package.json
│
├── k8s/
│   ├── base/                      # Shared K8s manifests (Kustomize base)
│   │   ├── deployment.yaml        # Deployment with security contexts + probes
│   │   ├── service.yaml           # Service + HPA + PDB + NetworkPolicy
│   │   ├── ingress.yaml           # NGINX ingress + TLS (cert-manager)
│   │   └── kustomization.yaml
│   └── overlays/
│       ├── staging/               # Staging-specific overrides
│       └── production/            # Production-specific overrides
│
├── monitoring/
│   ├── prometheus.yml             # Prometheus scrape config
│   ├── alerts.yml                 # Alert rules (error rate, latency, uptime)
│   └── grafana/provisioning/      # Auto-provisioned datasource
│
├── scripts/
│   └── smoke-test.sh              # Post-deployment smoke tests
│
├── docker-compose.yml             # Local dev + monitoring stack
└── .env.example
```

---

## 🔄 CI/CD Pipeline

### Workflow triggers

| Event | Jobs Run |
|---|---|
| PR opened / updated | Quality, Tests, Security, Build (no push) |
| Push to `develop` | All jobs + **Deploy to Staging** |
| Push a `v*.*.*` tag | All jobs + **Deploy to Production** |

### Pipeline stages

```
Quality ──► Tests ──────────────► Build ──► Deploy (Staging or Production)
         └──► Security ──────────┘
```

**1. Code Quality** — ESLint (airbnb-base rules) + Prettier format check

**2. Tests** — Jest + Supertest across Node 18, 20, 21. Enforced coverage thresholds (80%).

**3. Security** — `npm audit` (fails on HIGH/CRITICAL) + Trivy filesystem + image scan, results uploaded to GitHub Security tab.

**4. Build** — Multi-stage Docker build (linux/amd64 + linux/arm64), pushed to GHCR, tagged with branch/SHA/semver, includes SBOM + provenance.

**5. Deploy Staging** — Kustomize overlay applied to EKS staging namespace. Smoke tests run. Slack notification sent.

**6. Deploy Production** — Triggered only on semver tags (`v1.2.3`). Rolling update with zero downtime. GitHub Release auto-created.

---

## 🏃 Running Locally

### Prerequisites
- Docker & Docker Compose
- Node.js 20+

### Start everything

```bash
# Clone and setup
git clone https://github.com/YOUR_USERNAME/nodejs-cicd-demo.git
cd nodejs-cicd-demo

cp .env.example .env

# Start the full stack (app + Prometheus + Grafana)
docker compose up -d

# Access:
# App:        http://localhost:3000
# Prometheus: http://localhost:9090
# Grafana:    http://localhost:3001  (admin / admin)
```

### Run tests

```bash
cd app
npm install
npm test              # Run all tests with coverage
npm run lint          # ESLint check
npm run format:check  # Prettier check
```

---

## 🌐 API Reference

Base URL: `http://localhost:3000`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | General health check |
| GET | `/health/live` | Liveness probe |
| GET | `/health/ready` | Readiness probe |
| GET | `/metrics` | Prometheus metrics |
| GET | `/api/v1/items` | List items (paginated) |
| POST | `/api/v1/items` | Create item |
| GET | `/api/v1/items/:id` | Get item by ID |
| PUT | `/api/v1/items/:id` | Update item |
| DELETE | `/api/v1/items/:id` | Delete item |

### Pagination

```bash
GET /api/v1/items?page=2&limit=20
```

---

## ☸️ Kubernetes

This project uses [Kustomize](https://kustomize.io/) for environment-specific config without duplicating YAML.

```bash
# Preview staging manifests
kubectl kustomize k8s/overlays/staging

# Apply manually (normally done by CI/CD)
kubectl apply -k k8s/overlays/staging
kubectl apply -k k8s/overlays/production
```

### Key production-grade K8s features

- **Zero-downtime deployments** via `maxUnavailable: 0` rolling update
- **Pod Disruption Budget** — ensures at least 1 pod is always available during node drains
- **Horizontal Pod Autoscaler** — scales on CPU + memory (3–10 replicas in prod)
- **Topology spread constraints** — pods spread across nodes for true HA
- **NetworkPolicy** — pod-level firewall, allows only ingress controller + Prometheus
- **Security contexts** — non-root user, read-only filesystem, all Linux capabilities dropped
- **All 3 probes** — liveness, readiness, startup

---

## 🔒 Security

- Docker image runs as **non-root** user (UID 1001)
- **Read-only root filesystem** in containers
- All Linux capabilities **dropped**
- `npm audit` blocks on HIGH/CRITICAL vulnerabilities
- **Trivy** scans both the filesystem and the built image
- Scan results appear in the GitHub **Security → Code scanning** tab
- Automated weekly **dependency PRs** via `dependency-update.yml`
- Secrets managed via **GitHub Environments** (never in code)

---

## 📈 Monitoring

### Metrics exposed (`/metrics`)

- `http_requests_total` — request count by method, route, status
- `http_request_duration_seconds` — latency histogram (P50/P95/P99)
- Default Node.js process metrics (memory, CPU, event loop lag)

### Alerting rules

| Alert | Condition | Severity |
|---|---|---|
| `HighErrorRate` | 5xx rate > 5% for 2 min | critical |
| `HighResponseLatency` | P95 > 1s for 5 min | warning |
| `AppDown` | Target unreachable for 1 min | critical |
| `HighMemoryUsage` | Memory > 90% of limit for 5 min | warning |

---

## 🔑 Required GitHub Secrets

Set these in **Settings → Secrets and Variables → Actions**:

| Secret | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | IAM access key for EKS deployment |
| `AWS_SECRET_ACCESS_KEY` | IAM secret key |
| `AWS_REGION` | AWS region (e.g. `us-east-1`) |
| `SLACK_WEBHOOK_URL` | Slack incoming webhook for notifications |

`GITHUB_TOKEN` is auto-provided by GitHub Actions.

---

## 🌿 Branching Strategy

```
main        ← production releases (tagged: v1.0.0, v1.1.0, ...)
develop     ← integration branch → auto-deploys to staging
feature/*   ← feature branches → PR into develop
fix/*       ← bug fixes → PR into develop
hotfix/*    ← urgent fixes → PR into main
```

PR titles must follow **Conventional Commits** (`feat:`, `fix:`, `chore:`, etc.).

---

## 🛠️ Tech Stack

| Category | Tool |
|---|---|
| Runtime | Node.js 20 (LTS) |
| Framework | Express 4 |
| Testing | Jest + Supertest |
| Linting | ESLint (airbnb-base) + Prettier |
| Containerisation | Docker (multi-stage, multi-arch) |
| Registry | GitHub Container Registry (GHCR) |
| CI/CD | GitHub Actions |
| Deployment | Kubernetes (EKS) + Kustomize |
| Monitoring | Prometheus + Grafana |
| Security scanning | Trivy + npm audit |
| Logging | Winston (structured JSON) |

---

## 📄 License

MIT — see [LICENSE](LICENSE).
